package com.example.osmu.object;

import com.example.osmu.auth.AuthenticatedUser;
import com.example.osmu.common.error.ApiErrorCode;
import com.example.osmu.common.error.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Enumeration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

/**
 * Evaluates S3 HTTP headers, conditional preconditions, ranges, metadata, copy sources, and query constraints.
 */
@Component
public class S3ObjectHeaderEvaluator {

    static final String OSMU_TAGS_HEADER = "X-OSMU-Tags";
    static final String AWS_TAGGING_HEADER = "x-amz-tagging";
    static final String AWS_METADATA_DIRECTIVE_HEADER = "x-amz-metadata-directive";
    static final String AWS_TAGGING_DIRECTIVE_HEADER = "x-amz-tagging-directive";
    static final String AWS_USER_METADATA_PREFIX = "x-amz-meta-";
    static final String AWS_COPY_SOURCE_IF_MATCH_HEADER = "x-amz-copy-source-if-match";
    static final String AWS_COPY_SOURCE_IF_NONE_MATCH_HEADER = "x-amz-copy-source-if-none-match";
    static final String AWS_COPY_SOURCE_IF_MODIFIED_SINCE_HEADER = "x-amz-copy-source-if-modified-since";
    static final String AWS_COPY_SOURCE_IF_UNMODIFIED_SINCE_HEADER = "x-amz-copy-source-if-unmodified-since";
    static final String AWS_CHECKSUM_TYPE_HEADER = "x-amz-checksum-type";
    static final String AWS_CHECKSUM_SHA256_HEADER = "x-amz-checksum-sha256";
    static final String AWS_CHECKSUM_SHA1_HEADER = "x-amz-checksum-sha1";
    static final String AWS_CHECKSUM_CRC32_HEADER = "x-amz-checksum-crc32";
    static final String AWS_CHECKSUM_CRC32C_HEADER = "x-amz-checksum-crc32c";
    static final String AWS_CHECKSUM_CRC64NVME_HEADER = "x-amz-checksum-crc64nvme";
    static final String AWS_CHECKSUM_ALGORITHM_HEADER = "x-amz-checksum-algorithm";
    static final String AWS_SDK_CHECKSUM_ALGORITHM_HEADER = "x-amz-sdk-checksum-algorithm";
    static final String AWS_ACL_HEADER = "x-amz-acl";
    static final List<String> AWS_ACL_GRANT_HEADERS = List.of(
            "x-amz-grant-full-control",
            "x-amz-grant-read",
            "x-amz-grant-read-acp",
            "x-amz-grant-write-acp"
    );
    static final String AWS_OBJECT_LOCK_MODE_HEADER = "x-amz-object-lock-mode";
    static final String AWS_OBJECT_LOCK_RETAIN_UNTIL_DATE_HEADER = "x-amz-object-lock-retain-until-date";
    static final String AWS_OBJECT_LOCK_LEGAL_HOLD_HEADER = "x-amz-object-lock-legal-hold";
    static final String AWS_SSE_HEADER = "x-amz-server-side-encryption";
    static final String AWS_SSE_KMS_KEY_ID_HEADER = "x-amz-server-side-encryption-aws-kms-key-id";
    static final String AWS_SSE_CONTEXT_HEADER = "x-amz-server-side-encryption-context";
    static final String AWS_SSE_BUCKET_KEY_ENABLED_HEADER = "x-amz-server-side-encryption-bucket-key-enabled";
    static final String AWS_SSE_CUSTOMER_ALGORITHM_HEADER = "x-amz-server-side-encryption-customer-algorithm";
    static final String AWS_SSE_CUSTOMER_KEY_HEADER = "x-amz-server-side-encryption-customer-key";
    static final String AWS_SSE_CUSTOMER_KEY_MD5_HEADER = "x-amz-server-side-encryption-customer-key-MD5";
    static final String AWS_STORAGE_CLASS_HEADER = "x-amz-storage-class";
    static final String AWS_WEBSITE_REDIRECT_HEADER = "x-amz-website-redirect-location";
    static final String AWS_REQUEST_PAYER_HEADER = "x-amz-request-payer";
    static final String AWS_EXPECTED_BUCKET_OWNER_HEADER = "x-amz-expected-bucket-owner";
    static final String HTTP_IF_RANGE_HEADER = "If-Range";
    static final int DEFAULT_MAX_KEYS = 1000;
    static final int DEFAULT_MAX_UPLOADS = 1000;
    static final int DEFAULT_MAX_PARTS = 1000;
    static final int MAX_MULTIPART_PART_NUMBER = 10_000;

    public ResponseEntity.BodyBuilder objectHeaders(ResponseEntity.BodyBuilder builder, StoredObjectRecord metadata) {
        ResponseEntity.BodyBuilder result = builder
                .contentType(MediaType.parseMediaType(metadata.contentType()))
                .contentLength(metadata.sizeBytes())
                .lastModified(metadata.lastModifiedAt().toInstant().toEpochMilli())
                .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                .header("x-amz-tagging-count", String.valueOf(metadata.tags().size()))
                .header(OSMU_TAGS_HEADER, tagsHeader(metadata));
        if (!metadata.etag().isBlank()) {
            result.eTag(quoted(metadata.etag()));
        }
        metadata.checksums().forEach(result::header);
        applyUserMetadataHeaders(result, metadata.userMetadata());
        return result;
    }

    public ResponseEntity<StreamingResponseBody> conditionalGetResponse(HttpServletRequest request, StoredObjectStream object) {
        ConditionalDecision decision = conditionalDecision(
                request,
                object.metadata().etag(),
                object.metadata().lastModifiedAt().toInstant()
        );
        if (decision == ConditionalDecision.NONE) {
            return null;
        }
        ResponseEntity.BodyBuilder builder = objectHeadersWithoutBody(ResponseEntity.status(decision.status()), object.metadata());
        return builder.body(null);
    }

    public ResponseEntity<Void> conditionalHeadResponse(HttpServletRequest request, ObjectMetadataDetail metadata) {
        ConditionalDecision decision = conditionalDecision(request, metadata.etag(), metadata.lastModifiedAt().toInstant());
        if (decision == ConditionalDecision.NONE) {
            return null;
        }
        ResponseEntity.BodyBuilder builder = ResponseEntity.status(decision.status())
                .lastModified(metadata.lastModifiedAt().toInstant().toEpochMilli())
                .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                .header("x-amz-tagging-count", String.valueOf(metadata.tags().size()));
        if (!metadata.etag().isBlank()) {
            builder.eTag(quoted(metadata.etag()));
        }
        metadata.checksums().forEach(builder::header);
        applyUserMetadataHeaders(builder, metadata.userMetadata());
        return builder.build();
    }

    public void assertCopySourcePreconditions(HttpServletRequest request, StoredObjectRecord sourceObject) {
        String ifMatch = request.getHeader(AWS_COPY_SOURCE_IF_MATCH_HEADER);
        boolean ifMatchPresent = ifMatch != null && !ifMatch.isBlank();
        boolean ifMatchSatisfied = ifMatchPresent && matchesEtag(ifMatch, sourceObject.etag());
        if (ifMatchPresent && !ifMatchSatisfied) {
            throw copySourcePreconditionFailed();
        }
        Instant roundedLastModified = roundedLastModified(sourceObject.lastModifiedAt().toInstant());
        Instant ifUnmodifiedSince = httpDate(request.getHeader(AWS_COPY_SOURCE_IF_UNMODIFIED_SINCE_HEADER));
        if (ifUnmodifiedSince != null && roundedLastModified.isAfter(ifUnmodifiedSince) && !ifMatchSatisfied) {
            throw copySourcePreconditionFailed();
        }
        String ifNoneMatch = request.getHeader(AWS_COPY_SOURCE_IF_NONE_MATCH_HEADER);
        if (ifNoneMatch != null && !ifNoneMatch.isBlank() && matchesEtag(ifNoneMatch, sourceObject.etag())) {
            throw copySourcePreconditionFailed();
        }
        Instant ifModifiedSince = httpDate(request.getHeader(AWS_COPY_SOURCE_IF_MODIFIED_SINCE_HEADER));
        if (ifModifiedSince != null && !roundedLastModified.isAfter(ifModifiedSince)) {
            throw copySourcePreconditionFailed();
        }
    }

    public void assertCopyTargetPreconditions(
            HttpServletRequest request,
            String targetBucketName,
            String targetObjectKey,
            AuthenticatedUser user,
            ObjectService objectService
    ) {
        String ifMatch = request.getHeader(HttpHeaders.IF_MATCH);
        String ifNoneMatch = request.getHeader(HttpHeaders.IF_NONE_MATCH);
        if ((ifMatch == null || ifMatch.isBlank()) && (ifNoneMatch == null || ifNoneMatch.isBlank())) {
            return;
        }
        StoredObjectRecord targetObject = objectService.activeMetadataForWrite(targetBucketName, targetObjectKey, user).orElse(null);
        if (ifMatch != null && !ifMatch.isBlank()
                && (targetObject == null || !matchesEtag(ifMatch, targetObject.etag()))) {
            throw copySourcePreconditionFailed();
        }
        if (targetObject != null && ifNoneMatch != null && !ifNoneMatch.isBlank()
                && matchesEtag(ifNoneMatch, targetObject.etag())) {
            throw copySourcePreconditionFailed();
        }
    }

    public String contentType(HttpServletRequest request) {
        String contentType = request.getContentType();
        return contentType == null || contentType.isBlank()
                ? MediaType.APPLICATION_OCTET_STREAM_VALUE
                : contentType;
    }

    public ByteRange byteRange(HttpServletRequest request, StoredObjectRecord metadata) {
        String rangeHeader = request.getHeader(HttpHeaders.RANGE);
        if (rangeHeader == null || rangeHeader.isBlank()) {
            return null;
        }
        if (!ifRangeAllowsRange(request.getHeader(HTTP_IF_RANGE_HEADER), metadata)) {
            return null;
        }
        return byteRange(rangeHeader, metadata.sizeBytes());
    }

    public String tags(HttpServletRequest request) {
        String osmuTags = request.getHeader(OSMU_TAGS_HEADER);
        if (osmuTags != null && !osmuTags.isBlank()) {
            return osmuTags;
        }
        String awsTags = request.getHeader(AWS_TAGGING_HEADER);
        if (awsTags == null || awsTags.isBlank()) {
            return "";
        }
        return Arrays.stream(awsTags.split("&"))
                .map(String::trim)
                .filter(pair -> !pair.isBlank())
                .map(this::decodeTagPair)
                .collect(Collectors.joining(","));
    }

    public String tagsHeader(StoredObjectRecord metadata) {
        return metadata.tags().entrySet().stream()
                .map(entry -> entry.getKey() + "=" + entry.getValue())
                .collect(Collectors.joining(","));
    }

    public Map<String, String> userMetadata(HttpServletRequest request) {
        Map<String, String> metadata = new LinkedHashMap<>();
        Enumeration<String> headerNames = request.getHeaderNames();
        while (headerNames != null && headerNames.hasMoreElements()) {
            String headerName = headerNames.nextElement();
            String normalizedHeaderName = headerName.toLowerCase(Locale.ROOT);
            if (!normalizedHeaderName.startsWith(AWS_USER_METADATA_PREFIX)) {
                continue;
            }
            if (normalizedHeaderName.length() == AWS_USER_METADATA_PREFIX.length()) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "x-amz-meta-* metadata name is required.");
            }
            String value = request.getHeader(headerName);
            metadata.put(normalizedHeaderName, value == null ? "" : value);
        }
        return Map.copyOf(metadata);
    }

    public void applyUserMetadataHeaders(ResponseEntity.BodyBuilder builder, Map<String, String> userMetadata) {
        if (userMetadata == null || userMetadata.isEmpty()) {
            return;
        }
        userMetadata.forEach(builder::header);
    }

    public CopySource copySource(String rawCopySource) {
        String source = rawCopySource == null ? "" : rawCopySource.trim();
        if (source.startsWith("/")) {
            source = source.substring(1);
        }
        String versionId = null;
        int queryIndex = source.indexOf('?');
        if (queryIndex >= 0) {
            versionId = copySourceVersionId(source.substring(queryIndex + 1));
            source = source.substring(0, queryIndex);
        }
        int separatorIndex = source.indexOf('/');
        if (separatorIndex <= 0 || separatorIndex == source.length() - 1) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "x-amz-copy-source must use /bucket/key.");
        }
        String sourceBucketName = decode(source.substring(0, separatorIndex));
        String sourceObjectKey = decode(source.substring(separatorIndex + 1));
        if (sourceBucketName.isBlank() || sourceObjectKey.isBlank()) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "x-amz-copy-source must use /bucket/key.");
        }
        return new CopySource(sourceBucketName, sourceObjectKey, versionId);
    }

    public StoredObjectStream copySourceObject(CopySource copySource, AuthenticatedUser user, ObjectService objectService) {
        if (copySource.versionId() == null || copySource.versionId().isBlank()) {
            return objectService.downloadStream(copySource.bucketName(), copySource.objectKey(), user);
        }
        return objectService.downloadVersion(copySource.bucketName(), copySource.objectKey(), copySource.versionId(), user);
    }

    public String copyDirective(String rawDirective, String headerName) {
        if (rawDirective == null || rawDirective.isBlank()) {
            return "COPY";
        }
        String directive = rawDirective.trim().toUpperCase(Locale.ROOT);
        if (!"COPY".equals(directive) && !"REPLACE".equals(directive)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, headerName + " must be COPY or REPLACE.");
        }
        return directive;
    }

    public String copyObjectChecksumHeader(HttpServletRequest request) {
        String rawAlgorithm = singleNonBlankHeaderValue(
                request,
                AWS_CHECKSUM_ALGORITHM_HEADER,
                AWS_CHECKSUM_ALGORITHM_HEADER + " must specify one checksum algorithm."
        );
        if (rawAlgorithm.isBlank()) {
            return null;
        }
        return switch (rawAlgorithm.trim().toUpperCase(Locale.ROOT)) {
            case "SHA256" -> AWS_CHECKSUM_SHA256_HEADER;
            case "SHA1" -> AWS_CHECKSUM_SHA1_HEADER;
            case "CRC32" -> AWS_CHECKSUM_CRC32_HEADER;
            case "CRC32C" -> AWS_CHECKSUM_CRC32C_HEADER;
            case "CRC64NVME" -> AWS_CHECKSUM_CRC64NVME_HEADER;
            default -> throw new ApiException(ApiErrorCode.VALIDATION_ERROR, AWS_CHECKSUM_ALGORITHM_HEADER + " is not supported.");
        };
    }

    public void validateMultipartInitiateUnsupportedControls(HttpServletRequest request) {
        String acl = request.getHeader(AWS_ACL_HEADER);
        if (acl != null && !acl.isBlank() && !"private".equalsIgnoreCase(acl.trim())) {
            throw unsupportedMultipartInitiateHeader(AWS_ACL_HEADER);
        }
        for (String headerName : AWS_ACL_GRANT_HEADERS) {
            rejectNonBlankHeader(request, headerName, "CreateMultipartUpload");
        }
        for (String headerName : List.of(
                AWS_OBJECT_LOCK_MODE_HEADER,
                AWS_OBJECT_LOCK_RETAIN_UNTIL_DATE_HEADER,
                AWS_OBJECT_LOCK_LEGAL_HOLD_HEADER,
                AWS_SSE_HEADER,
                AWS_SSE_KMS_KEY_ID_HEADER,
                AWS_SSE_CONTEXT_HEADER,
                AWS_SSE_BUCKET_KEY_ENABLED_HEADER,
                AWS_SSE_CUSTOMER_ALGORITHM_HEADER,
                AWS_SSE_CUSTOMER_KEY_HEADER,
                AWS_SSE_CUSTOMER_KEY_MD5_HEADER,
                AWS_WEBSITE_REDIRECT_HEADER,
                AWS_REQUEST_PAYER_HEADER
        )) {
            rejectNonBlankHeader(request, headerName, "CreateMultipartUpload");
        }
        String storageClass = request.getHeader(AWS_STORAGE_CLASS_HEADER);
        if (storageClass != null && !storageClass.isBlank() && !"STANDARD".equalsIgnoreCase(storageClass.trim())) {
            throw unsupportedMultipartInitiateHeader(AWS_STORAGE_CLASS_HEADER);
        }
    }

    public void validateMultipartCompleteUnsupportedControls(HttpServletRequest request) {
        for (String headerName : List.of(
                AWS_CHECKSUM_ALGORITHM_HEADER,
                AWS_REQUEST_PAYER_HEADER,
                AWS_EXPECTED_BUCKET_OWNER_HEADER,
                AWS_SSE_CUSTOMER_ALGORITHM_HEADER,
                AWS_SSE_CUSTOMER_KEY_HEADER,
                AWS_SSE_CUSTOMER_KEY_MD5_HEADER
        )) {
            rejectNonBlankHeader(request, headerName, "CompleteMultipartUpload");
        }
    }

    public String multipartInitiateChecksumAlgorithm(HttpServletRequest request) {
        String checksumHeader = copyObjectChecksumHeader(request);
        return checksumHeader == null ? "" : checksumAlgorithm(checksumHeader);
    }

    public String multipartInitiateChecksumType(HttpServletRequest request, String checksumAlgorithm) {
        String rawChecksumType = singleNonBlankHeaderValue(
                request,
                AWS_CHECKSUM_TYPE_HEADER,
                AWS_CHECKSUM_TYPE_HEADER + " must specify one checksum type."
        );
        if (rawChecksumType.isBlank()) {
            return "";
        }
        String checksumType = rawChecksumType.trim().toUpperCase(Locale.ROOT);
        if (!"COMPOSITE".equals(checksumType) && !"FULL_OBJECT".equals(checksumType)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, AWS_CHECKSUM_TYPE_HEADER + " must be COMPOSITE or FULL_OBJECT.");
        }
        if ("COMPOSITE".equals(checksumType) && "CRC64NVME".equals(checksumAlgorithm)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, AWS_CHECKSUM_TYPE_HEADER + " COMPOSITE is not supported for CRC64NVME.");
        }
        if ("FULL_OBJECT".equals(checksumType)
                && ("SHA1".equals(checksumAlgorithm) || "SHA256".equals(checksumAlgorithm))) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, AWS_CHECKSUM_TYPE_HEADER + " FULL_OBJECT requires a CRC checksum algorithm.");
        }
        return checksumType;
    }

    public int normalizeMaxKeys(Integer maxKeys) {
        if (maxKeys == null) {
            return DEFAULT_MAX_KEYS;
        }
        if (maxKeys < 1 || maxKeys > DEFAULT_MAX_KEYS) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "max-keys must be between 1 and 1000.");
        }
        return maxKeys;
    }

    public int normalizeMaxUploads(Integer maxUploads) {
        if (maxUploads == null) {
            return DEFAULT_MAX_UPLOADS;
        }
        if (maxUploads < 1 || maxUploads > DEFAULT_MAX_UPLOADS) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "max-uploads must be between 1 and 1000.");
        }
        return maxUploads;
    }

    public int normalizeMaxParts(Integer maxParts) {
        if (maxParts == null) {
            return DEFAULT_MAX_PARTS;
        }
        if (maxParts < 1 || maxParts > DEFAULT_MAX_PARTS) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "max-parts must be between 1 and 1000.");
        }
        return maxParts;
    }

    public int normalizePartNumberMarker(Integer partNumberMarker) {
        if (partNumberMarker == null) {
            return 0;
        }
        if (partNumberMarker < 0 || partNumberMarker > MAX_MULTIPART_PART_NUMBER) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "part-number-marker must be between 0 and 10000.");
        }
        return partNumberMarker;
    }

    public boolean useUrlEncoding(String encodingType) {
        if (encodingType == null || encodingType.isBlank()) {
            return false;
        }
        if ("url".equals(encodingType)) {
            return true;
        }
        throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "encoding-type must be url.");
    }

    public boolean useFetchOwner(String fetchOwner) {
        if (fetchOwner == null || fetchOwner.isBlank()) {
            return false;
        }
        if ("true".equalsIgnoreCase(fetchOwner)) {
            return true;
        }
        if ("false".equalsIgnoreCase(fetchOwner)) {
            return false;
        }
        throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "fetch-owner must be true or false.");
    }

    public Long optionalLongHeader(HttpServletRequest request, String primaryName, String fallbackName) {
        String rawValue = firstHeader(request, primaryName, fallbackName);
        if (rawValue == null || rawValue.isBlank()) {
            return null;
        }
        return parsePositiveLong(rawValue, primaryName);
    }

    public Integer optionalIntHeader(HttpServletRequest request, String name) {
        String rawValue = request.getHeader(name);
        if (rawValue == null || rawValue.isBlank()) {
            return null;
        }
        long parsed = parsePositiveLong(rawValue, name);
        if (parsed > Integer.MAX_VALUE) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, name + " is too large.");
        }
        return (int) parsed;
    }

    public String singleNonBlankHeaderValue(
            HttpServletRequest request,
            String headerName,
            String multipleValuesMessage
    ) {
        List<String> values = nonBlankHeaderValues(request, headerName);
        if (values.isEmpty()) {
            return "";
        }
        if (values.size() > 1 || values.get(0).contains(",")) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, multipleValuesMessage);
        }
        return values.get(0);
    }

    public List<String> nonBlankHeaderValues(HttpServletRequest request, String headerName) {
        List<String> values = new ArrayList<>();
        Enumeration<String> headerValues = request.getHeaders(headerName);
        while (headerValues != null && headerValues.hasMoreElements()) {
            String value = headerValues.nextElement();
            if (value != null && !value.isBlank()) {
                values.add(value.trim());
            }
        }
        return values;
    }

    public static long parsePositiveLong(String rawValue, String headerName) {
        try {
            long parsed = Long.parseLong(rawValue.trim());
            if (parsed <= 0) {
                throw new NumberFormatException("not positive");
            }
            return parsed;
        } catch (NumberFormatException exception) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, headerName + " must be a positive number.");
        }
    }

    public static long parseNonNegativeLong(String rawValue, String headerName) {
        try {
            long parsed = Long.parseLong(rawValue.trim());
            if (parsed < 0) {
                throw new NumberFormatException("negative");
            }
            return parsed;
        } catch (NumberFormatException exception) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, headerName + " must be a non-negative number.");
        }
    }

    public static String checksumAlgorithm(String headerName) {
        return switch (headerName == null ? "" : headerName.toLowerCase(Locale.ROOT)) {
            case AWS_CHECKSUM_SHA256_HEADER -> "SHA256";
            case AWS_CHECKSUM_SHA1_HEADER -> "SHA1";
            case AWS_CHECKSUM_CRC32_HEADER -> "CRC32";
            case AWS_CHECKSUM_CRC32C_HEADER -> "CRC32C";
            case AWS_CHECKSUM_CRC64NVME_HEADER -> "CRC64NVME";
            default -> "";
        };
    }

    public static String checksumResultElementName(String headerName) {
        return switch (headerName == null ? "" : headerName.toLowerCase(Locale.ROOT)) {
            case AWS_CHECKSUM_SHA256_HEADER -> "ChecksumSHA256";
            case AWS_CHECKSUM_SHA1_HEADER -> "ChecksumSHA1";
            case AWS_CHECKSUM_CRC32_HEADER -> "ChecksumCRC32";
            case AWS_CHECKSUM_CRC32C_HEADER -> "ChecksumCRC32C";
            case AWS_CHECKSUM_CRC64NVME_HEADER -> "ChecksumCRC64NVME";
            default -> "";
        };
    }

    public static String quoted(String value) {
        return "\"" + value + "\"";
    }

    public static String unquote(String value) {
        String normalized = value == null ? "" : value.trim();
        if (normalized.startsWith("W/")) {
            normalized = normalized.substring(2).trim();
        }
        if (normalized.length() >= 2 && normalized.startsWith("\"") && normalized.endsWith("\"")) {
            return normalized.substring(1, normalized.length() - 1);
        }
        return normalized;
    }

    private ResponseEntity.BodyBuilder objectHeadersWithoutBody(ResponseEntity.BodyBuilder builder, StoredObjectRecord metadata) {
        ResponseEntity.BodyBuilder result = builder
                .lastModified(metadata.lastModifiedAt().toInstant().toEpochMilli())
                .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                .header("x-amz-tagging-count", String.valueOf(metadata.tags().size()))
                .header(OSMU_TAGS_HEADER, tagsHeader(metadata));
        if (!metadata.etag().isBlank()) {
            result.eTag(quoted(metadata.etag()));
        }
        metadata.checksums().forEach(result::header);
        applyUserMetadataHeaders(result, metadata.userMetadata());
        return result;
    }

    private ConditionalDecision conditionalDecision(HttpServletRequest request, String rawEtag, Instant lastModifiedAt) {
        boolean etagAvailable = rawEtag != null && !rawEtag.isBlank();
        Instant roundedLastModified = roundedLastModified(lastModifiedAt);
        String ifMatch = request.getHeader(HttpHeaders.IF_MATCH);
        boolean ifMatchPresent = etagAvailable && ifMatch != null && !ifMatch.isBlank();
        boolean ifMatchSatisfied = ifMatchPresent && matchesEtag(ifMatch, rawEtag);
        Instant ifUnmodifiedSince = httpDate(request.getHeader(HttpHeaders.IF_UNMODIFIED_SINCE));
        if (ifMatchPresent && !ifMatchSatisfied) {
            return ConditionalDecision.PRECONDITION_FAILED;
        }
        if (ifUnmodifiedSince != null && roundedLastModified.isAfter(ifUnmodifiedSince)) {
            return ifMatchSatisfied ? ConditionalDecision.NONE : ConditionalDecision.PRECONDITION_FAILED;
        }
        String ifNoneMatch = request.getHeader(HttpHeaders.IF_NONE_MATCH);
        if (etagAvailable && ifNoneMatch != null && !ifNoneMatch.isBlank()) {
            return matchesEtag(ifNoneMatch, rawEtag) ? ConditionalDecision.NOT_MODIFIED : ConditionalDecision.NONE;
        }
        Instant ifModifiedSince = httpDate(request.getHeader(HttpHeaders.IF_MODIFIED_SINCE));
        if (ifModifiedSince != null && !roundedLastModified.isAfter(ifModifiedSince)) {
            return ConditionalDecision.NOT_MODIFIED;
        }
        return ConditionalDecision.NONE;
    }

    private ApiException copySourcePreconditionFailed() {
        return new ApiException(
                ApiErrorCode.PRECONDITION_FAILED,
                "At least one of the preconditions you specified did not hold."
        );
    }

    private Instant roundedLastModified(Instant lastModifiedAt) {
        return (lastModifiedAt == null ? Instant.EPOCH : lastModifiedAt).truncatedTo(ChronoUnit.SECONDS);
    }

    private Instant httpDate(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            return DateTimeFormatter.RFC_1123_DATE_TIME.parse(value, Instant::from);
        } catch (DateTimeParseException exception) {
            return null;
        }
    }

    private boolean matchesEtag(String candidates, String rawEtag) {
        String unquotedEtag = unquote(rawEtag);
        for (String candidate : candidates.split(",")) {
            String normalized = candidate.trim();
            if ("*".equals(normalized) || unquote(normalized).equals(unquotedEtag)) {
                return true;
            }
        }
        return false;
    }

    private boolean ifRangeAllowsRange(String ifRange, StoredObjectRecord metadata) {
        if (ifRange == null || ifRange.isBlank()) {
            return true;
        }
        String normalized = ifRange.trim();
        if (normalized.startsWith("\"") || normalized.startsWith("W/")) {
            return metadata.etag() != null
                    && !metadata.etag().isBlank()
                    && matchesEtag(normalized, metadata.etag());
        }
        Instant ifRangeDate = httpDate(normalized);
        return ifRangeDate != null
                && !roundedLastModified(metadata.lastModifiedAt().toInstant()).isAfter(ifRangeDate);
    }

    private ByteRange byteRange(String header, long sizeBytes) {
        if (header == null || header.isBlank()) {
            return null;
        }
        if (!header.startsWith("bytes=") || header.contains(",") || sizeBytes <= 0) {
            throw invalidRange();
        }
        String spec = header.substring("bytes=".length()).trim();
        int separatorIndex = spec.indexOf('-');
        if (spec.isBlank() || separatorIndex < 0) {
            throw invalidRange();
        }
        String rawStart = spec.substring(0, separatorIndex).trim();
        String rawEnd = spec.substring(separatorIndex + 1).trim();
        try {
            if (rawStart.isBlank()) {
                long suffixLength = Long.parseLong(rawEnd);
                if (suffixLength <= 0) {
                    throw invalidRange();
                }
                return new ByteRange(Math.max(0, sizeBytes - suffixLength), sizeBytes - 1);
            }
            long start = Long.parseLong(rawStart);
            long end = rawEnd.isBlank() ? sizeBytes - 1 : Long.parseLong(rawEnd);
            if (start < 0 || end < start || start >= sizeBytes) {
                throw invalidRange();
            }
            return new ByteRange(start, Math.min(end, sizeBytes - 1));
        } catch (NumberFormatException exception) {
            throw invalidRange();
        }
    }

    private ApiException invalidRange() {
        return new ApiException(ApiErrorCode.RANGE_NOT_SATISFIABLE, "Invalid Range header.");
    }

    private String decodeTagPair(String pair) {
        int separatorIndex = pair.indexOf('=');
        if (separatorIndex <= 0 || separatorIndex == pair.length() - 1) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "x-amz-tagging must use key=value pairs.");
        }
        return decode(pair.substring(0, separatorIndex)) + "=" + decode(pair.substring(separatorIndex + 1));
    }

    private String decode(String value) {
        return URLDecoder.decode(value, StandardCharsets.UTF_8);
    }

    private String copySourceVersionId(String query) {
        String versionId = null;
        for (String pair : query.split("&")) {
            if (pair.isBlank()) {
                continue;
            }
            int separatorIndex = pair.indexOf('=');
            String name = separatorIndex < 0 ? decode(pair) : decode(pair.substring(0, separatorIndex));
            String value = separatorIndex < 0 ? "" : decode(pair.substring(separatorIndex + 1));
            if (!"versionId".equals(name)) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Only x-amz-copy-source versionId query is supported.");
            }
            if (versionId != null) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "x-amz-copy-source versionId must be specified once.");
            }
            versionId = value;
        }
        if (versionId == null || versionId.isBlank()) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "x-amz-copy-source versionId is required.");
        }
        return versionId;
    }

    private void rejectNonBlankHeader(HttpServletRequest request, String headerName, String operation) {
        String value = request.getHeader(headerName);
        if (value != null && !value.isBlank()) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, headerName + " is not supported for S3 " + operation + ".");
        }
    }

    private ApiException unsupportedMultipartInitiateHeader(String headerName) {
        return new ApiException(ApiErrorCode.VALIDATION_ERROR, headerName + " is not supported for S3 CreateMultipartUpload.");
    }

    private String firstHeader(HttpServletRequest request, String primaryName, String fallbackName) {
        String value = request.getHeader(primaryName);
        if (value != null && !value.isBlank()) {
            return value;
        }
        return request.getHeader(fallbackName);
    }

    record ByteRange(long start, long end) {
        long length() {
            return end - start + 1;
        }
    }

    record CopySource(String bucketName, String objectKey, String versionId) {
    }

    enum ConditionalDecision {
        NONE(0),
        NOT_MODIFIED(304),
        PRECONDITION_FAILED(412);

        private final int status;

        ConditionalDecision(int status) {
            this.status = status;
        }

        int status() {
            return status;
        }
    }
}
