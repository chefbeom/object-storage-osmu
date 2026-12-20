package com.example.osmu.object;

import com.example.osmu.auth.AuthenticatedUser;
import com.example.osmu.common.error.ApiErrorCode;
import com.example.osmu.common.error.ApiException;
import com.example.osmu.object.repository.ObjectMetadataRepository;
import com.example.osmu.object.repository.ObjectVersionRepository;
import com.example.osmu.object.repository.PresignedUploadSessionRepository;
import com.example.osmu.storage.ObjectStorageAdapter;
import com.example.osmu.storage.ObjectStorageFailures;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.OffsetDateTime;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Shared key/tag/checksum normalization, session validation, and object-version snapshot helpers.
 */
final class ObjectServiceSupport {

    static final int DEFAULT_PRESIGNED_EXPIRES_SECONDS = 900;
    static final int MAX_TAG_COUNT = 10;
    static final int MAX_TAG_KEY_LENGTH = 128;
    static final int MAX_TAG_VALUE_LENGTH = 256;
    static final String UPLOAD_MODE_PRESIGNED_PUT = "PRESIGNED_PUT";
    static final String UPLOAD_MODE_MULTIPART = "MULTIPART";
    static final String AWS_CHECKSUM_SHA256_HEADER = "x-amz-checksum-sha256";
    static final String AWS_CHECKSUM_SHA1_HEADER = "x-amz-checksum-sha1";
    static final String AWS_CHECKSUM_CRC32_HEADER = "x-amz-checksum-crc32";
    static final String AWS_CHECKSUM_CRC32C_HEADER = "x-amz-checksum-crc32c";
    static final String AWS_CHECKSUM_CRC64NVME_HEADER = "x-amz-checksum-crc64nvme";
    private static final Pattern TAG_KEY_PATTERN = Pattern.compile("^[A-Za-z0-9_.:/@+-]+$");

    private ObjectServiceSupport() {
    }

    static String normalizeKey(String key) {
        if (key == null) {
            return "";
        }
        return key.startsWith("/") ? key.substring(1) : key.trim();
    }

    static String normalizeRequiredKey(String key) {
        String normalizedKey = normalizeKey(key);
        if (normalizedKey.isBlank()) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Object key is required.");
        }
        if (ObjectVersionStorageKeys.isInternalStorageKey(normalizedKey)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Object key prefix is reserved.");
        }
        return normalizedKey;
    }

    static int expiresInSeconds(Integer requestedExpiresInSeconds) {
        return requestedExpiresInSeconds == null ? DEFAULT_PRESIGNED_EXPIRES_SECONDS : requestedExpiresInSeconds;
    }

    static String normalizeTags(String tags) {
        if (tags == null || tags.isBlank()) {
            return "";
        }
        parseTags(tags);
        return tags.trim();
    }

    static Map<String, String> parseTags(String tags) {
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
            validateTagKey(key);
            validateTagValue(value);
            parsedTags.put(key, value);
        }
        if (parsedTags.size() > MAX_TAG_COUNT) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "tags can contain at most 10 pairs.");
        }
        return Map.copyOf(parsedTags);
    }

    static Map<String, String> normalizeChecksums(Map<String, String> checksums) {
        if (checksums == null || checksums.isEmpty()) {
            return Map.of();
        }
        Map<String, String> normalizedChecksums = new LinkedHashMap<>();
        for (Map.Entry<String, String> entry : checksums.entrySet()) {
            if (entry.getKey() == null || entry.getValue() == null || entry.getValue().isBlank()) {
                continue;
            }
            normalizedChecksums.put(entry.getKey().trim().toLowerCase(Locale.ROOT), entry.getValue().trim());
        }
        return Map.copyOf(normalizedChecksums);
    }

    static String checksumAlgorithm(String headerName) {
        return switch (headerName == null ? "" : headerName.toLowerCase(Locale.ROOT)) {
            case AWS_CHECKSUM_SHA256_HEADER -> "SHA256";
            case AWS_CHECKSUM_SHA1_HEADER -> "SHA1";
            case AWS_CHECKSUM_CRC32_HEADER -> "CRC32";
            case AWS_CHECKSUM_CRC32C_HEADER -> "CRC32C";
            case AWS_CHECKSUM_CRC64NVME_HEADER -> "CRC64NVME";
            default -> "";
        };
    }

    static int expectedChecksumLength(String headerName) {
        return switch (headerName) {
            case AWS_CHECKSUM_SHA256_HEADER -> 32;
            case AWS_CHECKSUM_SHA1_HEADER -> 20;
            case AWS_CHECKSUM_CRC32_HEADER, AWS_CHECKSUM_CRC32C_HEADER -> 4;
            case AWS_CHECKSUM_CRC64NVME_HEADER -> Crc64NvmeChecksum.DIGEST_LENGTH_BYTES;
            default -> throw new ApiException(ApiErrorCode.INVALID_DIGEST, headerName + " is not supported.");
        };
    }

    static byte[] decodeChecksum(String headerName, String rawChecksum, int expectedLength) {
        byte[] decoded;
        try {
            decoded = java.util.Base64.getDecoder().decode(rawChecksum.trim());
        } catch (IllegalArgumentException exception) {
            throw new ApiException(ApiErrorCode.INVALID_DIGEST, headerName + " must be a valid base64 checksum.");
        }
        if (decoded.length != expectedLength) {
            throw new ApiException(ApiErrorCode.INVALID_DIGEST, headerName + " has invalid checksum length.");
        }
        return decoded;
    }

    static MessageDigest messageDigest(String algorithm) {
        try {
            return MessageDigest.getInstance(algorithm);
        } catch (NoSuchAlgorithmException exception) {
            throw new ApiException(ApiErrorCode.INTERNAL_ERROR, algorithm + " digest is unavailable.");
        }
    }

    static StoredObjectRecord indexedMetadataOrActual(
            ObjectMetadataRepository objectMetadataRepository,
            String bucketName,
            String objectKey,
            StoredObjectRecord actual
    ) {
        return objectMetadataRepository.findByKey(bucketName, objectKey)
                .filter(indexed -> !indexed.isDeleted())
                .map(indexed -> new StoredObjectRecord(
                        actual.key(),
                        actual.sizeBytes(),
                        actual.contentType(),
                        actual.lastModifiedAt(),
                        actual.tags(),
                        actual.deletedAt(),
                        actual.etag(),
                        indexed.checksums(),
                        indexed.userMetadata()
                ))
                .orElse(actual);
    }

    static void assertObjectNotDeleted(
            ObjectMetadataRepository objectMetadataRepository,
            String bucketName,
            String objectKey
    ) {
        objectMetadataRepository.findByKey(bucketName, objectKey)
                .filter(StoredObjectRecord::isDeleted)
                .ifPresent(object -> {
                    throw new ApiException(ApiErrorCode.NOT_FOUND, "Object is deleted.");
                });
    }

    static ObjectVersionRecord snapshotActiveObject(
            ObjectStorageAdapter storageAdapter,
            ObjectVersionRepository objectVersionRepository,
            String bucketName,
            String objectKey,
            StoredObjectRecord current
    ) {
        String versionId = UUID.randomUUID().toString();
        String storageKey = ObjectVersionStorageKeys.PREFIX + keyHash(objectKey) + "/" + versionId;
        StoredObjectStream stream = ObjectStorageFailures.run(
                "object version snapshot source open",
                () -> storageAdapter.openObject(bucketName, objectKey)
        );
        try (InputStream content = stream.content()) {
            ObjectStorageFailures.run(
                    "object version snapshot write",
                    () -> storageAdapter.putObject(
                            bucketName,
                            storageKey,
                            content,
                            current.sizeBytes(),
                            current.contentType(),
                            current.tags()
                    )
            );
        } catch (IOException exception) {
            throw new ApiException(ApiErrorCode.STORAGE_ERROR, "Object version snapshot failed: " + exception.getMessage());
        }
        return objectVersionRepository.save(bucketName, new ObjectVersionRecord(
                versionId,
                objectKey,
                storageKey,
                current.sizeBytes(),
                current.contentType(),
                current.lastModifiedAt(),
                OffsetDateTime.now(),
                current.tags(),
                current.userMetadata()
        ));
    }

    static void rollbackSnapshot(
            ObjectStorageAdapter storageAdapter,
            ObjectVersionRepository objectVersionRepository,
            String bucketName,
            ObjectVersionRecord snapshot
    ) {
        if (snapshot == null) {
            return;
        }
        deleteVersionStorage(storageAdapter, bucketName, snapshot);
        objectVersionRepository.delete(bucketName, snapshot.key(), snapshot.versionId());
    }

    static StoredObjectRecord restoreVersionContent(
            ObjectStorageAdapter storageAdapter,
            String bucketName,
            String objectKey,
            ObjectVersionRecord version
    ) {
        StoredObjectStream versionStream = ObjectStorageFailures.run(
                "object version restore source open",
                () -> storageAdapter.openObject(bucketName, version.storageKey())
        );
        try (InputStream content = versionStream.content()) {
            return ObjectStorageFailures.run(
                    "object version restore write",
                    () -> storageAdapter.putObject(
                            bucketName,
                            objectKey,
                            content,
                            version.sizeBytes(),
                            version.contentType(),
                            version.tags()
                    )
            ).withUserMetadata(version.userMetadata());
        } catch (IOException exception) {
            throw new ApiException(ApiErrorCode.STORAGE_ERROR, "Object version restore failed: " + exception.getMessage());
        }
    }

    static boolean deleteVersionStorage(
            ObjectStorageAdapter storageAdapter,
            String bucketName,
            ObjectVersionRecord version
    ) {
        try {
            ObjectStorageFailures.run(
                    "object version storage delete",
                    () -> storageAdapter.deleteObject(bucketName, version.storageKey())
            );
            return true;
        } catch (ApiException exception) {
            if (exception.code() == ApiErrorCode.NOT_FOUND) {
                return false;
            }
            throw exception;
        }
    }

    static String keyHash(String objectKey) {
        return HexFormat.of().formatHex(messageDigest("SHA-256").digest(objectKey.getBytes(StandardCharsets.UTF_8)));
    }

    static void validateUploadMode(PresignedUploadSession session, String expectedMode) {
        if (!expectedMode.equals(session.uploadMode())) {
            throw new ApiException(ApiErrorCode.CONFLICT, "Upload session mode mismatch.");
        }
        if (UPLOAD_MODE_MULTIPART.equals(expectedMode)
                && (session.storageUploadId() == null || session.storageUploadId().isBlank())) {
            throw new ApiException(ApiErrorCode.CONFLICT, "Multipart upload session is missing storage upload id.");
        }
    }

    static void validateUploadSession(
            PresignedUploadSessionRepository uploadSessionRepository,
            PresignedUploadSession session,
            AuthenticatedUser user,
            String bucketName,
            String objectKey
    ) {
        if (session.userId() != user.id()
                || !session.bucketName().equals(bucketName)
                || !session.objectKey().equals(objectKey)) {
            throw new ApiException(ApiErrorCode.AUTHORIZATION_FAILED, "Upload session access denied.");
        }
        if (!"ACTIVE".equals(session.status())) {
            throw new ApiException(ApiErrorCode.CONFLICT, "Upload session is not active.");
        }
        if (session.expiresAt().isBefore(OffsetDateTime.now())) {
            uploadSessionRepository.updateStatus(session.uploadId(), "EXPIRED", OffsetDateTime.now());
            throw new ApiException(ApiErrorCode.AUTHENTICATION_REQUIRED, "Upload session expired.");
        }
    }

    private static void validateTagKey(String key) {
        if (key.length() > MAX_TAG_KEY_LENGTH) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "tag keys can be at most 128 characters.");
        }
        if (!TAG_KEY_PATTERN.matcher(key).matches()) {
            throw new ApiException(
                    ApiErrorCode.VALIDATION_ERROR,
                    "tag keys can contain letters, digits, '.', '_', ':', '/', '@', '+', '-'."
            );
        }
    }

    private static void validateTagValue(String value) {
        if (value.length() > MAX_TAG_VALUE_LENGTH) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "tag values can be at most 256 characters.");
        }
        if (value.chars().anyMatch(Character::isISOControl)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "tag values cannot contain control characters.");
        }
    }
}
