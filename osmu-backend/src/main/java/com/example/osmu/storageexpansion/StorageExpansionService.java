package com.example.osmu.storageexpansion;

import com.example.osmu.auth.AuthenticatedUser;
import com.example.osmu.common.api.ListResponse;
import com.example.osmu.common.error.ApiErrorCode;
import com.example.osmu.common.error.ApiException;
import com.example.osmu.storageexpansion.repository.StorageExpansionExecutionRepository;
import com.example.osmu.storageexpansion.repository.StorageExpansionRequestRepository;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Coordinates storage expansion planning, approval lifecycle, execution runs, and audit history.
 */
@Service
public class StorageExpansionService {

    private static final long GIB = 1024L * 1024L * 1024L;
    private static final long MIN_VOLUME_SIZE_BYTES = 10L * GIB;
    private static final long MAX_REQUESTED_CAPACITY_BYTES = 1024L * 1024L * GIB;
    private static final int DEFAULT_SERVER_COUNT = 4;
    private static final int DEFAULT_VOLUMES_PER_SERVER = 1;
    private static final int MIN_SERVER_COUNT = 4;
    private static final int MAX_SERVER_COUNT = 32;
    private static final int MAX_VOLUMES_PER_SERVER = 16;
    private static final int MAX_REASON_LENGTH = 512;
    private static final int DEFAULT_LIST_LIMIT = 50;
    private static final int MAX_LIST_LIMIT = 200;
    private static final Set<String> STATUSES = Set.of("PLANNED", "APPROVED", "REJECTED", "APPLIED");

    private final StorageExpansionRequestRepository repository;
    private final StorageExpansionExecutionRepository executionRepository;
    private final StorageExpansionDryRunRunner dryRunRunner;
    private final StorageExpansionApplyRunner applyRunner;
    private final StorageExpansionRollbackRunner rollbackRunner;
    private final StorageExpansionGitOpsPrRunner gitOpsPrRunner;
    private final ObjectProvider<StorageExpansionExecutionLogRetentionJob> executionLogRetentionJobProvider;
    private final StorageExpansionRunnerPreflightService runnerPreflightService;
    private final StorageExpansionManifestGenerator manifestGenerator;
    private final StorageExpansionExecutionSupport executionSupport;
    private final boolean executionLogRetentionEnabled;
    private final int executionLogRetentionDays;
    private final int executionLogRetentionBatchSize;

    public StorageExpansionService(
            StorageExpansionRequestRepository repository,
            StorageExpansionExecutionRepository executionRepository,
            StorageExpansionDryRunRunner dryRunRunner,
            StorageExpansionApplyRunner applyRunner,
            StorageExpansionRollbackRunner rollbackRunner,
            StorageExpansionGitOpsPrRunner gitOpsPrRunner,
            StorageExpansionPostRunVerifier postRunVerifier,
            StorageExpansionExecutionLogSanitizer executionLogSanitizer,
            ObjectProvider<StorageExpansionExecutionLogRetentionJob> executionLogRetentionJobProvider,
            StorageExpansionRunnerPreflightService runnerPreflightService,
            boolean executionLogRetentionEnabled,
            int executionLogRetentionDays,
            int executionLogRetentionBatchSize
    ) {
        this(
                repository,
                executionRepository,
                dryRunRunner,
                applyRunner,
                rollbackRunner,
                gitOpsPrRunner,
                executionLogRetentionJobProvider,
                runnerPreflightService,
                new StorageExpansionManifestGenerator(),
                new StorageExpansionExecutionSupport(
                        repository,
                        executionRepository,
                        postRunVerifier,
                        executionLogSanitizer
                ),
                executionLogRetentionEnabled,
                executionLogRetentionDays,
                executionLogRetentionBatchSize
        );
    }

    @Autowired
    public StorageExpansionService(
            StorageExpansionRequestRepository repository,
            StorageExpansionExecutionRepository executionRepository,
            StorageExpansionDryRunRunner dryRunRunner,
            StorageExpansionApplyRunner applyRunner,
            StorageExpansionRollbackRunner rollbackRunner,
            StorageExpansionGitOpsPrRunner gitOpsPrRunner,
            ObjectProvider<StorageExpansionExecutionLogRetentionJob> executionLogRetentionJobProvider,
            StorageExpansionRunnerPreflightService runnerPreflightService,
            StorageExpansionManifestGenerator manifestGenerator,
            StorageExpansionExecutionSupport executionSupport,
            @Value("${osmu.storage-expansion.execution-log.retention.enabled:true}") boolean executionLogRetentionEnabled,
            @Value("${osmu.storage-expansion.execution-log.retention.retention-days:90}") int executionLogRetentionDays,
            @Value("${osmu.storage-expansion.execution-log.retention.batch-size:100}") int executionLogRetentionBatchSize
    ) {
        this.repository = repository;
        this.executionRepository = executionRepository;
        this.dryRunRunner = dryRunRunner;
        this.applyRunner = applyRunner;
        this.rollbackRunner = rollbackRunner;
        this.gitOpsPrRunner = gitOpsPrRunner;
        this.executionLogRetentionJobProvider = executionLogRetentionJobProvider;
        this.runnerPreflightService = runnerPreflightService;
        this.manifestGenerator = manifestGenerator;
        this.executionSupport = executionSupport;
        this.executionLogRetentionEnabled = executionLogRetentionEnabled;
        this.executionLogRetentionDays = clamp(executionLogRetentionDays, 1, 3650);
        this.executionLogRetentionBatchSize = clamp(executionLogRetentionBatchSize, 1, 1000);
    }

    public ListResponse<StorageExpansionRequestResponse> list(
            AuthenticatedUser user,
            String status,
            String cursor,
            Integer limit
    ) {
        requireAdmin(user);
        int pageSize = normalizeListLimit(limit);
        List<StorageExpansionRequestRecord> matchedRequests = repository.findPage(
                normalizeListStatuses(status),
                parseListCursor(cursor),
                pageSize + 1
        );
        boolean hasNextPage = matchedRequests.size() > pageSize;
        List<StorageExpansionRequestRecord> page = hasNextPage
                ? matchedRequests.subList(0, pageSize)
                : matchedRequests;
        List<StorageExpansionRequestResponse> items = page.stream()
                .map(StorageExpansionRequestResponse::of)
                .toList();
        String nextCursor = hasNextPage ? String.valueOf(page.get(page.size() - 1).id()) : null;
        return ListResponse.of(items, nextCursor);
    }

    public StorageExpansionSummaryResponse summary(AuthenticatedUser user) {
        requireAdmin(user);
        StorageExpansionRequestAggregate requestAggregate = repository.aggregate();
        StorageExpansionRequestResponse latestRequest = repository.findLatest()
                .map(StorageExpansionRequestResponse::of)
                .orElse(null);
        StorageExpansionExecutionResponse latestExecution = executionRepository.findLatest()
                .map(StorageExpansionExecutionResponse::of)
                .orElse(null);
        List<StorageExpansionExecutionResponse> recentExecutions = executionRepository.findRecent(5).stream()
                .map(StorageExpansionExecutionResponse::of)
                .toList();
        return new StorageExpansionSummaryResponse(
                requestAggregate.requestCount(),
                requestAggregate.openRequestCount(),
                requestAggregate.plannedRequestCount(),
                requestAggregate.approvedRequestCount(),
                requestAggregate.appliedRequestCount(),
                requestAggregate.rejectedRequestCount(),
                requestAggregate.totalRequestedCapacityBytes(),
                requestAggregate.openRequestedCapacityBytes(),
                requestAggregate.totalEstimatedUsableCapacityBytes(),
                requestAggregate.openEstimatedUsableCapacityBytes(),
                executionRepository.countAll(),
                executionRepository.countByResult("SUCCESS"),
                executionRepository.countByResult("FAILED"),
                executionRepository.countByResult("SKIPPED"),
                executionRepository.countTimedOut(),
                latestRequest,
                latestExecution,
                recentExecutions
        );
    }

    public StorageExpansionExecutionLogRetentionStatusResponse executionLogRetentionStatus(AuthenticatedUser user) {
        requireAdmin(user);
        StorageExpansionExecutionLogRetentionJob job = executionLogRetentionJobProvider.getIfAvailable();
        if (executionLogRetentionEnabled && job != null) {
            return job.status(OffsetDateTime.now());
        }
        OffsetDateTime cutoff = OffsetDateTime.now().minusDays(executionLogRetentionDays);
        return new StorageExpansionExecutionLogRetentionStatusResponse(
                false,
                executionLogRetentionDays,
                executionLogRetentionBatchSize,
                executionRepository.countOutputsBefore(cutoff),
                0.0,
                0.0
        );
    }

    public StorageExpansionRunnerPreflightResponse runnerPreflight(AuthenticatedUser user) {
        requireAdmin(user);
        return runnerPreflightService.preflight();
    }

    public StorageExpansionExecutionLogRetentionRunResponse runExecutionLogRetention(AuthenticatedUser user) {
        requireAdmin(user);
        StorageExpansionExecutionLogRetentionJob job = executionLogRetentionJobProvider.getIfAvailable();
        if (!executionLogRetentionEnabled || job == null) {
            throw new ApiException(ApiErrorCode.CONFLICT, "Storage expansion execution log retention is disabled.");
        }
        return job.runNow(OffsetDateTime.now());
    }

    public StorageExpansionRequestResponse create(AuthenticatedUser user, StorageExpansionRequestPayload payload) {
        requireAdmin(user);
        long requestedCapacityBytes = normalizeRequestedCapacity(payload == null ? null : payload.requestedCapacityBytes());
        int serverCount = normalizeServerCount(payload == null ? null : payload.serverCount());
        int volumesPerServer = normalizeVolumesPerServer(payload == null ? null : payload.volumesPerServer());
        String reason = normalizeReason(payload == null ? null : payload.reason());
        long rawCapacityBytes = multiplyExact(requestedCapacityBytes, 2L);
        long volumeSizeBytes = roundUpToGiB(Math.max(
                MIN_VOLUME_SIZE_BYTES,
                ceilDiv(rawCapacityBytes, (long) serverCount * volumesPerServer)
        ));
        long estimatedRawCapacityBytes = multiplyExact(multiplyExact(volumeSizeBytes, serverCount), volumesPerServer);
        long estimatedUsableCapacityBytes = estimatedRawCapacityBytes / 2L;
        OffsetDateTime now = OffsetDateTime.now();
        StorageExpansionRequestRecord saved = repository.save(new StorageExpansionRequestRecord(
                repository.nextId(),
                requestedCapacityBytes,
                serverCount,
                volumesPerServer,
                volumeSizeBytes,
                estimatedRawCapacityBytes,
                estimatedUsableCapacityBytes,
                "PLANNED",
                reason,
                user.loginId(),
                null,
                null,
                null,
                now,
                now
        ));
        return StorageExpansionRequestResponse.of(saved);
    }

    public StorageExpansionRequestResponse updateStatus(AuthenticatedUser user, long requestId, StorageExpansionStatusRequest request) {
        requireAdmin(user);
        String status = normalizeStatus(request == null ? null : request.status());
        StorageExpansionRequestRecord existing = requireExistingRequest(requestId);
        validateTransition(existing.status(), status);
        String appliedEvidence = normalizeAppliedEvidence(request == null ? null : request.appliedEvidence(), status);
        OffsetDateTime now = OffsetDateTime.now();
        StorageExpansionRequestRecord saved = repository.save(new StorageExpansionRequestRecord(
                existing.id(),
                existing.requestedCapacityBytes(),
                existing.serverCount(),
                existing.volumesPerServer(),
                existing.volumeSizeBytes(),
                existing.estimatedRawCapacityBytes(),
                existing.estimatedUsableCapacityBytes(),
                status,
                existing.reason(),
                existing.createdBy(),
                "APPLIED".equals(status) ? user.loginId() : existing.appliedBy(),
                "APPLIED".equals(status) ? now : existing.appliedAt(),
                "APPLIED".equals(status) ? appliedEvidence : existing.appliedEvidence(),
                existing.createdAt(),
                now
        ));
        return StorageExpansionRequestResponse.of(saved);
    }

    public StorageExpansionManifestResponse manifest(AuthenticatedUser user, long requestId) {
        requireAdmin(user);
        return manifestGenerator.manifest(requireExistingRequest(requestId));
    }

    public StorageExpansionManifestArtifact manifestArtifact(AuthenticatedUser user, long requestId, String artifact) {
        requireAdmin(user);
        return manifestGenerator.manifestArtifact(requireExistingRequest(requestId), artifact);
    }

    public StorageExpansionExecutionPlanResponse executionPlan(AuthenticatedUser user, long requestId) {
        requireAdmin(user);
        return manifestGenerator.executionPlan(requireExistingRequest(requestId));
    }

    public StorageExpansionGitOpsPlanResponse gitOpsPlan(AuthenticatedUser user, long requestId) {
        requireAdmin(user);
        return manifestGenerator.gitOpsPlan(requireExistingRequest(requestId));
    }

    public StorageExpansionGitOpsArtifactBundle gitOpsArtifactBundle(AuthenticatedUser user, long requestId) {
        requireAdmin(user);
        return manifestGenerator.gitOpsArtifactBundle(requireExistingRequest(requestId));
    }

    public StorageExpansionExecutionResponse runGitOpsPrExecution(AuthenticatedUser user, long requestId) {
        requireAdmin(user);
        StorageExpansionRequestRecord request = requireApprovedRequest(
                requestId,
                "Storage expansion GitOps PR runner requires APPROVED status."
        );
        StorageExpansionManifestResponse manifest = manifestGenerator.manifest(request);
        String bundleSha256 = manifestGenerator.sha256(manifestGenerator.manifestBundleYaml(manifest));
        List<StorageExpansionManifestGenerator.GitOpsArtifactFile> artifactFiles =
                manifestGenerator.gitOpsArtifactFiles(request, manifest);
        StorageExpansionGitOpsPlanResponse plan = manifestGenerator.gitOpsPlan(request);
        List<StorageExpansionGitOpsPrRunner.ArtifactFile> runnerFiles = artifactFiles.stream()
                .map(file -> new StorageExpansionGitOpsPrRunner.ArtifactFile(file.path(), file.content()))
                .toList();
        StorageExpansionGitOpsPrRunner.Result runnerResult = gitOpsPrRunner.run(plan, runnerFiles);
        StorageExpansionExecutionRecord saved = executionRepository.save(new StorageExpansionExecutionRecord(
                executionRepository.nextId(),
                request.id(),
                "GITOPS_PR",
                runnerResult.result(),
                executionSupport.sanitizeCommand(runnerResult.command()),
                executionSupport.sanitizeOutput(runnerResult.output()),
                executionSupport.normalizeOptionalHttpUrl(runnerResult.externalUrl(), "gitOps PR runner externalUrl"),
                bundleSha256,
                runnerResult.exitCode(),
                runnerResult.timedOut(),
                executionSupport.sanitizeNotes(executionSupport.gitOpsPrRunnerNotes(runnerResult)),
                user.loginId(),
                OffsetDateTime.now()
        ));
        return StorageExpansionExecutionResponse.of(saved);
    }

    public StorageExpansionExecutionResponse runDryRunExecution(
            AuthenticatedUser user,
            long requestId,
            StorageExpansionDryRunRunPayload payload
    ) {
        requireAdmin(user);
        StorageExpansionRequestRecord request = requireApprovedRequest(
                requestId,
                "Storage expansion dry-run runner requires APPROVED status."
        );
        String executionType = executionSupport.normalizeDryRunExecutionType(payload == null ? null : payload.executionType());
        StorageExpansionManifestResponse manifest = manifestGenerator.manifest(request);
        String bundle = manifestGenerator.manifestBundleYaml(manifest);
        String bundleSha256 = manifestGenerator.sha256(bundle);
        StorageExpansionDryRunRunner.Result runnerResult = dryRunRunner.run(executionType, manifest, bundle);
        StorageExpansionExecutionRecord saved = executionRepository.save(new StorageExpansionExecutionRecord(
                executionRepository.nextId(),
                request.id(),
                executionType,
                runnerResult.result(),
                executionSupport.sanitizeCommand(runnerResult.command()),
                executionSupport.sanitizeOutput(runnerResult.output()),
                null,
                bundleSha256,
                runnerResult.exitCode(),
                runnerResult.timedOut(),
                executionSupport.sanitizeNotes(executionSupport.runnerNotes(runnerResult)),
                user.loginId(),
                OffsetDateTime.now()
        ));
        return StorageExpansionExecutionResponse.of(saved);
    }

    public StorageExpansionApplyRunResponse runApplyExecution(
            AuthenticatedUser user,
            long requestId,
            StorageExpansionApplyRunPayload payload
    ) {
        requireAdmin(user);
        StorageExpansionRequestRecord request = requireApprovedRequest(
                requestId,
                "Storage expansion apply runner requires APPROVED status."
        );
        String applyType = executionSupport.normalizeApplyRunType(payload == null ? null : payload.applyType());
        StorageExpansionManifestResponse manifest = manifestGenerator.manifest(request);
        String bundle = manifestGenerator.manifestBundleYaml(manifest);
        String bundleSha256 = manifestGenerator.sha256(bundle);
        StorageExpansionApplyRunner.Result runnerResult = applyRunner.run(applyType, manifest, bundle);
        StorageExpansionPostRunVerification verification =
                executionSupport.verifyAfterSuccessfulRun("APPLY", request.id(), runnerResult.result());
        String finalResult = executionSupport.finalRunnerResult(runnerResult.result(), verification);
        StorageExpansionExecutionRecord savedExecution = executionRepository.save(new StorageExpansionExecutionRecord(
                executionRepository.nextId(),
                request.id(),
                "APPLY",
                finalResult,
                executionSupport.sanitizeCommand(runnerResult.command()),
                executionSupport.sanitizeOutput(executionSupport.appendPostRunVerification(runnerResult.output(), verification)),
                null,
                bundleSha256,
                runnerResult.exitCode(),
                runnerResult.timedOut(),
                executionSupport.sanitizeNotes(executionSupport.appendPostRunNotes(
                        executionSupport.applyRunnerNotes(applyType, runnerResult), verification
                )),
                user.loginId(),
                OffsetDateTime.now()
        ));
        StorageExpansionRequestResponse requestResponse = "SUCCESS".equals(savedExecution.result())
                ? saveAppliedFromExecution(user, request, savedExecution)
                : StorageExpansionRequestResponse.of(request);
        return new StorageExpansionApplyRunResponse(StorageExpansionExecutionResponse.of(savedExecution), requestResponse);
    }

    public StorageExpansionRollbackRunResponse runRollbackExecution(
            AuthenticatedUser user,
            long requestId,
            StorageExpansionRollbackRunPayload payload
    ) {
        requireAdmin(user);
        StorageExpansionRequestRecord request = requireExistingRequest(requestId);
        if (!"APPLIED".equals(request.status())) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion rollback runner requires APPLIED status.");
        }
        String rollbackType = executionSupport.normalizeRollbackRunType(payload == null ? null : payload.rollbackType());
        Integer helmRevision = executionSupport.normalizeHelmRevision(payload == null ? null : payload.helmRevision());
        String kubectlTarget = executionSupport.normalizeKubectlRollbackTarget(payload == null ? null : payload.kubectlTarget());
        StorageExpansionManifestResponse manifest = manifestGenerator.manifest(request);
        String bundleSha256 = manifestGenerator.sha256(manifestGenerator.manifestBundleYaml(manifest));
        StorageExpansionRollbackRunner.Result runnerResult = rollbackRunner.run(rollbackType, helmRevision, kubectlTarget);
        StorageExpansionPostRunVerification verification =
                executionSupport.verifyAfterSuccessfulRun("ROLLBACK", request.id(), runnerResult.result());
        String finalResult = executionSupport.finalRunnerResult(runnerResult.result(), verification);
        StorageExpansionExecutionRecord savedExecution = executionRepository.save(new StorageExpansionExecutionRecord(
                executionRepository.nextId(),
                request.id(),
                "ROLLBACK",
                finalResult,
                executionSupport.sanitizeCommand(runnerResult.command()),
                executionSupport.sanitizeOutput(executionSupport.appendPostRunVerification(runnerResult.output(), verification)),
                null,
                bundleSha256,
                runnerResult.exitCode(),
                runnerResult.timedOut(),
                executionSupport.sanitizeNotes(executionSupport.appendPostRunNotes(
                        executionSupport.rollbackRunnerNotes(rollbackType, helmRevision, kubectlTarget, runnerResult),
                        verification
                )),
                user.loginId(),
                OffsetDateTime.now()
        ));
        return new StorageExpansionRollbackRunResponse(
                StorageExpansionExecutionResponse.of(savedExecution),
                StorageExpansionRequestResponse.of(request)
        );
    }

    public StorageExpansionExecutionResponse recordDryRunExecution(
            AuthenticatedUser user,
            long requestId,
            StorageExpansionDryRunExecutionPayload payload
    ) {
        requireAdmin(user);
        StorageExpansionRequestRecord request = requireApprovedRequest(
                requestId,
                "Storage expansion dry-run execution requires APPROVED status."
        );
        StorageExpansionExecutionPlanResponse plan = manifestGenerator.executionPlan(request);
        String executionType = executionSupport.normalizeDryRunExecutionType(payload == null ? null : payload.executionType());
        String result = executionSupport.normalizeExecutionResult(payload == null ? null : payload.result());
        String output = executionSupport.normalizeDryRunOutput(payload == null ? null : payload.output(), result);
        String externalUrl = executionSupport.normalizeOptionalHttpUrl(payload == null ? null : payload.externalUrl(), "dry-run externalUrl");
        String notes = executionSupport.normalizeOptionalText(
                payload == null ? null : payload.notes(),
                StorageExpansionExecutionSupport.MAX_EXECUTION_NOTES_LENGTH,
                "dry-run notes"
        );
        StorageExpansionExecutionRecord saved = executionRepository.save(new StorageExpansionExecutionRecord(
                executionRepository.nextId(),
                request.id(),
                executionType,
                result,
                executionSupport.sanitizeCommand(executionSupport.dryRunCommand(plan, executionType)),
                executionSupport.sanitizeOutput(executionSupport.dryRunOutput(plan, output)),
                externalUrl,
                plan.artifactSha256(),
                null,
                false,
                executionSupport.sanitizeNotes(notes),
                user.loginId(),
                OffsetDateTime.now()
        ));
        return StorageExpansionExecutionResponse.of(saved);
    }

    public StorageExpansionExecutionResponse recordGitOpsPrExecution(
            AuthenticatedUser user,
            long requestId,
            StorageExpansionGitOpsPrExecutionPayload payload
    ) {
        requireAdmin(user);
        StorageExpansionRequestRecord request = requireApprovedRequest(
                requestId,
                "Storage expansion GitOps PR execution requires APPROVED status."
        );
        StorageExpansionGitOpsPlanResponse plan = manifestGenerator.gitOpsPlan(request);
        String externalUrl = executionSupport.normalizeRequiredHttpUrl(payload == null ? null : payload.externalUrl(), "gitOps externalUrl");
        String mergeSha = executionSupport.normalizeMergeSha(payload == null ? null : payload.mergeSha());
        String pipelineUrl = executionSupport.normalizeOptionalHttpUrl(payload == null ? null : payload.pipelineUrl(), "gitOps pipelineUrl");
        String operatorNotes = executionSupport.normalizeOptionalText(payload == null ? null : payload.notes(), 512, "gitOps notes");
        StorageExpansionExecutionRecord saved = executionRepository.save(new StorageExpansionExecutionRecord(
                executionRepository.nextId(),
                request.id(),
                "GITOPS_PR",
                "SUCCESS",
                executionSupport.sanitizeCommand(executionSupport.gitOpsPrCommand(plan)),
                executionSupport.sanitizeOutput(executionSupport.gitOpsPrOutput(plan, externalUrl, mergeSha, pipelineUrl)),
                externalUrl,
                plan.artifactSha256(),
                null,
                false,
                executionSupport.sanitizeNotes(executionSupport.gitOpsPrNotes(mergeSha, pipelineUrl, operatorNotes)),
                user.loginId(),
                OffsetDateTime.now()
        ));
        return StorageExpansionExecutionResponse.of(saved);
    }

    public ListResponse<StorageExpansionExecutionResponse> listExecutions(
            AuthenticatedUser user,
            long requestId,
            String cursor,
            Integer limit
    ) {
        requireAdmin(user);
        requireExistingRequest(requestId);
        int pageSize = normalizeListLimit(limit);
        List<StorageExpansionExecutionRecord> matchedExecutions = executionRepository.findPageByRequestId(
                requestId,
                parseListCursor(cursor),
                pageSize + 1
        );
        boolean hasNextPage = matchedExecutions.size() > pageSize;
        List<StorageExpansionExecutionRecord> page = hasNextPage
                ? matchedExecutions.subList(0, pageSize)
                : matchedExecutions;
        List<StorageExpansionExecutionResponse> items = page.stream()
                .map(StorageExpansionExecutionResponse::of)
                .toList();
        String nextCursor = hasNextPage ? String.valueOf(page.get(page.size() - 1).id()) : null;
        return ListResponse.of(items, nextCursor);
    }

    public StorageExpansionExecutionResponse createExecution(
            AuthenticatedUser user,
            long requestId,
            StorageExpansionExecutionPayload payload
    ) {
        requireAdmin(user);
        StorageExpansionRequestRecord request = requireExistingRequest(requestId);
        if (!Set.of("APPROVED", "APPLIED").contains(request.status())) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion execution history requires APPROVED or APPLIED status.");
        }
        StorageExpansionExecutionRecord saved = executionRepository.save(new StorageExpansionExecutionRecord(
                executionRepository.nextId(),
                request.id(),
                executionSupport.normalizeExecutionType(payload == null ? null : payload.executionType()),
                executionSupport.normalizeExecutionResult(payload == null ? null : payload.result()),
                executionSupport.sanitizeCommand(executionSupport.normalizeOptionalText(
                        payload == null ? null : payload.command(),
                        StorageExpansionExecutionSupport.MAX_EXECUTION_COMMAND_LENGTH,
                        "execution command"
                )),
                executionSupport.sanitizeOutput(executionSupport.normalizeOptionalText(
                        payload == null ? null : payload.output(),
                        StorageExpansionExecutionSupport.MAX_EXECUTION_OUTPUT_LENGTH,
                        "execution output"
                )),
                executionSupport.normalizeOptionalText(
                        payload == null ? null : payload.externalUrl(),
                        StorageExpansionExecutionSupport.MAX_EXECUTION_URL_LENGTH,
                        "execution externalUrl"
                ),
                executionSupport.normalizeArtifactSha256(payload == null ? null : payload.artifactSha256()),
                null,
                false,
                executionSupport.sanitizeNotes(executionSupport.normalizeOptionalText(
                        payload == null ? null : payload.notes(),
                        StorageExpansionExecutionSupport.MAX_EXECUTION_NOTES_LENGTH,
                        "execution notes"
                )),
                user.loginId(),
                OffsetDateTime.now()
        ));
        return StorageExpansionExecutionResponse.of(saved);
    }

    public StorageExpansionRequestResponse applyFromExecution(AuthenticatedUser user, long requestId, long executionId) {
        requireAdmin(user);
        StorageExpansionRequestRecord request = requireApprovedRequest(
                requestId,
                "Storage expansion apply from execution requires APPROVED status."
        );
        StorageExpansionExecutionRecord execution = executionRepository.findById(executionId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Storage expansion execution record not found."));
        if (execution.requestId() != request.id()) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion execution record does not belong to this request.");
        }
        if (!"SUCCESS".equals(execution.result())) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion apply from execution requires SUCCESS result.");
        }
        if (!Set.of("APPLY", "GITOPS_PR").contains(execution.executionType())) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion apply from execution requires APPLY or GITOPS_PR execution type.");
        }
        return saveAppliedFromExecution(user, request, execution);
    }

    private void requireAdmin(AuthenticatedUser user) {
        if (!user.isAdmin()) {
            throw new ApiException(ApiErrorCode.AUTHORIZATION_FAILED, "Storage expansion management requires ADMIN role.");
        }
    }

    private StorageExpansionRequestRecord requireExistingRequest(long requestId) {
        return repository.findById(requestId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Storage expansion request not found."));
    }

    private StorageExpansionRequestRecord requireApprovedRequest(long requestId, String message) {
        StorageExpansionRequestRecord request = requireExistingRequest(requestId);
        if (!"APPROVED".equals(request.status())) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, message);
        }
        return request;
    }

    private StorageExpansionRequestResponse saveAppliedFromExecution(
            AuthenticatedUser user,
            StorageExpansionRequestRecord request,
            StorageExpansionExecutionRecord execution
    ) {
        OffsetDateTime now = OffsetDateTime.now();
        StorageExpansionRequestRecord saved = repository.save(new StorageExpansionRequestRecord(
                request.id(),
                request.requestedCapacityBytes(),
                request.serverCount(),
                request.volumesPerServer(),
                request.volumeSizeBytes(),
                request.estimatedRawCapacityBytes(),
                request.estimatedUsableCapacityBytes(),
                "APPLIED",
                request.reason(),
                request.createdBy(),
                user.loginId(),
                now,
                executionSupport.appliedEvidenceFromExecution(execution),
                request.createdAt(),
                now
        ));
        return StorageExpansionRequestResponse.of(saved);
    }

    private List<String> normalizeListStatuses(String status) {
        String normalized = status == null ? "ALL" : status.trim().toUpperCase(Locale.ROOT);
        if (normalized.isBlank() || "ALL".equals(normalized)) {
            return List.of();
        }
        if ("OPEN".equals(normalized)) {
            return List.of("PLANNED", "APPROVED");
        }
        if (!STATUSES.contains(normalized)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion request status filter is invalid.");
        }
        return List.of(normalized);
    }

    private int normalizeListLimit(Integer limit) {
        if (limit == null) {
            return DEFAULT_LIST_LIMIT;
        }
        if (limit < 1 || limit > MAX_LIST_LIMIT) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion page limit must be between 1 and 200.");
        }
        return limit;
    }

    private Long parseListCursor(String cursor) {
        if (cursor == null || cursor.isBlank()) {
            return null;
        }
        try {
            long parsed = Long.parseLong(cursor.trim());
            if (parsed < 1) {
                throw new NumberFormatException("cursor must be positive");
            }
            return parsed;
        } catch (NumberFormatException exception) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion page cursor is invalid.");
        }
    }

    private long normalizeRequestedCapacity(Long requestedCapacityBytes) {
        if (requestedCapacityBytes == null || requestedCapacityBytes <= 0) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "requestedCapacityBytes must be positive.");
        }
        if (requestedCapacityBytes > MAX_REQUESTED_CAPACITY_BYTES) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "requestedCapacityBytes exceeds the limit.");
        }
        return requestedCapacityBytes;
    }

    private int normalizeServerCount(Integer serverCount) {
        int value = serverCount == null ? DEFAULT_SERVER_COUNT : serverCount;
        if (value < MIN_SERVER_COUNT || value > MAX_SERVER_COUNT) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "serverCount must be between 4 and 32.");
        }
        return value;
    }

    private int normalizeVolumesPerServer(Integer volumesPerServer) {
        int value = volumesPerServer == null ? DEFAULT_VOLUMES_PER_SERVER : volumesPerServer;
        if (value < 1 || value > MAX_VOLUMES_PER_SERVER) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "volumesPerServer must be between 1 and 16.");
        }
        return value;
    }

    private String normalizeStatus(String status) {
        String value = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);
        if (!STATUSES.contains(value)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion status is invalid.");
        }
        return value;
    }

    private void validateTransition(String currentStatus, String nextStatus) {
        if (currentStatus.equals(nextStatus)) {
            return;
        }
        if ("PLANNED".equals(currentStatus) && ("APPROVED".equals(nextStatus) || "REJECTED".equals(nextStatus))) {
            return;
        }
        if ("APPROVED".equals(currentStatus) && ("APPLIED".equals(nextStatus) || "REJECTED".equals(nextStatus))) {
            return;
        }
        throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion status transition is invalid.");
    }

    private String normalizeReason(String reason) {
        String value = reason == null ? "" : reason.trim();
        if (value.isBlank()) {
            return null;
        }
        if (value.length() > MAX_REASON_LENGTH) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion reason must be 512 characters or fewer.");
        }
        return value;
    }

    private String normalizeAppliedEvidence(String evidence, String status) {
        String value = evidence == null ? "" : evidence.trim();
        if (!"APPLIED".equals(status)) {
            return value.isBlank() ? null : limitAppliedEvidence(value);
        }
        if (value.isBlank()) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "appliedEvidence is required when marking storage expansion APPLIED.");
        }
        return limitAppliedEvidence(value);
    }

    private String limitAppliedEvidence(String value) {
        if (value.length() > StorageExpansionExecutionSupport.MAX_APPLIED_EVIDENCE_LENGTH) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "appliedEvidence must be 512 characters or fewer.");
        }
        return value;
    }

    private long roundUpToGiB(long bytes) {
        return ceilDiv(bytes, GIB) * GIB;
    }

    private int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }

    private long ceilDiv(long value, long divisor) {
        return (value + divisor - 1L) / divisor;
    }

    private long multiplyExact(long left, long right) {
        try {
            return Math.multiplyExact(left, right);
        } catch (ArithmeticException exception) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion capacity plan exceeds the limit.");
        }
    }
}
