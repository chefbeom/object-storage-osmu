package com.example.osmu.object;

import com.example.osmu.auth.AuthenticatedUser;
import com.example.osmu.bucket.BucketService;
import com.example.osmu.common.error.ApiErrorCode;
import com.example.osmu.common.error.ApiException;
import com.example.osmu.object.repository.ObjectMetadataRepository;
import com.example.osmu.object.repository.ObjectVersionRepository;
import com.example.osmu.object.repository.PresignedUploadSessionRepository;
import com.example.osmu.storage.ObjectStorageAdapter;
import com.example.osmu.storage.ObjectStorageFailures;
import java.io.IOException;
import java.io.InputStream;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * Handles presigned PUT/GET URL issuance and staged upload completion for ObjectService.
 */
@Component
public class ObjectPresignedUrlService {

    private final BucketService bucketService;
    private final ObjectStorageAdapter storageAdapter;
    private final ObjectMetadataRepository objectMetadataRepository;
    private final ObjectVersionRepository objectVersionRepository;
    private final PresignedUploadSessionRepository uploadSessionRepository;

    public ObjectPresignedUrlService(
            BucketService bucketService,
            ObjectStorageAdapter storageAdapter,
            ObjectMetadataRepository objectMetadataRepository,
            ObjectVersionRepository objectVersionRepository,
            PresignedUploadSessionRepository uploadSessionRepository
    ) {
        this.bucketService = bucketService;
        this.storageAdapter = storageAdapter;
        this.objectMetadataRepository = objectMetadataRepository;
        this.objectVersionRepository = objectVersionRepository;
        this.uploadSessionRepository = uploadSessionRepository;
    }

    public PresignedObjectUrl createPresignedUploadUrl(
            String bucketName,
            PresignedObjectUrlRequest request,
            AuthenticatedUser user
    ) {
        bucketService.assertCanWrite(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(request.key());
        StoredObjectRecord previous = ObjectStorageFailures.run(
                "multipart upload previous stat",
                () -> storageAdapter.statObject(normalizedBucketName, normalizedKey)
        ).orElse(null);
        String tags = ObjectServiceSupport.normalizeTags(request.tags());

        int expiresInSeconds = ObjectServiceSupport.expiresInSeconds(request.expiresInSeconds());
        OffsetDateTime now = OffsetDateTime.now();
        String uploadId = UUID.randomUUID().toString();
        String storageKey = uploadStagingKey(uploadId, normalizedKey);
        uploadSessionRepository.save(new PresignedUploadSession(
                uploadId,
                user.id(),
                normalizedBucketName,
                normalizedKey,
                tags,
                ObjectServiceSupport.UPLOAD_MODE_PRESIGNED_PUT,
                storageKey,
                0L,
                0L,
                0,
                "ACTIVE",
                previous == null ? 0L : previous.sizeBytes(),
                previous != null,
                now.plusSeconds(expiresInSeconds),
                now,
                null
        ));

        try {
            PresignedObjectUrl url = ObjectStorageFailures.run(
                    "presigned upload URL create",
                    () -> storageAdapter.createPresignedPutUrl(
                            normalizedBucketName,
                            storageKey,
                            request.contentType(),
                            expiresInSeconds
                    )
            );
            return new PresignedObjectUrl(url.url(), url.method(), url.expiresInSeconds(), uploadId);
        } catch (RuntimeException exception) {
            uploadSessionRepository.updateStatus(uploadId, "FAILED", OffsetDateTime.now());
            throw exception;
        }
    }

    public PresignedObjectUrl createPresignedDownloadUrl(
            String bucketName,
            PresignedObjectUrlRequest request,
            AuthenticatedUser user
    ) {
        bucketService.assertCanRead(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(request.key());
        ObjectServiceSupport.assertObjectNotDeleted(objectMetadataRepository, normalizedBucketName, normalizedKey);
        return ObjectStorageFailures.run(
                "presigned download URL create",
                () -> storageAdapter.createPresignedGetUrl(
                        normalizedBucketName,
                        normalizedKey,
                        ObjectServiceSupport.expiresInSeconds(request.expiresInSeconds())
                )
        );
    }

    public StoredObjectRecord completePresignedUpload(
            String bucketName,
            PresignedUploadCompleteRequest request,
            AuthenticatedUser user
    ) {
        bucketService.assertCanWrite(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(request.key());
        PresignedUploadSession session = uploadSessionRepository.findByUploadId(request.uploadId())
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Upload session not found."));
        ObjectServiceSupport.validateUploadSession(uploadSessionRepository, session, user, normalizedBucketName, normalizedKey);
        ObjectServiceSupport.validateUploadMode(session, ObjectServiceSupport.UPLOAD_MODE_PRESIGNED_PUT);

        String storageKey = requireUploadStorageKey(session);
        StoredObjectRecord stagedObject = ObjectStorageFailures.run(
                        "presigned uploaded object stat",
                        () -> storageAdapter.statObject(normalizedBucketName, storageKey)
                )
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Uploaded object not found."));

        try {
            bucketService.assertObjectChangeAllowed(normalizedBucketName, stagedObject.sizeBytes(), 1L);
        } catch (ApiException exception) {
            deleteUploadStagingStorage(normalizedBucketName, storageKey);
            uploadSessionRepository.updateStatus(session.uploadId(), "FAILED", OffsetDateTime.now());
            throw exception;
        }

        Map<String, String> tags = ObjectServiceSupport.parseTags(session.tags());
        ObjectVersionRecord snapshot = null;
        try {
            if (session.previousExists()) {
                StoredObjectRecord current = ObjectStorageFailures.run(
                                "presigned previous object stat",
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
            StoredObjectRecord uploadedObject = putStagedUploadAsActive(
                    normalizedBucketName,
                    normalizedKey,
                    storageKey,
                    stagedObject,
                    tags
            );
            bucketService.applyObjectChange(normalizedBucketName, uploadedObject.sizeBytes(), 1L);
            objectMetadataRepository.save(normalizedBucketName, uploadedObject);
            uploadSessionRepository.updateStatus(session.uploadId(), "COMPLETED", OffsetDateTime.now());
            return uploadedObject;
        } catch (RuntimeException exception) {
            ObjectServiceSupport.rollbackSnapshot(storageAdapter, objectVersionRepository, normalizedBucketName, snapshot);
            throw exception;
        }
    }

    private StoredObjectRecord putStagedUploadAsActive(
            String bucketName,
            String objectKey,
            String storageKey,
            StoredObjectRecord stagedObject,
            Map<String, String> tags
    ) {
        Map<String, String> appliedTags = tags.isEmpty() ? stagedObject.tags() : tags;
        StoredObjectStream stagedStream = ObjectStorageFailures.run(
                "presigned staging object open",
                () -> storageAdapter.openObject(bucketName, storageKey)
        );
        try (InputStream content = stagedStream.content()) {
            StoredObjectRecord storedObject = ObjectStorageFailures.run(
                    "presigned staging copy",
                    () -> storageAdapter.putObject(
                            bucketName,
                            objectKey,
                            content,
                            stagedObject.sizeBytes(),
                            stagedObject.contentType(),
                            appliedTags
                    )
            );
            deleteUploadStagingStorage(bucketName, storageKey);
            return storedObject.withUserMetadata(stagedObject.userMetadata());
        } catch (IOException exception) {
            throw new ApiException(ApiErrorCode.STORAGE_ERROR, "Presigned upload staging copy failed: " + exception.getMessage());
        }
    }

    private boolean deleteUploadStagingStorage(String bucketName, String storageKey) {
        try {
            ObjectStorageFailures.run(
                    "presigned staging object delete",
                    () -> storageAdapter.deleteObject(bucketName, storageKey)
            );
            return true;
        } catch (ApiException exception) {
            if (exception.code() == ApiErrorCode.NOT_FOUND) {
                return false;
            }
            throw exception;
        }
    }

    private String requireUploadStorageKey(PresignedUploadSession session) {
        String storageKey = session.storageUploadId() == null ? "" : session.storageUploadId().trim();
        if (storageKey.isBlank()) {
            throw new ApiException(ApiErrorCode.CONFLICT, "Upload session storage key is missing.");
        }
        return storageKey;
    }

    private String uploadStagingKey(String uploadId, String objectKey) {
        return ObjectVersionStorageKeys.UPLOAD_STAGING_PREFIX + ObjectServiceSupport.keyHash(objectKey) + "/" + uploadId;
    }
}
