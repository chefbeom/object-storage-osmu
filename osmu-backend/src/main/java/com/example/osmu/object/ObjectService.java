package com.example.osmu.object;

import com.example.osmu.auth.AuthenticatedUser;
import com.example.osmu.bucket.BucketService;
import com.example.osmu.common.error.ApiErrorCode;
import com.example.osmu.common.error.ApiException;
import com.example.osmu.object.repository.InMemoryMultipartUploadPartChecksumRepository;
import com.example.osmu.object.repository.MultipartUploadPartChecksumRepository;
import com.example.osmu.object.repository.ObjectMetadataRepository;
import com.example.osmu.object.repository.ObjectVersionRepository;
import com.example.osmu.object.repository.PresignedUploadSessionRepository;
import com.example.osmu.storage.ObjectStorageAdapter;
import com.example.osmu.storage.ObjectStorageFailures;
import java.io.InputStream;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Facade for object CRUD, versioning, trash/restore, tagging, presigned URLs, and multipart upload workflows.
 */
@Service
public class ObjectService {

    private static final int DEFAULT_LIST_LIMIT = 100;
    private static final int MAX_LIST_LIMIT = 1000;

    private final BucketService bucketService;
    private final ObjectStorageAdapter storageAdapter;
    private final ObjectMetadataRepository objectMetadataRepository;
    private final ObjectVersionRepository objectVersionRepository;
    private final ObjectPresignedUrlService presignedUrlService;
    private final ObjectMultipartUploadService multipartUploadService;

    public ObjectService(
            BucketService bucketService,
            ObjectStorageAdapter storageAdapter,
            ObjectMetadataRepository objectMetadataRepository,
            ObjectVersionRepository objectVersionRepository,
            PresignedUploadSessionRepository uploadSessionRepository
    ) {
        this(
                bucketService,
                storageAdapter,
                objectMetadataRepository,
                objectVersionRepository,
                uploadSessionRepository,
                new InMemoryMultipartUploadPartChecksumRepository()
        );
    }

    public ObjectService(
            BucketService bucketService,
            ObjectStorageAdapter storageAdapter,
            ObjectMetadataRepository objectMetadataRepository,
            ObjectVersionRepository objectVersionRepository,
            PresignedUploadSessionRepository uploadSessionRepository,
            MultipartUploadPartChecksumRepository multipartPartChecksumRepository
    ) {
        this(
                bucketService,
                storageAdapter,
                objectMetadataRepository,
                objectVersionRepository,
                new ObjectPresignedUrlService(
                        bucketService,
                        storageAdapter,
                        objectMetadataRepository,
                        objectVersionRepository,
                        uploadSessionRepository
                ),
                new ObjectMultipartUploadService(
                        bucketService,
                        storageAdapter,
                        objectMetadataRepository,
                        objectVersionRepository,
                        uploadSessionRepository,
                        multipartPartChecksumRepository
                )
        );
    }

    @Autowired
    public ObjectService(
            BucketService bucketService,
            ObjectStorageAdapter storageAdapter,
            ObjectMetadataRepository objectMetadataRepository,
            ObjectVersionRepository objectVersionRepository,
            ObjectPresignedUrlService presignedUrlService,
            ObjectMultipartUploadService multipartUploadService
    ) {
        this.bucketService = bucketService;
        this.storageAdapter = storageAdapter;
        this.objectMetadataRepository = objectMetadataRepository;
        this.objectVersionRepository = objectVersionRepository;
        this.presignedUrlService = presignedUrlService;
        this.multipartUploadService = multipartUploadService;
    }

    public StoredObjectPage list(
            String bucketName,
            String prefix,
            String delimiter,
            String search,
            String tag,
            String cursor,
            Integer limit,
            AuthenticatedUser user
    ) {
        bucketService.assertCanRead(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedPrefix = normalizeListPrefix(prefix);
        String normalizedDelimiter = normalizeDelimiter(delimiter);
        String normalizedSearch = normalizeSearch(search);
        Map<String, String> normalizedTagFilter = ObjectServiceSupport.parseTags(tag);
        return objectMetadataRepository.listObjects(
                normalizedBucketName,
                normalizedPrefix,
                normalizedSearch.isBlank() && normalizedTagFilter.isEmpty() ? normalizedDelimiter : "",
                normalizedSearch,
                normalizedTagFilter,
                normalizeCursor(cursor, normalizedPrefix),
                normalizeLimit(limit)
        );
    }

    public StoredObjectPage listDeleted(
            String bucketName,
            String prefix,
            String search,
            String tag,
            String cursor,
            Integer limit,
            AuthenticatedUser user
    ) {
        bucketService.assertCanRead(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedPrefix = normalizeListPrefix(prefix);
        return objectMetadataRepository.listDeletedObjects(
                normalizedBucketName,
                normalizedPrefix,
                normalizeSearch(search),
                ObjectServiceSupport.parseTags(tag),
                normalizeCursor(cursor, normalizedPrefix),
                normalizeLimit(limit)
        );
    }

    public synchronized StoredObjectRecord upload(
            String bucketName,
            String key,
            String tags,
            InputStream content,
            long sizeBytes,
            String contentType,
            AuthenticatedUser user
    ) {
        return upload(bucketName, key, tags, content, sizeBytes, contentType, user, Map.of());
    }

    public synchronized StoredObjectRecord upload(
            String bucketName,
            String key,
            String tags,
            InputStream content,
            long sizeBytes,
            String contentType,
            AuthenticatedUser user,
            Map<String, String> checksums
    ) {
        return upload(bucketName, key, tags, content, sizeBytes, contentType, user, checksums, Map.of());
    }

    public synchronized StoredObjectRecord upload(
            String bucketName,
            String key,
            String tags,
            InputStream content,
            long sizeBytes,
            String contentType,
            AuthenticatedUser user,
            Map<String, String> checksums,
            Map<String, String> userMetadata
    ) {
        bucketService.assertCanWrite(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(key);

        StoredObjectRecord previous = ObjectStorageFailures.run(
                        "object stat",
                        () -> storageAdapter.statObject(normalizedBucketName, normalizedKey)
                )
                .map(actual -> ObjectServiceSupport.indexedMetadataOrActual(
                        objectMetadataRepository, normalizedBucketName, normalizedKey, actual
                ))
                .orElse(null);
        ObjectVersionRecord snapshot = null;
        boolean activeObjectWritten = false;
        boolean quotaApplied = false;

        bucketService.assertObjectChangeAllowed(normalizedBucketName, sizeBytes, 1L);
        try {
            if (previous != null) {
                snapshot = ObjectServiceSupport.snapshotActiveObject(
                        storageAdapter, objectVersionRepository, normalizedBucketName, normalizedKey, previous
                );
            }
            StoredObjectRecord storedObject = ObjectStorageFailures.run(
                    "object upload",
                    () -> storageAdapter.putObject(
                            normalizedBucketName,
                            normalizedKey,
                            content,
                            sizeBytes,
                            contentType,
                            ObjectServiceSupport.parseTags(tags)
                    )
            );
            activeObjectWritten = true;
            storedObject = storedObject.withChecksums(ObjectServiceSupport.normalizeChecksums(checksums));
            storedObject = storedObject.withUserMetadata(normalizeUserMetadata(userMetadata));
            bucketService.applyObjectChange(normalizedBucketName, sizeBytes, 1L);
            quotaApplied = true;
            objectMetadataRepository.save(normalizedBucketName, storedObject);
            return storedObject;
        } catch (RuntimeException exception) {
            if (quotaApplied) {
                rollbackObjectChange(normalizedBucketName, sizeBytes, 1L);
            }
            if (activeObjectWritten) {
                rollbackActiveObjectWrite(normalizedBucketName, normalizedKey, snapshot);
            } else {
                ObjectServiceSupport.rollbackSnapshot(storageAdapter, objectVersionRepository, normalizedBucketName, snapshot);
            }
            throw exception;
        }
    }

    public StoredObjectData download(String bucketName, String key, AuthenticatedUser user) {
        bucketService.assertCanRead(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(key);
        ObjectServiceSupport.assertObjectNotDeleted(objectMetadataRepository, normalizedBucketName, normalizedKey);
        StoredObjectData object = ObjectStorageFailures.run(
                "object download",
                () -> storageAdapter.getObject(normalizedBucketName, normalizedKey)
        );
        return new StoredObjectData(
                ObjectServiceSupport.indexedMetadataOrActual(
                        objectMetadataRepository, normalizedBucketName, normalizedKey, object.metadata()
                ),
                object.content()
        );
    }

    public StoredObjectStream downloadStream(String bucketName, String key, AuthenticatedUser user) {
        bucketService.assertCanRead(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(key);
        ObjectServiceSupport.assertObjectNotDeleted(objectMetadataRepository, normalizedBucketName, normalizedKey);
        StoredObjectStream object = ObjectStorageFailures.run(
                "object stream open",
                () -> storageAdapter.openObject(normalizedBucketName, normalizedKey)
        );
        return new StoredObjectStream(
                ObjectServiceSupport.indexedMetadataOrActual(
                        objectMetadataRepository, normalizedBucketName, normalizedKey, object.metadata()
                ),
                object.content()
        );
    }

    public StoredObjectStream downloadShared(String bucketName, String key) {
        String normalizedBucketName = bucketService.get(bucketName).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(key);
        ObjectServiceSupport.assertObjectNotDeleted(objectMetadataRepository, normalizedBucketName, normalizedKey);
        StoredObjectStream object = ObjectStorageFailures.run(
                "shared object stream open",
                () -> storageAdapter.openObject(normalizedBucketName, normalizedKey)
        );
        return new StoredObjectStream(
                ObjectServiceSupport.indexedMetadataOrActual(
                        objectMetadataRepository, normalizedBucketName, normalizedKey, object.metadata()
                ),
                object.content()
        );
    }

    public StoredObjectStream downloadVersion(String bucketName, String key, String versionId, AuthenticatedUser user) {
        bucketService.assertCanRead(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(key);
        String normalizedVersionId = normalizeVersionId(versionId);
        ObjectVersionRecord version = objectVersionRepository.findByVersionId(
                        normalizedBucketName,
                        normalizedKey,
                        normalizedVersionId
                )
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Object version not found."));
        StoredObjectStream stream = ObjectStorageFailures.run(
                "object version stream open",
                () -> storageAdapter.openObject(normalizedBucketName, version.storageKey())
        );
        StoredObjectRecord metadata = new StoredObjectRecord(
                version.key(),
                version.sizeBytes(),
                version.contentType(),
                version.objectLastModifiedAt(),
                version.tags(),
                null,
                "",
                Map.of(),
                version.userMetadata()
        );
        return new StoredObjectStream(metadata, stream.content());
    }

    public ObjectMetadataDetail metadata(String bucketName, String key, AuthenticatedUser user) {
        bucketService.assertCanRead(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(key);
        StoredObjectRecord indexed = objectMetadataRepository.findByKey(normalizedBucketName, normalizedKey)
                .orElseThrow(() -> new ApiException(
                        ApiErrorCode.NOT_FOUND,
                        "Object metadata not found. Run bucket sync if the object was written through S3."
                ));
        if (indexed.isDeleted()) {
            throw new ApiException(ApiErrorCode.NOT_FOUND, "Object is deleted.");
        }
        StoredObjectRecord actual = ObjectStorageFailures.run(
                "object metadata stat",
                () -> storageAdapter.statObject(normalizedBucketName, normalizedKey)
        ).orElse(null);
        return ObjectMetadataDetail.of(indexed, actual, metadataSyncStatus(indexed, actual));
    }

    public Optional<StoredObjectRecord> activeMetadataForWrite(String bucketName, String key, AuthenticatedUser user) {
        bucketService.assertCanWrite(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(key);
        StoredObjectRecord actual = ObjectStorageFailures.run(
                "object write stat",
                () -> storageAdapter.statObject(normalizedBucketName, normalizedKey)
        ).orElse(null);
        if (actual == null) {
            return Optional.empty();
        }
        StoredObjectRecord indexed = objectMetadataRepository.findByKey(normalizedBucketName, normalizedKey).orElse(null);
        if (indexed != null && indexed.isDeleted()) {
            return Optional.empty();
        }
        return Optional.of(ObjectServiceSupport.indexedMetadataOrActual(
                objectMetadataRepository, normalizedBucketName, normalizedKey, actual
        ));
    }

    public List<ObjectVersionRecord> listVersions(String bucketName, String key, AuthenticatedUser user) {
        bucketService.assertCanRead(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(key);
        objectMetadataRepository.findByKey(normalizedBucketName, normalizedKey)
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Object metadata not found."));
        return objectVersionRepository.findByObjectKey(normalizedBucketName, normalizedKey);
    }

    public synchronized StoredObjectRecord restoreVersion(
            String bucketName,
            String key,
            String versionId,
            AuthenticatedUser user
    ) {
        bucketService.assertCanWrite(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(key);
        String normalizedVersionId = normalizeVersionId(versionId);
        ObjectServiceSupport.assertObjectNotDeleted(objectMetadataRepository, normalizedBucketName, normalizedKey);
        StoredObjectRecord current = ObjectStorageFailures.run(
                        "object restore current stat",
                        () -> storageAdapter.statObject(normalizedBucketName, normalizedKey)
                )
                .map(actual -> ObjectServiceSupport.indexedMetadataOrActual(
                        objectMetadataRepository, normalizedBucketName, normalizedKey, actual
                ))
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Object not found."));
        ObjectVersionRecord version = objectVersionRepository.findByVersionId(
                        normalizedBucketName,
                        normalizedKey,
                        normalizedVersionId
                )
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Object version not found."));

        bucketService.assertObjectChangeAllowed(normalizedBucketName, version.sizeBytes(), 1L);
        ObjectVersionRecord snapshot = null;
        try {
            snapshot = ObjectServiceSupport.snapshotActiveObject(
                    storageAdapter, objectVersionRepository, normalizedBucketName, normalizedKey, current
            );
            StoredObjectRecord restored = ObjectServiceSupport.restoreVersionContent(
                    storageAdapter, normalizedBucketName, normalizedKey, version
            );
            bucketService.applyObjectChange(normalizedBucketName, version.sizeBytes(), 1L);
            objectMetadataRepository.save(normalizedBucketName, restored);
            return restored;
        } catch (RuntimeException exception) {
            ObjectServiceSupport.rollbackSnapshot(storageAdapter, objectVersionRepository, normalizedBucketName, snapshot);
            throw exception;
        }
    }

    public synchronized void deleteVersion(String bucketName, String key, String versionId, AuthenticatedUser user) {
        bucketService.assertCanDeleteObject(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(key);
        String normalizedVersionId = normalizeVersionId(versionId);
        ObjectVersionRecord version = objectVersionRepository.findByVersionId(
                        normalizedBucketName,
                        normalizedKey,
                        normalizedVersionId
                )
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Object version not found."));
        ObjectServiceSupport.deleteVersionStorage(storageAdapter, normalizedBucketName, version);
        objectVersionRepository.delete(normalizedBucketName, normalizedKey, normalizedVersionId);
        bucketService.applyObjectChange(normalizedBucketName, -version.sizeBytes(), -1L);
    }

    public synchronized StoredObjectRecord delete(String bucketName, String key, AuthenticatedUser user) {
        bucketService.assertCanDeleteObject(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(key);
        StoredObjectRecord indexed = objectMetadataRepository.findByKey(normalizedBucketName, normalizedKey).orElse(null);
        if (indexed != null && indexed.isDeleted()) {
            return indexed;
        }
        StoredObjectRecord current = indexed == null
                ? ObjectStorageFailures.run(
                        "object delete stat",
                        () -> storageAdapter.statObject(normalizedBucketName, normalizedKey)
                )
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Object not found."))
                : indexed;
        StoredObjectRecord deleted = current.withDeletedAt(OffsetDateTime.now());
        objectMetadataRepository.save(normalizedBucketName, deleted);
        return deleted;
    }

    public synchronized StoredObjectRecord restore(String bucketName, String key, AuthenticatedUser user) {
        bucketService.assertCanDeleteObject(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(key);
        StoredObjectRecord indexed = objectMetadataRepository.findByKey(normalizedBucketName, normalizedKey)
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Deleted object not found."));
        if (!indexed.isDeleted()) {
            throw new ApiException(ApiErrorCode.CONFLICT, "Object is not deleted.");
        }
        if (ObjectStorageFailures.run(
                "deleted object restore stat",
                () -> storageAdapter.statObject(normalizedBucketName, normalizedKey)
        ).isEmpty()) {
            objectMetadataRepository.delete(normalizedBucketName, normalizedKey);
            bucketService.applyObjectChange(normalizedBucketName, -indexed.sizeBytes(), -1L);
            throw new ApiException(ApiErrorCode.NOT_FOUND, "Deleted object is missing in storage.");
        }
        StoredObjectRecord restored = indexed.withDeletedAt(null);
        objectMetadataRepository.save(normalizedBucketName, restored);
        return restored;
    }

    public synchronized void purge(String bucketName, String key, AuthenticatedUser user) {
        bucketService.assertCanDeleteObject(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(key);
        StoredObjectRecord indexed = objectMetadataRepository.findByKey(normalizedBucketName, normalizedKey)
                .orElseThrow(() -> new ApiException(ApiErrorCode.NOT_FOUND, "Deleted object not found."));
        if (!indexed.isDeleted()) {
            throw new ApiException(ApiErrorCode.CONFLICT, "Object must be deleted before purge.");
        }
        long purgedSizeBytes = indexed.sizeBytes();
        long purgedObjectCount = 1L;
        try {
            StoredObjectRecord removed = ObjectStorageFailures.run(
                    "object purge",
                    () -> storageAdapter.deleteObject(normalizedBucketName, normalizedKey)
            );
            purgedSizeBytes = removed.sizeBytes();
        } catch (ApiException exception) {
            if (exception.code() != ApiErrorCode.NOT_FOUND) {
                throw exception;
            }
        }
        List<ObjectVersionRecord> versions = objectVersionRepository.findByObjectKey(normalizedBucketName, normalizedKey);
        for (ObjectVersionRecord version : versions) {
            ObjectServiceSupport.deleteVersionStorage(storageAdapter, normalizedBucketName, version);
            purgedSizeBytes += version.sizeBytes();
            purgedObjectCount++;
        }
        objectVersionRepository.deleteByObjectKey(normalizedBucketName, normalizedKey);
        objectMetadataRepository.delete(normalizedBucketName, normalizedKey);
        bucketService.applyObjectChange(normalizedBucketName, -purgedSizeBytes, -purgedObjectCount);
    }

    public synchronized StoredObjectRecord updateTags(
            String bucketName,
            String key,
            String tags,
            AuthenticatedUser user
    ) {
        bucketService.assertCanWrite(bucketName, user);
        String normalizedBucketName = bucketService.get(bucketName, user).name();
        String normalizedKey = ObjectServiceSupport.normalizeRequiredKey(key);
        ObjectServiceSupport.assertObjectNotDeleted(objectMetadataRepository, normalizedBucketName, normalizedKey);
        StoredObjectRecord indexed = objectMetadataRepository.findByKey(normalizedBucketName, normalizedKey).orElse(null);
        StoredObjectRecord updatedObject = ObjectStorageFailures.run(
                "object tag update",
                () -> storageAdapter.setObjectTags(normalizedBucketName, normalizedKey, ObjectServiceSupport.parseTags(tags))
        );
        if (indexed != null) {
            updatedObject = updatedObject.withChecksums(indexed.checksums());
            updatedObject = updatedObject.withUserMetadata(indexed.userMetadata());
        }
        objectMetadataRepository.save(normalizedBucketName, updatedObject);
        return updatedObject;
    }

    public PresignedObjectUrl createPresignedUploadUrl(
            String bucketName,
            PresignedObjectUrlRequest request,
            AuthenticatedUser user
    ) {
        return presignedUrlService.createPresignedUploadUrl(bucketName, request, user);
    }

    public PresignedObjectUrl createPresignedDownloadUrl(
            String bucketName,
            PresignedObjectUrlRequest request,
            AuthenticatedUser user
    ) {
        return presignedUrlService.createPresignedDownloadUrl(bucketName, request, user);
    }

    public synchronized StoredObjectRecord completePresignedUpload(
            String bucketName,
            PresignedUploadCompleteRequest request,
            AuthenticatedUser user
    ) {
        return presignedUrlService.completePresignedUpload(bucketName, request, user);
    }

    public MultipartUploadCreateResponse createMultipartUpload(
            String bucketName,
            MultipartUploadCreateRequest request,
            AuthenticatedUser user
    ) {
        return multipartUploadService.createMultipartUpload(bucketName, request, user, true);
    }

    public MultipartUploadCreateResponse createS3MultipartUpload(
            String bucketName,
            MultipartUploadCreateRequest request,
            AuthenticatedUser user
    ) {
        return multipartUploadService.createMultipartUpload(bucketName, request, user, false);
    }

    public MultipartUploadCreateResponse refreshMultipartUpload(
            String bucketName,
            MultipartUploadRefreshRequest request,
            AuthenticatedUser user
    ) {
        return multipartUploadService.refreshMultipartUpload(bucketName, request, user);
    }

    public MultipartUploadPartsResponse listMultipartUploadParts(
            String bucketName,
            MultipartUploadPartsRequest request,
            AuthenticatedUser user
    ) {
        return multipartUploadService.listMultipartUploadParts(bucketName, request, user);
    }

    public String multipartUploadPartChecksumHeader(
            String bucketName,
            String key,
            String uploadId,
            AuthenticatedUser user
    ) {
        return multipartUploadService.multipartUploadPartChecksumHeader(bucketName, key, uploadId, user);
    }

    public String multipartUploadChecksumType(
            String bucketName,
            String uploadId,
            String key,
            AuthenticatedUser user
    ) {
        return multipartUploadService.multipartUploadChecksumType(bucketName, uploadId, key, user);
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
        return multipartUploadService.uploadMultipartPart(bucketName, key, uploadId, partNumber, content, sizeBytes, user);
    }

    public void recordMultipartUploadPartChecksums(
            String bucketName,
            String key,
            String uploadId,
            int partNumber,
            Map<String, String> checksums,
            AuthenticatedUser user
    ) {
        multipartUploadService.recordMultipartUploadPartChecksums(bucketName, key, uploadId, partNumber, checksums, user);
    }

    public MultipartUploadListResponse listActiveMultipartUploads(
            String bucketName,
            String prefix,
            String keyMarker,
            String uploadIdMarker,
            int maxUploads,
            AuthenticatedUser user
    ) {
        return multipartUploadService.listActiveMultipartUploads(
                bucketName, prefix, keyMarker, uploadIdMarker, maxUploads, user
        );
    }

    public synchronized StoredObjectRecord completeMultipartUpload(
            String bucketName,
            MultipartUploadCompleteRequest request,
            AuthenticatedUser user
    ) {
        return completeMultipartUpload(bucketName, request, user, Map.of());
    }

    public synchronized StoredObjectRecord completeMultipartUpload(
            String bucketName,
            MultipartUploadCompleteRequest request,
            AuthenticatedUser user,
            Map<String, String> checksums
    ) {
        return completeMultipartUpload(bucketName, request, user, checksums, null);
    }

    public synchronized StoredObjectRecord completeMultipartUpload(
            String bucketName,
            MultipartUploadCompleteRequest request,
            AuthenticatedUser user,
            Map<String, String> checksums,
            Long expectedObjectSize
    ) {
        return completeMultipartUpload(bucketName, request, user, checksums, expectedObjectSize, "");
    }

    public synchronized StoredObjectRecord completeMultipartUpload(
            String bucketName,
            MultipartUploadCompleteRequest request,
            AuthenticatedUser user,
            Map<String, String> checksums,
            Long expectedObjectSize,
            String requestedChecksumType
    ) {
        return multipartUploadService.completeMultipartUpload(
                bucketName, request, user, checksums, expectedObjectSize, requestedChecksumType
        );
    }

    public synchronized void abortMultipartUpload(
            String bucketName,
            MultipartUploadAbortRequest request,
            AuthenticatedUser user
    ) {
        multipartUploadService.abortMultipartUpload(bucketName, request, user);
    }

    private String normalizeVersionId(String versionId) {
        String normalizedVersionId = versionId == null ? "" : versionId.trim();
        if (normalizedVersionId.isBlank()) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "versionId is required.");
        }
        return normalizedVersionId;
    }

    private String normalizeListPrefix(String prefix) {
        return prefix == null ? "" : prefix.trim();
    }

    private String normalizeDelimiter(String delimiter) {
        if (delimiter == null || delimiter.isBlank()) {
            return "";
        }
        if (!"/".equals(delimiter)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "delimiter must be '/'.");
        }
        return delimiter;
    }

    private String normalizeSearch(String search) {
        return search == null ? "" : search.trim();
    }

    private Map<String, String> normalizeUserMetadata(Map<String, String> userMetadata) {
        if (userMetadata == null || userMetadata.isEmpty()) {
            return Map.of();
        }
        Map<String, String> normalizedMetadata = new LinkedHashMap<>();
        for (Map.Entry<String, String> entry : userMetadata.entrySet()) {
            if (entry.getKey() == null || entry.getKey().isBlank()) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "x-amz-meta-* metadata name is required.");
            }
            normalizedMetadata.put(
                    entry.getKey().trim().toLowerCase(Locale.ROOT),
                    entry.getValue() == null ? "" : entry.getValue()
            );
        }
        return Map.copyOf(normalizedMetadata);
    }

    private String normalizeCursor(String cursor, String prefix) {
        if (cursor == null || cursor.isBlank()) {
            return null;
        }
        String normalizedCursor = ObjectServiceSupport.normalizeKey(cursor);
        if (!prefix.isBlank() && !normalizedCursor.startsWith(prefix)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "cursor must match prefix.");
        }
        return normalizedCursor;
    }

    private int normalizeLimit(Integer limit) {
        if (limit == null) {
            return DEFAULT_LIST_LIMIT;
        }
        if (limit < 1 || limit > MAX_LIST_LIMIT) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "limit must be between 1 and 1000.");
        }
        return limit;
    }

    private String metadataSyncStatus(StoredObjectRecord indexed, StoredObjectRecord actual) {
        if (indexed.isDeleted()) {
            return "DELETED";
        }
        if (actual == null) {
            return "MISSING_IN_STORAGE";
        }
        if (indexed.sizeBytes() == actual.sizeBytes()
                && indexed.contentType().equals(actual.contentType())
                && indexed.tags().equals(actual.tags())) {
            return "SYNCED";
        }
        return "STALE";
    }

    private void rollbackActiveObjectWrite(String bucketName, String objectKey, ObjectVersionRecord snapshot) {
        boolean restored = false;
        try {
            if (snapshot == null) {
                ObjectStorageFailures.run(
                        "object upload rollback delete",
                        () -> storageAdapter.deleteObject(bucketName, objectKey)
                );
                return;
            }
            ObjectServiceSupport.restoreVersionContent(storageAdapter, bucketName, objectKey, snapshot);
            restored = true;
        } catch (RuntimeException ignored) {
        } finally {
            if (snapshot == null || restored) {
                tryRollbackSnapshot(bucketName, snapshot);
            }
        }
    }

    private void rollbackObjectChange(String bucketName, long sizeDelta, long objectCountDelta) {
        try {
            bucketService.applyObjectChange(bucketName, -sizeDelta, -objectCountDelta);
        } catch (RuntimeException ignored) {
        }
    }

    private void tryRollbackSnapshot(String bucketName, ObjectVersionRecord snapshot) {
        try {
            ObjectServiceSupport.rollbackSnapshot(storageAdapter, objectVersionRepository, bucketName, snapshot);
        } catch (RuntimeException ignored) {
        }
    }
}
