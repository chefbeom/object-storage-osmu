package com.example.osmu.admin;

import com.example.osmu.audit.AuditLogService;
import com.example.osmu.auth.AuthContext;
import com.example.osmu.auth.AuthenticatedUser;
import com.example.osmu.common.api.ApiResponse;
import com.example.osmu.common.error.ApiErrorCode;
import com.example.osmu.common.error.ApiException;
import com.example.osmu.object.DeletedObjectCandidate;
import com.example.osmu.object.ObjectLifecycleRule;
import com.example.osmu.object.ObjectRetentionPolicy;
import com.example.osmu.object.ObjectRetentionPurgeJob;
import com.example.osmu.object.ObjectVersionRetentionPurgeJob;
import com.example.osmu.object.repository.ObjectLifecycleRuleRepository;
import com.example.osmu.object.repository.ObjectMetadataRepository;
import com.example.osmu.object.repository.ObjectRetentionPolicyRepository;
import com.example.osmu.object.repository.ObjectVersionRepository;
import com.example.osmu.object.repository.ObjectVersionRepository.VersionCandidate;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import jakarta.servlet.http.HttpServletRequest;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
public class AdminObjectLifecycleController {

    private static final Pattern TAG_KEY_PATTERN = Pattern.compile("^[A-Za-z0-9_.:/@+-]+$");

    private final ObjectMetadataRepository objectMetadataRepository;
    private final ObjectLifecycleRuleRepository lifecycleRuleRepository;
    private final ObjectRetentionPolicyRepository retentionPolicyRepository;
    private final ObjectVersionRepository objectVersionRepository;
    private final AuditLogService auditLogService;
    private final ObjectLifecycleS3XmlService lifecycleS3XmlService;
    private final AuthContext authContext;
    private final ObjectProvider<ObjectRetentionPurgeJob> retentionPurgeJobProvider;
    private final ObjectProvider<ObjectVersionRetentionPurgeJob> versionRetentionPurgeJobProvider;
    private final MeterRegistry meterRegistry;
    private final boolean objectRetentionEnabled;

    public AdminObjectLifecycleController(
            ObjectMetadataRepository objectMetadataRepository,
            ObjectLifecycleRuleRepository lifecycleRuleRepository,
            ObjectRetentionPolicyRepository retentionPolicyRepository,
            ObjectVersionRepository objectVersionRepository,
            AuditLogService auditLogService,
            ObjectLifecycleS3XmlService lifecycleS3XmlService,
            AuthContext authContext,
            ObjectProvider<ObjectRetentionPurgeJob> retentionPurgeJobProvider,
            ObjectProvider<ObjectVersionRetentionPurgeJob> versionRetentionPurgeJobProvider,
            MeterRegistry meterRegistry,
            @Value("${osmu.object.retention.enabled:true}") boolean objectRetentionEnabled
    ) {
        this.objectMetadataRepository = objectMetadataRepository;
        this.lifecycleRuleRepository = lifecycleRuleRepository;
        this.retentionPolicyRepository = retentionPolicyRepository;
        this.objectVersionRepository = objectVersionRepository;
        this.auditLogService = auditLogService;
        this.lifecycleS3XmlService = lifecycleS3XmlService;
        this.authContext = authContext;
        this.retentionPurgeJobProvider = retentionPurgeJobProvider;
        this.versionRetentionPurgeJobProvider = versionRetentionPurgeJobProvider;
        this.meterRegistry = meterRegistry;
        this.objectRetentionEnabled = objectRetentionEnabled;
    }

    @GetMapping("/object-retention/status")
    public ApiResponse<ObjectRetentionStatusResponse> objectRetentionStatus() {
        return ApiResponse.of(retentionStatus());
    }

    @PostMapping("/object-lifecycle/s3-xml")
    public ApiResponse<ObjectLifecycleS3XmlImportResponse> importObjectLifecycleS3Xml(
            @RequestBody ObjectLifecycleS3XmlRequest request,
            HttpServletRequest httpRequest
    ) {
        if (request == null || request.xml() == null || request.xml().isBlank()) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Lifecycle XML is required.");
        }
        AuthenticatedUser user = authContext.currentUser(httpRequest);
        List<ObjectLifecycleRule> importedRules = lifecycleS3XmlService.importRules(request.xml(), OffsetDateTime.now())
                .stream()
                .map(lifecycleRuleRepository::save)
                .toList();
        auditLogService.record(
                "OBJECT_LIFECYCLE_S3_XML_IMPORT",
                user.loginId(),
                "OBJECT_LIFECYCLE_RULE",
                "s3-xml",
                "SUCCESS",
                "Object lifecycle S3 XML imported",
                httpRequest
        );
        return ApiResponse.of(new ObjectLifecycleS3XmlImportResponse(importedRules.size(), importedRules));
    }

    @GetMapping("/object-lifecycle/rules/{ruleId}/dry-run")
    public ApiResponse<ObjectLifecycleRuleDryRunResponse> dryRunObjectLifecycleRule(
            @PathVariable("ruleId") String ruleId,
            @RequestParam(name = "limit", required = false) Integer limit
    ) {
        ObjectLifecycleRule rule = lifecycleRuleRepository.findById(ruleId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Object lifecycle rule not found."));
        int previewLimit = policyNumber(limit, 50, "limit", 1, 500);
        int queryLimit = previewLimit + 1;
        OffsetDateTime cutoff = OffsetDateTime.now().minusDays(rule.retentionDays());
        List<ObjectLifecycleRuleDryRunCandidateResponse> candidates;
        if (ObjectLifecycleRule.TARGET_TRASH_OBJECT.equals(rule.targetType())) {
            List<DeletedObjectCandidate> deletedCandidates = objectMetadataRepository.findDeletedBefore(
                    cutoff,
                    queryLimit,
                    rule.prefix(),
                    rule.tags()
            );
            candidates = deletedCandidates.stream()
                    .limit(previewLimit)
                    .map(this::toDryRunCandidate)
                    .toList();
            return ApiResponse.of(toDryRunResponse(rule, cutoff, previewLimit, deletedCandidates.size() > previewLimit, candidates));
        }
        List<VersionCandidate> versionCandidates = objectVersionRepository.findCreatedBefore(
                cutoff,
                queryLimit,
                rule.prefix(),
                rule.tags()
        );
        candidates = versionCandidates.stream()
                .limit(previewLimit)
                .map(this::toDryRunCandidate)
                .toList();
        return ApiResponse.of(toDryRunResponse(rule, cutoff, previewLimit, versionCandidates.size() > previewLimit, candidates));
    }

    @PostMapping("/object-lifecycle/rules")
    public ApiResponse<ObjectLifecycleRule> saveObjectLifecycleRule(
            @RequestBody ObjectLifecycleRuleRequest request,
            HttpServletRequest httpRequest
    ) {
        if (request == null) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Object lifecycle rule body is required.");
        }
        AuthenticatedUser user = authContext.currentUser(httpRequest);
        String ruleId = request.ruleId() == null || request.ruleId().isBlank()
                ? UUID.randomUUID().toString()
                : request.ruleId().trim();
        ObjectLifecycleRule current = lifecycleRuleRepository.findById(ruleId).orElse(null);
        String name = requiredText(request.name(), current == null ? "" : current.name(), "name", 128);
        String targetType = targetType(request.targetType(), current == null ? "" : current.targetType());
        boolean enabled = request.enabled() == null ? current == null || current.enabled() : request.enabled();
        int priority = policyNumber(
                request.priority(),
                current == null ? ObjectLifecycleRule.DEFAULT_PRIORITY : current.priority(),
                "priority",
                1,
                10000
        );
        String prefix = normalizeRulePrefix(request.prefix(), current == null ? "" : current.prefix());
        String bucketName = normalizeLifecycleBucketName(
                request.bucketName(),
                current == null ? "" : current.bucketName()
        );
        Map<String, String> tags = request.tags() == null
                ? current == null ? Map.of() : current.tags()
                : parseTags(request.tags());
        int retentionDays = policyNumber(
                request.retentionDays(),
                current == null ? 30 : current.retentionDays(),
                "retentionDays",
                1,
                3650
        );
        int batchSize = policyNumber(
                request.batchSize(),
                current == null ? 100 : current.batchSize(),
                "batchSize",
                1,
                10000
        );
        OffsetDateTime now = OffsetDateTime.now();
        ObjectLifecycleRule rule = lifecycleRuleRepository.save(new ObjectLifecycleRule(
                ruleId,
                name,
                enabled,
                priority,
                bucketName,
                targetType,
                prefix,
                tags,
                retentionDays,
                batchSize,
                current == null ? now : current.createdAt(),
                now
        ));
        auditLogService.record(
                "OBJECT_LIFECYCLE_RULE_SAVE",
                user.loginId(),
                "OBJECT_LIFECYCLE_RULE",
                rule.ruleId(),
                "SUCCESS",
                "Object lifecycle rule saved",
                httpRequest
        );
        return ApiResponse.of(rule);
    }

    @DeleteMapping("/object-lifecycle/rules/{ruleId}")
    public ResponseEntity<Void> deleteObjectLifecycleRule(
            @PathVariable("ruleId") String ruleId,
            HttpServletRequest httpRequest
    ) {
        AuthenticatedUser user = authContext.currentUser(httpRequest);
        lifecycleRuleRepository.findById(ruleId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Object lifecycle rule not found."));
        lifecycleRuleRepository.delete(ruleId);
        auditLogService.record(
                "OBJECT_LIFECYCLE_RULE_DELETE",
                user.loginId(),
                "OBJECT_LIFECYCLE_RULE",
                ruleId,
                "SUCCESS",
                "Object lifecycle rule deleted",
                httpRequest
        );
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/object-retention/policy")
    public ApiResponse<ObjectRetentionStatusResponse> updateObjectRetentionPolicy(
            @RequestBody UpdateObjectRetentionPolicyRequest request,
            HttpServletRequest httpRequest
    ) {
        if (request == null) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Object retention policy body is required.");
        }
        AuthenticatedUser user = authContext.currentUser(httpRequest);
        ObjectRetentionPolicy current = retentionPolicyRepository.getPolicy();
        boolean enabled = request.enabled() == null ? current.enabled() : request.enabled();
        int retentionDays = policyNumber(request.retentionDays(), current.retentionDays(), "retentionDays", 1, 3650);
        int batchSize = policyNumber(request.batchSize(), current.batchSize(), "batchSize", 1, 10000);
        int versionRetentionDays = policyNumber(
                request.versionRetentionDays(),
                current.versionRetentionDays(),
                "versionRetentionDays",
                1,
                3650
        );
        int versionBatchSize = policyNumber(
                request.versionBatchSize(),
                current.versionBatchSize(),
                "versionBatchSize",
                1,
                10000
        );
        retentionPolicyRepository.save(new ObjectRetentionPolicy(
                enabled,
                retentionDays,
                batchSize,
                versionRetentionDays,
                versionBatchSize,
                OffsetDateTime.now()
        ));
        auditLogService.record(
                "OBJECT_RETENTION_POLICY_UPDATE",
                user.loginId(),
                "OBJECT_RETENTION_POLICY",
                "default",
                "SUCCESS",
                "Object retention policy updated",
                httpRequest
        );
        return ApiResponse.of(retentionStatus());
    }

    @PostMapping("/object-retention/purge")
    public ApiResponse<ObjectRetentionRunResponse> runObjectRetentionPurge() {
        ObjectRetentionPurgeJob purgeJob = retentionPurgeJobProvider.getIfAvailable();
        ObjectVersionRetentionPurgeJob versionPurgeJob = versionRetentionPurgeJobProvider.getIfAvailable();
        ObjectRetentionPolicy policy = retentionPolicyRepository.getPolicy();
        if (!objectRetentionEnabled || purgeJob == null || versionPurgeJob == null || !policy.enabled()) {
            throw new ApiException(ApiErrorCode.CONFLICT, "Object retention purge is disabled.");
        }
        int purgedCount = purgeJob.runNow(OffsetDateTime.now());
        int purgedVersionCount = versionPurgeJob.runNow(OffsetDateTime.now());
        return ApiResponse.of(new ObjectRetentionRunResponse(purgedCount, purgedVersionCount, retentionStatus()));
    }

    public ObjectRetentionStatusResponse retentionStatus() {
        ObjectRetentionPurgeJob purgeJob = retentionPurgeJobProvider.getIfAvailable();
        ObjectVersionRetentionPurgeJob versionPurgeJob = versionRetentionPurgeJobProvider.getIfAvailable();
        ObjectRetentionPolicy policy = retentionPolicyRepository.getPolicy();
        return new ObjectRetentionStatusResponse(
                objectRetentionEnabled && purgeJob != null && versionPurgeJob != null && policy.enabled(),
                policy.retentionDays(),
                policy.batchSize(),
                policy.versionRetentionDays(),
                policy.versionBatchSize(),
                counterValue("osmu.object.retention.purge.objects", "result", "success"),
                counterValue("osmu.object.retention.purge.objects", "result", "failure"),
                counterValue("osmu.object.retention.purge.runs", "result", "failure"),
                counterValue("osmu.object.version.retention.purge.versions", "result", "success"),
                counterValue("osmu.object.version.retention.purge.versions", "result", "failure"),
                counterValue("osmu.object.version.retention.purge.runs", "result", "failure")
        );
    }

    private ObjectLifecycleRuleDryRunResponse toDryRunResponse(
            ObjectLifecycleRule rule,
            OffsetDateTime cutoff,
            int previewLimit,
            boolean truncated,
            List<ObjectLifecycleRuleDryRunCandidateResponse> candidates
    ) {
        long candidateBytes = candidates.stream()
                .mapToLong(ObjectLifecycleRuleDryRunCandidateResponse::sizeBytes)
                .sum();
        return new ObjectLifecycleRuleDryRunResponse(
                rule,
                cutoff,
                previewLimit,
                rule.batchSize(),
                candidates.size(),
                candidateBytes,
                truncated,
                candidates
        );
    }

    private ObjectLifecycleRuleDryRunCandidateResponse toDryRunCandidate(DeletedObjectCandidate candidate) {
        String targetId = candidate.bucketName() + "/" + candidate.key();
        return new ObjectLifecycleRuleDryRunCandidateResponse(
                targetId,
                candidate.bucketName(),
                candidate.key(),
                null,
                candidate.sizeBytes(),
                candidate.deletedAt()
        );
    }

    private ObjectLifecycleRuleDryRunCandidateResponse toDryRunCandidate(VersionCandidate candidate) {
        String targetId = candidate.bucketName() + "/" + candidate.version().key() + "#" + candidate.version().versionId();
        return new ObjectLifecycleRuleDryRunCandidateResponse(
                targetId,
                candidate.bucketName(),
                candidate.version().key(),
                candidate.version().versionId(),
                candidate.version().sizeBytes(),
                candidate.version().createdAt()
        );
    }

    private String requiredText(String value, String fallback, String fieldName, int maxLength) {
        String normalized = value == null ? fallback : value.trim();
        if (normalized == null || normalized.isBlank()) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, fieldName + " is required.");
        }
        if (normalized.length() > maxLength) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, fieldName + " can be at most " + maxLength + " characters.");
        }
        return normalized;
    }

    private String targetType(String value, String fallback) {
        String normalized = value == null || value.isBlank() ? fallback : value.trim();
        if (!ObjectLifecycleRule.TARGET_TRASH_OBJECT.equals(normalized)
                && !ObjectLifecycleRule.TARGET_OBJECT_VERSION.equals(normalized)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "targetType must be TRASH_OBJECT or OBJECT_VERSION.");
        }
        return normalized;
    }

    private String normalizeRulePrefix(String value, String fallback) {
        String normalized = value == null ? fallback : value.trim();
        if (normalized == null) {
            return "";
        }
        if (normalized.startsWith("/")) {
            normalized = normalized.substring(1);
        }
        if (normalized.length() > 1024) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "prefix can be at most 1024 characters.");
        }
        return normalized;
    }

    private String normalizeLifecycleBucketName(String value, String fallback) {
        String normalized = value == null ? fallback : value.trim();
        if (normalized == null) {
            return "";
        }
        return normalized.toLowerCase(Locale.ROOT);
    }

    private Map<String, String> parseTags(String tags) {
        if (tags == null || tags.isBlank()) {
            return Map.of();
        }
        Map<String, String> parsedTags = new LinkedHashMap<>();
        for (String rawPair : tags.split(",")) {
            String pair = rawPair.trim();
            if (pair.isBlank()) {
                continue;
            }
            int separatorIndex = pair.indexOf('=');
            if (separatorIndex <= 0 || separatorIndex == pair.length() - 1) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "tags must use key=value pairs.");
            }
            String key = pair.substring(0, separatorIndex).trim();
            String value = pair.substring(separatorIndex + 1).trim();
            if (key.isBlank() || value.isBlank()) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "tags must use key=value pairs.");
            }
            if (key.length() > 128 || !TAG_KEY_PATTERN.matcher(key).matches()) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "tag keys are invalid.");
            }
            if (value.length() > 256 || value.chars().anyMatch(Character::isISOControl)) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "tag values are invalid.");
            }
            parsedTags.put(key, value);
        }
        if (parsedTags.size() > 10) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "tags can contain at most 10 pairs.");
        }
        return Map.copyOf(parsedTags);
    }

    private int policyNumber(Integer value, int fallback, String fieldName, int min, int max) {
        if (value == null) {
            return fallback;
        }
        if (value < min || value > max) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, fieldName + " must be between " + min + " and " + max + ".");
        }
        return value;
    }

    private double counterValue(String name, String tagName, String tagValue) {
        Counter counter = meterRegistry.find(name).tag(tagName, tagValue).counter();
        return counter == null ? 0.0 : counter.count();
    }
}
