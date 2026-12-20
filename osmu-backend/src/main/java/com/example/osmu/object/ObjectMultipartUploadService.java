package com.example.osmu.object;

import com.example.osmu.auth.AuthenticatedUser;
import com.example.osmu.bucket.BucketService;
import com.example.osmu.common.error.ApiErrorCode;
import com.example.osmu.common.error.ApiException;
import com.example.osmu.object.repository.MultipartUploadPartChecksumRepository;
import com.example.osmu.object.repository.ObjectMetadataRepository;
import com.example.osmu.object.repository.ObjectVersionRepository;
import com.example.osmu.object.repository.PresignedUploadSessionRepository;
import com.example.osmu.storage.ObjectStorageAdapter;
import com.example.osmu.storage.ObjectStorageFailures;
import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.zip.CRC32;
import java.util.zip.CRC32C;
import java.util.zip.Checksum;
import org.springframework.stereotype.Component;

/**
 * Manages S3/UI multipart upload initiation, part uploads, checksum negotiation, completion, and abort.
 */
@Component
public class ObjectMultipartUploadService {

    private static final long DEFAULT_MULTIPART_PART_SIZE_BYTES = 64L * 1024L * 1024L;
    private static final long MIN_MULTIPART_PART_SIZE_BYTES = 5L * 1024L * 1024L;
    private static final int MAX_MULTIPART_PART_COUNT = 10_000;

    private final BucketService bucketService;
    private final ObjectStorageAdapter storageAdapter;
    private final ObjectMetadataRepository objectMetadataRepository;
    private final ObjectVersionRepository objectVersionRepository;
    private final PresignedUploadSessionRepository uploadSessionRepository;
    private final MultipartUploadPartChecksumRepository multipartPartChecksumRepository;

    public ObjectMultipartUploadService(
            BucketService bucketService,
            ObjectStorageAdapter storageAdapter,
            ObjectMetadataRepository objectMetadataRepository,
            ObjectVersionRepository objectVersionRepository,
            PresignedUploadSessionRepository uploadSessionRepository,
            MultipartUploadPartChecksumRepository multipartPartChecksumRepository
    ) {
        this.bucketService = bucketService;
        this.storageAdapter = storageAdapter;
        this.objectMetadataRepository = objectMetadataRepository;
        this.objectVersionRepository = objectVersionRepository;
        this.uploadSessionRepository = uploadSessionRepository;
        this.multipartPartChecksumRepository = multipartPartChecksumRepository;
    }

    public MultipartUploadCreateResponse createMultipartUpload(
            String bucketName,
            MultipartUploadCreateRequest request,
            AuthenticatedUser user,
            boolean requireExpectedSize
    ) {
        bucketService.assertCanWrite(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(request.key());
        boolean hasExpectedSize = request.sizeBytes() != null;
        if (request.sizeBytes() != null && request.sizeBytes() <= 0) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "sizeBytes must be positive.");
        }
        if (requireExpectedSize && !hasExpectedSize) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "sizeBytes must be positive.");
        }
        if (!hasExpectedSize && request.partSizeBytes() != null && request.partSizeBytes() <= 0) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "partSizeBytes must be positive.");
        }
        long sizeBytes = hasExpectedSize ? normalizeMultipartSize(request.sizeBytes()) : 0L;
        long partSizeBytes = hasExpectedSize ? normalizeMultipartPartSize(request.partSizeBytes(), sizeBytes) : 0L;
        int partCount = hasExpectedSize ? multipartPartCount(sizeBytes, partSizeBytes) : 0;
        StoredObjectRecord previous = ObjectStorageFailures.run(
                "presigned upload previous stat",
                () -> storageAdapter.statObject(normalizedBucketName, normalizedKey)
        ).orElse(null);
        String tags = ObjectServiceSupport.normalizeTags(request.tags());
        String checksumAlgorithm = normalizeChecksumNegotiation(request.checksumAlgorithm());
        String checksumType = normalizeChecksumNegotiation(request.checksumType());
        validateMultipartChecksumNegotiationRequest(checksumAlgorithm, checksumType);

        if (hasExpectedSize) {
            bucketService.assertObjectChangeAllowed(normalizedBucketName, sizeBytes, 1L);
        }
        int expiresInSeconds = ObjectServiceSupport.expiresInSeconds(request.expiresInSeconds());
        StorageMultipartUpload storageUpload = ObjectStorageFailures.run(
                "multipart upload create",
                () -> storageAdapter.createMultipartUpload(
                        normalizedBucketName,
                        normalizedKey,
                        request.contentType(),
                        expiresInSeconds,
                        partNumbers(partCount)
                )
        );

        String uploadId = UUID.randomUUID().toString();
        OffsetDateTime now = OffsetDateTime.now();
        OffsetDateTime expiresAt = now.plusSeconds(expiresInSeconds);
        try {
            uploadSessionRepository.save(new PresignedUploadSession(
                    uploadId,
                    user.id(),
                    normalizedBucketName,
                    normalizedKey,
                    tags,
                    ObjectServiceSupport.UPLOAD_MODE_MULTIPART,
                    storageUpload.storageUploadId(),
                    checksumAlgorithm,
                    checksumType,
                    sizeBytes,
                    partSizeBytes,
                    partCount,
                    "ACTIVE",
                    previous == null ? 0L : previous.sizeBytes(),
                    previous != null,
                    expiresAt,
                    now,
                    null
            ));
        } catch (RuntimeException exception) {
            cleanupMultipartUploadAfterFailure(normalizedBucketName, normalizedKey, storageUpload.storageUploadId(), exception);
            throw exception;
        }

        return new MultipartUploadCreateResponse(
                uploadId,
                normalizedKey,
                sizeBytes,
                partSizeBytes,
                partCount,
                expiresInSeconds,
                expiresAt,
                withByteRanges(storageUpload.parts(), sizeBytes, partSizeBytes)
        );
    }

    public MultipartUploadCreateResponse refreshMultipartUpload(
            String bucketName,
            MultipartUploadRefreshRequest request,
            AuthenticatedUser user
    ) {
        bucketService.assertCanWrite(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(request.key());
        PresignedUploadSession session = requireValidMultipartSession(request.uploadId(), user, normalizedBucketName, normalizedKey);
        if (session.expectedSizeBytes() <= 0 || session.partSizeBytes() <= 0 || session.partCount() <= 0) {
            throw new ApiException(ApiErrorCode.CONFLICT, "Multipart upload session part plan is missing.");
        }
        int expiresInSeconds = ObjectServiceSupport.expiresInSeconds(request.expiresInSeconds());
        StorageMultipartUpload storageUpload = ObjectStorageFailures.run(
                "multipart upload refresh",
                () -> storageAdapter.refreshMultipartUploadParts(
                        normalizedBucketName,
                        normalizedKey,
                        session.storageUploadId(),
                        expiresInSeconds,
                        partNumbers(session.partCount())
                )
        );
        return new MultipartUploadCreateResponse(
                session.uploadId(),
                normalizedKey,
                session.expectedSizeBytes(),
                session.partSizeBytes(),
                session.partCount(),
                expiresInSeconds,
                session.expiresAt(),
                withByteRanges(storageUpload.parts(), session.expectedSizeBytes(), session.partSizeBytes())
        );
    }

    public MultipartUploadPartsResponse listMultipartUploadParts(
            String bucketName,
            MultipartUploadPartsRequest request,
            AuthenticatedUser user
    ) {
        bucketService.assertCanWrite(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(request.key());
        PresignedUploadSession session = requireValidMultipartSession(request.uploadId(), user, normalizedBucketName, normalizedKey);
        List<MultipartUploadUploadedPart> uploadedParts = ObjectStorageFailures.run(
                "multipart upload parts list",
                () -> storageAdapter.listMultipartUploadParts(
                        normalizedBucketName,
                        normalizedKey,
                        session.storageUploadId()
                )
        );
        Map<Integer, Map<String, String>> partChecksums =
                multipartPartChecksumRepository.findByUploadId(session.uploadId());
        List<MultipartUploadUploadedPart> uploadedPartsWithChecksums = uploadedParts.stream()
                .map(part -> part.withChecksums(partChecksums.getOrDefault(part.partNumber(), Map.of())))
                .toList();
        return new MultipartUploadPartsResponse(
                session.uploadId(),
                normalizedKey,
                session.expectedSizeBytes(),
                session.partSizeBytes(),
                session.partCount(),
                uploadedPartsWithChecksums
        );
    }

    public String multipartUploadPartChecksumHeader(
            String bucketName,
            String key,
            String uploadId,
            AuthenticatedUser user
    ) {
        bucketService.assertCanWrite(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(key);
        PresignedUploadSession session = requireValidMultipartSession(uploadId, user, normalizedBucketName, normalizedKey);
        return checksumHeaderName(session.checksumAlgorithm());
    }

    public String multipartUploadChecksumType(
            String bucketName,
            String uploadId,
            String key,
            AuthenticatedUser user
    ) {
        bucketService.assertCanWrite(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(key);
        PresignedUploadSession session = requireValidMultipartSession(uploadId, user, normalizedBucketName, normalizedKey);
        return normalizeChecksumNegotiation(session.checksumType());
    }

    public MultipartUploadUploadedPart uploadMultipartPart(
            String bucketName,
            String key,
            String uploadId,
            int partNumber,
            InputStream content,
            long sizeBytes,
            AuthenticatedUser user
    ) {
        bucketService.assertCanWrite(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(key);
        PresignedUploadSession session = requireValidMultipartSession(uploadId, user, normalizedBucketName, normalizedKey);
        assertValidPartNumber(partNumber, session);
        if (sizeBytes <= 0) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Content-Length is required for multipart part upload.");
        }
        return ObjectStorageFailures.run(
                "multipart part upload",
                () -> storageAdapter.uploadMultipartUploadPart(
                        normalizedBucketName,
                        normalizedKey,
                        session.storageUploadId(),
                        partNumber,
                        content,
                        sizeBytes
                )
        );
    }

    public void recordMultipartUploadPartChecksums(
            String bucketName,
            String key,
            String uploadId,
            int partNumber,
            Map<String, String> checksums,
            AuthenticatedUser user
    ) {
        Map<String, String> normalizedChecksums = ObjectServiceSupport.normalizeChecksums(checksums);
        if (normalizedChecksums.isEmpty()) {
            return;
        }
        bucketService.assertCanWrite(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(key);
        PresignedUploadSession session = requireValidMultipartSession(uploadId, user, normalizedBucketName, normalizedKey);
        assertValidPartNumber(partNumber, session);
        validateChecksumMetadata(normalizedChecksums);
        validateChecksumAlgorithmMatchesInitiate(
                normalizeChecksumNegotiation(session.checksumAlgorithm()),
                normalizedChecksums.keySet().iterator().next()
        );
        multipartPartChecksumRepository.save(session.uploadId(), partNumber, normalizedChecksums);
    }

    public MultipartUploadListResponse listActiveMultipartUploads(
            String bucketName,
            String prefix,
            String keyMarker,
            String uploadIdMarker,
            int maxUploads,
            AuthenticatedUser user
    ) {
        bucketService.assertCanWrite(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        int normalizedMaxUploads = Math.max(1, Math.min(maxUploads, 1000));
        List<PresignedUploadSession> sessions = uploadSessionRepository.findActiveMultipartUploads(
                normalizedBucketName,
                prefix == null ? "" : prefix,
                keyMarker == null ? "" : keyMarker,
                uploadIdMarker == null ? "" : uploadIdMarker,
                normalizedMaxUploads + 1
        );
        boolean truncated = sessions.size() > normalizedMaxUploads;
        List<PresignedUploadSession> page = truncated ? sessions.subList(0, normalizedMaxUploads) : sessions;
        String nextKeyMarker = truncated ? page.get(page.size() - 1).objectKey() : "";
        String nextUploadIdMarker = truncated ? page.get(page.size() - 1).uploadId() : "";
        return new MultipartUploadListResponse(
                normalizedBucketName,
                prefix == null ? "" : prefix,
                keyMarker == null ? "" : keyMarker,
                uploadIdMarker == null ? "" : uploadIdMarker,
                normalizedMaxUploads,
                truncated,
                nextKeyMarker,
                nextUploadIdMarker,
                page.stream()
                        .map(session -> new MultipartUploadListItem(
                                session.objectKey(),
                                session.uploadId(),
                                session.createdAt()
                        ))
                        .toList()
        );
    }

    public StoredObjectRecord completeMultipartUpload(
            String bucketName,
            MultipartUploadCompleteRequest request,
            AuthenticatedUser user,
            Map<String, String> checksums,
            Long expectedObjectSize,
            String requestedChecksumType
    ) {
        bucketService.assertCanWrite(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(request.key());
        PresignedUploadSession session = requireValidMultipartSession(request.uploadId(), user, normalizedBucketName, normalizedKey);
        List<CompletedMultipartUploadPart> completedParts =
                withStoredMultipartPartChecksums(session.uploadId(), normalizeCompletedParts(request.parts()));
        Map<String, String> requestedChecksums = ObjectServiceSupport.normalizeChecksums(checksums);
        validateChecksumMetadata(requestedChecksums);
        validateRequestedMultipartChecksumType(requestedChecksumType, requestedChecksums, completedParts);
        validateMultipartChecksumNegotiation(session, requestedChecksums, completedParts);
        Map<String, String> metadataChecksums = requestedChecksums.isEmpty()
                ? compositeMultipartChecksums(completedParts)
                : requestedChecksums;
        validateCompletedPartsMatchUploaded(
                normalizedBucketName,
                normalizedKey,
                session.storageUploadId(),
                completedParts
        );

        if (session.expectedSizeBytes() > 0) {
            try {
                bucketService.assertObjectChangeAllowed(normalizedBucketName, session.expectedSizeBytes(), 1L);
            } catch (ApiException exception) {
                cleanupMultipartUploadAfterFailure(normalizedBucketName, normalizedKey, session.storageUploadId(), exception);
                uploadSessionRepository.updateStatus(session.uploadId(), "FAILED", OffsetDateTime.now());
                throw exception;
            }
        }

        ObjectVersionRecord snapshot = null;
        try {
            if (session.previousExists()) {
                StoredObjectRecord current = ObjectStorageFailures.run(
                                "multipart previous object stat",
                                () -> storageAdapter.statObject(normalizedBucketName, normalizedKey)
                        )
                        .map(actual -> ObjectServiceSupport.indexedMetadataOrActual(
                                objectMetadataRepository, normalizedBucketName, normalizedKey, actual
                        ))
                        .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Previous object not found."));
                snapshot = ObjectServiceSupport.snapshotActiveObject(
                        storageAdapter, objectVersionRepository, normalizedBucketName, normalizedKey, current
                );
            }
            StoredObjectRecord uploadedObject = ObjectStorageFailures.run(
                    "multipart upload complete",
                    () -> storageAdapter.completeMultipartUpload(
                            normalizedBucketName,
                            normalizedKey,
                            session.storageUploadId(),
                            completedParts
                    )
            );
            Map<String, String> tags = ObjectServiceSupport.parseTags(session.tags());
            if (!tags.isEmpty()) {
                uploadedObject = ObjectStorageFailures.run(
                        "multipart completed object tag update",
                        () -> storageAdapter.setObjectTags(normalizedBucketName, normalizedKey, tags)
                );
            }
            try {
                validateMultipartObjectSize(uploadedObject, expectedObjectSize);
                validateStoredObjectChecksums(normalizedBucketName, normalizedKey, requestedChecksums);
                bucketService.assertObjectChangeAllowed(normalizedBucketName, uploadedObject.sizeBytes(), 1L);
            } catch (RuntimeException exception) {
                rollbackCompletedMultipartObject(normalizedBucketName, normalizedKey, snapshot);
                uploadSessionRepository.updateStatus(session.uploadId(), "FAILED", OffsetDateTime.now());
                throw exception;
            }
            uploadedObject = uploadedObject.withChecksums(metadataChecksums);
            bucketService.applyObjectChange(normalizedBucketName, uploadedObject.sizeBytes(), 1L);
            objectMetadataRepository.save(normalizedBucketName, uploadedObject);
            uploadSessionRepository.updateStatus(session.uploadId(), "COMPLETED", OffsetDateTime.now());
            deleteMultipartPartChecksums(session.uploadId());
            return uploadedObject;
        } catch (RuntimeException exception) {
            ObjectServiceSupport.rollbackSnapshot(storageAdapter, objectVersionRepository, normalizedBucketName, snapshot);
            throw exception;
        }
    }

    public void abortMultipartUpload(
            String bucketName,
            MultipartUploadAbortRequest request,
            AuthenticatedUser user
    ) {
        bucketService.assertCanWrite(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(request.key());
        PresignedUploadSession session = requireValidMultipartSession(request.uploadId(), user, normalizedBucketName, normalizedKey);
        ObjectStorageFailures.run(
                "multipart upload abort",
                () -> storageAdapter.abortMultipartUpload(normalizedBucketName, normalizedKey, session.storageUploadId())
        );
        uploadSessionRepository.updateStatus(session.uploadId(), "ABORTED", OffsetDateTime.now());
        deleteMultipartPartChecksums(session.uploadId());
    }

    private PresignedUploadSession requireValidMultipartSession(
            String uploadId,
            AuthenticatedUser user,
            String bucketName,
            String objectKey
    ) {
        PresignedUploadSession session = uploadSessionRepository.findByUploadId(uploadId)
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Upload session not found."));
        ObjectServiceSupport.validateUploadSession(uploadSessionRepository, session, user, bucketName, objectKey);
        ObjectServiceSupport.validateUploadMode(session, ObjectServiceSupport.UPLOAD_MODE_MULTIPART);
        return session;
    }

    private void assertValidPartNumber(int partNumber, PresignedUploadSession session) {
        if (partNumber < 1 || partNumber > MAX_MULTIPART_PART_COUNT) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "partNumber is outside the upload part plan.");
        }
        if (session.partCount() > 0 && partNumber > session.partCount()) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "partNumber is outside the upload part plan.");
        }
    }

    private void rollbackCompletedMultipartObject(String bucketName, String objectKey, ObjectVersionRecord snapshot) {
        try {
            if (snapshot == null) {
                ObjectStorageFailures.run(
                        "multipart completion rollback delete",
                        () -> storageAdapter.deleteObject(bucketName, objectKey)
                );
                return;
            }
            ObjectServiceSupport.restoreVersionContent(storageAdapter, bucketName, objectKey, snapshot);
        } catch (RuntimeException ignored) {
        }
    }

    private void cleanupMultipartUploadAfterFailure(
            String bucketName,
            String objectKey,
            String storageUploadId,
            RuntimeException originalException
    ) {
        try {
            ObjectStorageFailures.run(
                    "multipart upload failure cleanup",
                    () -> storageAdapter.abortMultipartUpload(bucketName, objectKey, storageUploadId)
            );
        } catch (RuntimeException cleanupException) {
            originalException.addSuppressed(cleanupException);
        }
    }

    private void validateChecksumMetadata(Map<String, String> checksums) {
        if (checksums.isEmpty()) {
            return;
        }
        if (checksums.size() > 1) {
            throw new ApiException(ApiErrorCode.INVALID_DIGEST, "Only one x-amz-checksum-* header is supported.");
        }
        Map.Entry<String, String> checksum = checksums.entrySet().iterator().next();
        ObjectServiceSupport.decodeChecksum(
                checksum.getKey(),
                checksum.getValue(),
                ObjectServiceSupport.expectedChecksumLength(checksum.getKey())
        );
    }

    private void validateStoredObjectChecksums(String bucketName, String objectKey, Map<String, String> checksums) {
        if (checksums.isEmpty()) {
            return;
        }
        Map.Entry<String, String> checksum = checksums.entrySet().iterator().next();
        byte[] expected = ObjectServiceSupport.decodeChecksum(
                checksum.getKey(),
                checksum.getValue(),
                ObjectServiceSupport.expectedChecksumLength(checksum.getKey())
        );
        byte[] actual;
        try (InputStream content = ObjectStorageFailures.run(
                "completed multipart checksum object open",
                () -> storageAdapter.openObject(bucketName, objectKey)
        ).content()) {
            actual = objectChecksum(checksum.getKey(), content);
        } catch (IOException exception) {
            throw new ApiException(ApiErrorCode.STORAGE_ERROR, "Completed multipart checksum validation failed: " + exception.getMessage());
        }
        if (!MessageDigest.isEqual(expected, actual)) {
            throw new ApiException(ApiErrorCode.BAD_DIGEST, checksum.getKey() + " does not match completed multipart object body.");
        }
    }

    private String normalizeChecksumNegotiation(String value) {
        return value == null ? "" : value.trim().toUpperCase(Locale.ROOT);
    }

    private void validateMultipartChecksumNegotiationRequest(String checksumAlgorithm, String checksumType) {
        if (!checksumAlgorithm.isBlank()
                && !"SHA256".equals(checksumAlgorithm)
                && !"SHA1".equals(checksumAlgorithm)
                && !"CRC32".equals(checksumAlgorithm)
                && !"CRC32C".equals(checksumAlgorithm)
                && !"CRC64NVME".equals(checksumAlgorithm)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "checksumAlgorithm is not supported.");
        }
        if (!checksumType.isBlank()
                && !"COMPOSITE".equals(checksumType)
                && !"FULL_OBJECT".equals(checksumType)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "checksumType must be COMPOSITE or FULL_OBJECT.");
        }
        if ("COMPOSITE".equals(checksumType) && "CRC64NVME".equals(checksumAlgorithm)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "checksumType COMPOSITE is not supported for CRC64NVME.");
        }
        if ("FULL_OBJECT".equals(checksumType)
                && ("SHA1".equals(checksumAlgorithm) || "SHA256".equals(checksumAlgorithm))) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "checksumType FULL_OBJECT requires a CRC checksum algorithm.");
        }
    }

    private void validateRequestedMultipartChecksumType(
            String requestedChecksumType,
            Map<String, String> requestedChecksums,
            List<CompletedMultipartUploadPart> completedParts
    ) {
        String checksumType = normalizeChecksumNegotiation(requestedChecksumType);
        if (checksumType.isBlank()) {
            return;
        }
        if ("FULL_OBJECT".equals(checksumType)) {
            if (requestedChecksums.isEmpty()) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "x-amz-checksum-type FULL_OBJECT requires a final object checksum header.");
            }
            return;
        }
        if ("COMPOSITE".equals(checksumType)) {
            if (!requestedChecksums.isEmpty()) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "x-amz-checksum-type COMPOSITE requires per-part checksums, not a final object checksum header.");
            }
            if (!usesSupportedCompositeChecksum(completedParts)) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "x-amz-checksum-type COMPOSITE requires every part to use ChecksumSHA256, ChecksumSHA1, ChecksumCRC32, or ChecksumCRC32C.");
            }
            return;
        }
        throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "x-amz-checksum-type must be COMPOSITE or FULL_OBJECT.");
    }

    private boolean usesSupportedCompositeChecksum(List<CompletedMultipartUploadPart> completedParts) {
        String headerName = null;
        for (CompletedMultipartUploadPart part : completedParts) {
            if (part.checksums().size() != 1) {
                return false;
            }
            String partHeaderName = part.checksums().keySet().iterator().next();
            if (compositeChecksumAccumulator(partHeaderName) == null) {
                return false;
            }
            if (headerName == null) {
                headerName = partHeaderName;
            } else if (!headerName.equals(partHeaderName)) {
                return false;
            }
        }
        return headerName != null;
    }

    private void validateMultipartChecksumNegotiation(
            PresignedUploadSession session,
            Map<String, String> requestedChecksums,
            List<CompletedMultipartUploadPart> completedParts
    ) {
        String checksumAlgorithm = normalizeChecksumNegotiation(session.checksumAlgorithm());
        String checksumType = normalizeChecksumNegotiation(session.checksumType());
        if (checksumAlgorithm.isBlank() && checksumType.isBlank()) {
            return;
        }
        if ("FULL_OBJECT".equals(checksumType)) {
            if (requestedChecksums.isEmpty()) {
                throw new ApiException(ApiErrorCode.BAD_DIGEST, "Complete multipart upload must include the initiated full-object checksum.");
            }
            validateChecksumAlgorithmMatchesInitiate(checksumAlgorithm, requestedChecksums.keySet().iterator().next());
            return;
        }
        if ("COMPOSITE".equals(checksumType)) {
            if (!requestedChecksums.isEmpty()) {
                throw new ApiException(ApiErrorCode.BAD_DIGEST, "Complete multipart upload checksum type does not match initiated checksum type.");
            }
            validateCompositeChecksumMatchesInitiate(checksumAlgorithm, completedParts, true);
            return;
        }
        if (!requestedChecksums.isEmpty()) {
            validateChecksumAlgorithmMatchesInitiate(checksumAlgorithm, requestedChecksums.keySet().iterator().next());
        }
        validateCompositeChecksumMatchesInitiate(checksumAlgorithm, completedParts, false);
    }

    private void validateCompositeChecksumMatchesInitiate(
            String checksumAlgorithm,
            List<CompletedMultipartUploadPart> completedParts,
            boolean required
    ) {
        String headerName = null;
        boolean hasChecksum = false;
        boolean requireEveryPart = required || completedParts.stream().anyMatch(part -> !part.checksums().isEmpty());
        for (CompletedMultipartUploadPart part : completedParts) {
            if (part.checksums().isEmpty()) {
                if (requireEveryPart) {
                    throw new ApiException(ApiErrorCode.BAD_DIGEST, "Complete multipart upload must include per-part checksums.");
                }
                continue;
            }
            hasChecksum = true;
            if (part.checksums().size() != 1) {
                throw new ApiException(ApiErrorCode.BAD_DIGEST, "Complete multipart upload part checksum count does not match initiated checksum.");
            }
            String partHeaderName = part.checksums().keySet().iterator().next();
            if (compositeChecksumAccumulator(partHeaderName) == null) {
                throw new ApiException(ApiErrorCode.BAD_DIGEST, "Complete multipart upload checksum algorithm does not support composite checksums.");
            }
            validateChecksumAlgorithmMatchesInitiate(checksumAlgorithm, partHeaderName);
            if (headerName == null) {
                headerName = partHeaderName;
            } else if (!headerName.equals(partHeaderName)) {
                throw new ApiException(ApiErrorCode.BAD_DIGEST, "Complete multipart upload part checksum algorithm must be consistent.");
            }
        }
        if (required && !hasChecksum) {
            throw new ApiException(ApiErrorCode.BAD_DIGEST, "Complete multipart upload must include per-part checksums.");
        }
    }

    private void validateChecksumAlgorithmMatchesInitiate(String checksumAlgorithm, String headerName) {
        if (checksumAlgorithm.isBlank()) {
            return;
        }
        if (!checksumAlgorithm.equals(ObjectServiceSupport.checksumAlgorithm(headerName))) {
            throw new ApiException(ApiErrorCode.BAD_DIGEST, "Complete multipart upload checksum algorithm does not match initiated checksum algorithm.");
        }
    }

    private String checksumHeaderName(String checksumAlgorithm) {
        return switch (normalizeChecksumNegotiation(checksumAlgorithm)) {
            case "SHA256" -> ObjectServiceSupport.AWS_CHECKSUM_SHA256_HEADER;
            case "SHA1" -> ObjectServiceSupport.AWS_CHECKSUM_SHA1_HEADER;
            case "CRC32" -> ObjectServiceSupport.AWS_CHECKSUM_CRC32_HEADER;
            case "CRC32C" -> ObjectServiceSupport.AWS_CHECKSUM_CRC32C_HEADER;
            case "CRC64NVME" -> ObjectServiceSupport.AWS_CHECKSUM_CRC64NVME_HEADER;
            default -> "";
        };
    }

    private void validateMultipartObjectSize(StoredObjectRecord uploadedObject, Long expectedObjectSize) {
        if (expectedObjectSize == null) {
            return;
        }
        if (expectedObjectSize <= 0) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "x-amz-mp-object-size must be positive.");
        }
        if (uploadedObject.sizeBytes() != expectedObjectSize) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "x-amz-mp-object-size does not match completed object size.");
        }
    }

    private Map<String, String> compositeMultipartChecksums(List<CompletedMultipartUploadPart> completedParts) {
        String headerName = null;
        CompositeChecksumAccumulator accumulator = null;
        for (CompletedMultipartUploadPart part : completedParts) {
            if (part.checksums().size() != 1) {
                return Map.of();
            }
            Map.Entry<String, String> checksum = part.checksums().entrySet().iterator().next();
            if (headerName == null) {
                headerName = checksum.getKey();
                accumulator = compositeChecksumAccumulator(headerName);
                if (accumulator == null) {
                    return Map.of();
                }
            } else if (!headerName.equals(checksum.getKey())) {
                return Map.of();
            }
            accumulator.update(ObjectServiceSupport.decodeChecksum(
                    headerName,
                    checksum.getValue(),
                    ObjectServiceSupport.expectedChecksumLength(headerName)
            ));
        }
        if (headerName == null || accumulator == null) {
            return Map.of();
        }
        return Map.of(headerName, Base64.getEncoder().encodeToString(accumulator.digest()));
    }

    private CompositeChecksumAccumulator compositeChecksumAccumulator(String headerName) {
        return switch (headerName) {
            case ObjectServiceSupport.AWS_CHECKSUM_SHA256_HEADER -> digestAccumulator("SHA-256");
            case ObjectServiceSupport.AWS_CHECKSUM_SHA1_HEADER -> digestAccumulator("SHA-1");
            case ObjectServiceSupport.AWS_CHECKSUM_CRC32_HEADER -> crcAccumulator(new CRC32());
            case ObjectServiceSupport.AWS_CHECKSUM_CRC32C_HEADER -> crcAccumulator(new CRC32C());
            default -> null;
        };
    }

    private CompositeChecksumAccumulator digestAccumulator(String algorithm) {
        MessageDigest digest = ObjectServiceSupport.messageDigest(algorithm);
        return new CompositeChecksumAccumulator() {
            @Override
            public void update(byte[] value) {
                digest.update(value);
            }

            @Override
            public byte[] digest() {
                return digest.digest();
            }
        };
    }

    private CompositeChecksumAccumulator crcAccumulator(Checksum checksum) {
        return new CompositeChecksumAccumulator() {
            @Override
            public void update(byte[] value) {
                checksum.update(value, 0, value.length);
            }

            @Override
            public byte[] digest() {
                return intDigest(checksum.getValue());
            }
        };
    }

    private byte[] objectChecksum(String headerName, InputStream content) throws IOException {
        return switch (headerName) {
            case ObjectServiceSupport.AWS_CHECKSUM_SHA256_HEADER -> digestObject("SHA-256", content);
            case ObjectServiceSupport.AWS_CHECKSUM_SHA1_HEADER -> digestObject("SHA-1", content);
            case ObjectServiceSupport.AWS_CHECKSUM_CRC32_HEADER -> crcObject(new CRC32(), 4, content);
            case ObjectServiceSupport.AWS_CHECKSUM_CRC32C_HEADER -> crcObject(new CRC32C(), 4, content);
            case ObjectServiceSupport.AWS_CHECKSUM_CRC64NVME_HEADER -> crcObject(
                    new Crc64NvmeChecksum(),
                    Crc64NvmeChecksum.DIGEST_LENGTH_BYTES,
                    content
            );
            default -> throw new ApiException(ApiErrorCode.INVALID_DIGEST, headerName + " is not supported.");
        };
    }

    private byte[] digestObject(String algorithm, InputStream content) throws IOException {
        MessageDigest digest = ObjectServiceSupport.messageDigest(algorithm);
        byte[] buffer = new byte[8192];
        int count;
        while ((count = content.read(buffer)) >= 0) {
            digest.update(buffer, 0, count);
        }
        return digest.digest();
    }

    private byte[] crcObject(Checksum checksum, int digestLength, InputStream content) throws IOException {
        byte[] buffer = new byte[8192];
        int count;
        while ((count = content.read(buffer)) >= 0) {
            checksum.update(buffer, 0, count);
        }
        return digestLength == Crc64NvmeChecksum.DIGEST_LENGTH_BYTES
                ? longDigest(checksum.getValue())
                : intDigest(checksum.getValue());
    }

    private byte[] intDigest(long value) {
        long normalized = value & 0xffffffffL;
        return new byte[]{
                (byte) (normalized >>> 24),
                (byte) (normalized >>> 16),
                (byte) (normalized >>> 8),
                (byte) normalized
        };
    }

    private byte[] longDigest(long value) {
        return new byte[]{
                (byte) (value >>> 56),
                (byte) (value >>> 48),
                (byte) (value >>> 40),
                (byte) (value >>> 32),
                (byte) (value >>> 24),
                (byte) (value >>> 16),
                (byte) (value >>> 8),
                (byte) value
        };
    }

    private long normalizeMultipartSize(Long sizeBytes) {
        if (sizeBytes == null || sizeBytes <= 0) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "sizeBytes must be positive.");
        }
        return sizeBytes;
    }

    private long normalizeMultipartPartSize(Long requestedPartSizeBytes, long sizeBytes) {
        long partSizeBytes = requestedPartSizeBytes == null
                ? Math.min(DEFAULT_MULTIPART_PART_SIZE_BYTES, sizeBytes)
                : requestedPartSizeBytes;
        if (partSizeBytes <= 0) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "partSizeBytes must be positive.");
        }
        if (sizeBytes > MIN_MULTIPART_PART_SIZE_BYTES && partSizeBytes < MIN_MULTIPART_PART_SIZE_BYTES) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "partSizeBytes must be at least 5 MiB for multipart uploads.");
        }
        return partSizeBytes;
    }

    private int multipartPartCount(long sizeBytes, long partSizeBytes) {
        long count = (sizeBytes + partSizeBytes - 1) / partSizeBytes;
        if (count > MAX_MULTIPART_PART_COUNT) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "multipart upload can contain at most 10000 parts.");
        }
        return (int) count;
    }

    private List<Integer> partNumbers(int partCount) {
        List<Integer> numbers = new ArrayList<>();
        for (int partNumber = 1; partNumber <= partCount; partNumber++) {
            numbers.add(partNumber);
        }
        return numbers;
    }

    private List<MultipartUploadPartUrl> withByteRanges(
            List<MultipartUploadPartUrl> parts,
            long sizeBytes,
            long partSizeBytes
    ) {
        return parts.stream()
                .sorted(Comparator.comparingInt(MultipartUploadPartUrl::partNumber))
                .map(part -> {
                    long startByte = (long) (part.partNumber() - 1) * partSizeBytes;
                    long endByte = Math.min(sizeBytes - 1, startByte + partSizeBytes - 1);
                    return new MultipartUploadPartUrl(
                            part.partNumber(),
                            part.url(),
                            part.method(),
                            part.expiresInSeconds(),
                            startByte,
                            endByte
                    );
                })
                .toList();
    }

    private List<CompletedMultipartUploadPart> normalizeCompletedParts(List<CompletedMultipartUploadPart> parts) {
        if (parts == null || parts.isEmpty()) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "parts are required.");
        }
        if (parts.size() > MAX_MULTIPART_PART_COUNT) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "multipart upload can contain at most 10000 parts.");
        }
        Map<Integer, CompletedMultipartUploadPart> uniqueParts = new TreeMap<>();
        for (CompletedMultipartUploadPart part : parts) {
            if (part == null) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "multipart part is required.");
            }
            if (part.partNumber() < 1 || part.partNumber() > MAX_MULTIPART_PART_COUNT) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "partNumber must be between 1 and 10000.");
            }
            if (part.etag() == null || part.etag().isBlank()) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "multipart part ETag is required.");
            }
            validateChecksumMetadata(part.checksums());
            if (uniqueParts.put(part.partNumber(), part) != null) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "duplicate partNumber is not allowed.");
            }
        }
        return List.copyOf(uniqueParts.values());
    }

    private void validateCompletedPartsMatchUploaded(
            String bucketName,
            String objectKey,
            String storageUploadId,
            List<CompletedMultipartUploadPart> completedParts
    ) {
        List<MultipartUploadUploadedPart> uploadedParts = ObjectStorageFailures.run(
                "multipart completed parts verification list",
                () -> storageAdapter.listMultipartUploadParts(bucketName, objectKey, storageUploadId)
        );
        Map<Integer, MultipartUploadUploadedPart> uploadedByPartNumber = new TreeMap<>();
        for (MultipartUploadUploadedPart uploadedPart : uploadedParts) {
            uploadedByPartNumber.put(uploadedPart.partNumber(), uploadedPart);
        }
        for (CompletedMultipartUploadPart completedPart : completedParts) {
            MultipartUploadUploadedPart uploadedPart = uploadedByPartNumber.get(completedPart.partNumber());
            if (uploadedPart == null) {
                throw new ApiException(
                        ApiErrorCode.VALIDATION_ERROR,
                        "Multipart upload part " + completedPart.partNumber() + " has not been uploaded."
                );
            }
            if (!normalizeEtag(uploadedPart.etag()).equals(normalizeEtag(completedPart.etag()))) {
                throw new ApiException(
                        ApiErrorCode.VALIDATION_ERROR,
                        "Multipart upload part " + completedPart.partNumber() + " ETag does not match uploaded part."
                );
            }
            if (completedPart.partNumber() != completedParts.get(completedParts.size() - 1).partNumber()
                    && uploadedPart.sizeBytes() < MIN_MULTIPART_PART_SIZE_BYTES) {
                throw new ApiException(
                        ApiErrorCode.VALIDATION_ERROR,
                        "Multipart upload part " + completedPart.partNumber()
                                + " is smaller than the minimum allowed object size."
                );
            }
        }
    }

    private List<CompletedMultipartUploadPart> withStoredMultipartPartChecksums(
            String uploadId,
            List<CompletedMultipartUploadPart> completedParts
    ) {
        Map<Integer, Map<String, String>> storedChecksums = multipartPartChecksumRepository.findByUploadId(uploadId);
        if (storedChecksums.isEmpty()) {
            return completedParts;
        }
        return completedParts.stream()
                .map(part -> {
                    if (!part.checksums().isEmpty()) {
                        return part;
                    }
                    Map<String, String> partChecksums = storedChecksums.getOrDefault(part.partNumber(), Map.of());
                    return partChecksums.isEmpty()
                            ? part
                            : new CompletedMultipartUploadPart(part.partNumber(), part.etag(), partChecksums);
                })
                .toList();
    }

    private void deleteMultipartPartChecksums(String uploadId) {
        try {
            multipartPartChecksumRepository.deleteByUploadId(uploadId);
        } catch (RuntimeException ignored) {
        }
    }

    private String normalizeEtag(String etag) {
        if (etag == null) {
            return "";
        }
        String normalized = etag.trim();
        if (normalized.length() >= 2 && normalized.startsWith("\"") && normalized.endsWith("\"")) {
            return normalized.substring(1, normalized.length() - 1);
        }
        return normalized;
    }

    private interface CompositeChecksumAccumulator {
        void update(byte[] value);

        byte[] digest();
    }
}
