package com.example.osmu.object;

import com.example.osmu.auth.AuthenticatedUser;
import com.example.osmu.bucket.S3SignatureV4Verifier;
import com.example.osmu.common.error.ApiErrorCode;
import com.example.osmu.common.error.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Enumeration;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.zip.CRC32;
import java.util.zip.CRC32C;
import java.util.zip.Checksum;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;

/**
 * Handles S3 streaming payloads, aws-chunked decoding/chunk signatures, checksum computation/validation, and range transfers.
 */
@Component
public class S3ObjectPayloadProcessor {

    private static final String AWS_CONTENT_MD5_HEADER = "Content-MD5";
    private static final String AWS_CONTENT_SHA256_HEADER = "x-amz-content-sha256";
    private static final String AWS_DECODED_CONTENT_LENGTH_HEADER = "x-amz-decoded-content-length";
    private static final String AWS_TRAILER_HEADER = "x-amz-trailer";
    private static final String AWS_CHECKSUM_TYPE_HEADER = "x-amz-checksum-type";
    private static final String AWS_CHECKSUM_ALGORITHM_HEADER = "x-amz-checksum-algorithm";
    private static final String AWS_SDK_CHECKSUM_ALGORITHM_HEADER = "x-amz-sdk-checksum-algorithm";
    private static final String AWS_MP_OBJECT_SIZE_HEADER = "x-amz-mp-object-size";
    private static final String AWS_UNSIGNED_PAYLOAD = "UNSIGNED-PAYLOAD";
    private static final String AWS_STREAMING_PAYLOAD_PREFIX = "STREAMING-";
    private static final String AWS_CHUNKED_CONTENT_ENCODING = "aws-chunked";

    private final S3ObjectHeaderEvaluator headerEvaluator;

    public S3ObjectPayloadProcessor() {
        this(new S3ObjectHeaderEvaluator());
    }

    public S3ObjectPayloadProcessor(S3ObjectHeaderEvaluator headerEvaluator) {
        this.headerEvaluator = headerEvaluator;
    }

    public String requestBody(HttpServletRequest request, boolean validateContentMd5) throws IOException {
        byte[] body = request.getInputStream().readAllBytes();
        if (validateContentMd5) {
            validateContentMd5(request.getHeader(AWS_CONTENT_MD5_HEADER), body);
        }
        return new String(body, StandardCharsets.UTF_8);
    }

    public RequestBodyContent requestBodyContent(HttpServletRequest request, String operation) throws IOException {
        if (isAwsChunkedPayload(request)) {
            long decodedContentLength = requiredNonNegativeLongHeader(request, AWS_DECODED_CONTENT_LENGTH_HEADER);
            AwsChunkedInputStream chunkedInputStream = new AwsChunkedInputStream(
                    request.getInputStream(),
                    decodedContentLength,
                    isAwsStreamingPayload(request),
                    streamingSignatureContext(request)
            );
            return new RequestBodyContent(chunkedInputStream, decodedContentLength, chunkedInputStream);
        }
        long contentLength = nonStreamingContentLength(request);
        if (contentLength < 0) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Content-Length is required for " + operation + ".");
        }
        return new RequestBodyContent(request.getInputStream(), contentLength, null);
    }

    public S3ChecksumValidatingInputStream validatingInputStream(
            HttpServletRequest request,
            RequestBodyContent requestContent,
            ChecksumValidation checksumValidation
    ) {
        return new S3ChecksumValidatingInputStream(
                requestContent.inputStream(),
                requestContent.contentLength(),
                request.getHeader(AWS_CONTENT_MD5_HEADER),
                payloadHashValidator(request),
                checksumValidation.validators()
        );
    }

    public ChecksumValidation requestBodyChecksumValidation(
            HttpServletRequest request,
            RequestBodyContent requestContent,
            String autoChecksumHeader
    ) {
        Map<String, String> checksumValues = new LinkedHashMap<>();
        List<BodyChecksumValidator> validators = new ArrayList<>();
        addMessageDigestChecksum(validators, checksumValues, request, S3ObjectHeaderEvaluator.AWS_CHECKSUM_SHA256_HEADER, "SHA-256", 32);
        addMessageDigestChecksum(validators, checksumValues, request, S3ObjectHeaderEvaluator.AWS_CHECKSUM_SHA1_HEADER, "SHA-1", 20);
        addCrcChecksum(validators, checksumValues, request, S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC32_HEADER, new CRC32(), 4);
        addCrcChecksum(validators, checksumValues, request, S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC32C_HEADER, new CRC32C(), 4);
        addCrcChecksum(
                validators,
                checksumValues,
                request,
                S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC64NVME_HEADER,
                new Crc64NvmeChecksum(),
                Crc64NvmeChecksum.DIGEST_LENGTH_BYTES
        );
        String trailerChecksumHeader = requestedTrailerChecksumHeader(request, requestContent);
        if (trailerChecksumHeader != null) {
            addTrailerChecksum(validators, checksumValues, requestContent.chunkedInputStream(), trailerChecksumHeader);
        }
        String normalizedAutoChecksumHeader = normalizeChecksumHeaderName(autoChecksumHeader);
        if (validators.isEmpty() && !normalizedAutoChecksumHeader.isBlank()) {
            addAutoChecksum(validators, checksumValues, normalizedAutoChecksumHeader);
        }
        if (validators.size() > 1) {
            throw new ApiException(ApiErrorCode.INVALID_DIGEST, "Only one x-amz-checksum-* header is supported.");
        }
        String responseHeaderName = !checksumValues.isEmpty()
                ? checksumValues.keySet().iterator().next()
                : trailerChecksumHeader == null ? normalizedAutoChecksumHeader : trailerChecksumHeader;
        return new ChecksumValidation(
                validators,
                new ChecksumResponseHeader(responseHeaderName, checksumValues),
                checksumValues
        );
    }

    public ChecksumResponseHeader checksumResponseHeader(HttpServletRequest request) {
        Map<String, String> checksumHeaders = new LinkedHashMap<>();
        Enumeration<String> requestHeaderNames = request.getHeaderNames();
        while (requestHeaderNames != null && requestHeaderNames.hasMoreElements()) {
            String headerName = requestHeaderNames.nextElement();
            String normalizedHeaderName = headerName.toLowerCase(Locale.ROOT);
            if (!normalizedHeaderName.startsWith("x-amz-checksum-")
                    || AWS_CHECKSUM_TYPE_HEADER.equals(normalizedHeaderName)
                    || AWS_CHECKSUM_ALGORITHM_HEADER.equals(normalizedHeaderName)) {
                continue;
            }
            List<String> values = headerEvaluator.nonBlankHeaderValues(request, headerName);
            if (values.isEmpty()) {
                continue;
            }
            if (!isSupportedChecksumHeader(normalizedHeaderName)) {
                throw new ApiException(
                        ApiErrorCode.INVALID_DIGEST,
                        normalizedHeaderName + " is not supported for S3 CompleteMultipartUpload."
                );
            }
            if (values.size() > 1) {
                throw new ApiException(ApiErrorCode.INVALID_DIGEST, "Only one x-amz-checksum-* header is supported.");
            }
            checksumHeaders.put(normalizedHeaderName, values.get(0));
        }
        if (checksumHeaders.size() > 1) {
            throw new ApiException(ApiErrorCode.INVALID_DIGEST, "Only one x-amz-checksum-* header is supported.");
        }
        if (checksumHeaders.isEmpty()) {
            return ChecksumResponseHeader.empty();
        }
        Map.Entry<String, String> checksumHeader = checksumHeaders.entrySet().iterator().next();
        return new ChecksumResponseHeader(checksumHeader.getKey(), Map.of(checksumHeader.getKey(), checksumHeader.getValue()));
    }

    public String sdkChecksumHeader(HttpServletRequest request) {
        String rawAlgorithm = headerEvaluator.singleNonBlankHeaderValue(
                request,
                AWS_SDK_CHECKSUM_ALGORITHM_HEADER,
                AWS_SDK_CHECKSUM_ALGORITHM_HEADER + " must specify one checksum algorithm."
        );
        if (rawAlgorithm.isBlank()) {
            return "";
        }
        return checksumHeaderForAlgorithm(rawAlgorithm.trim());
    }

    public String uploadPartAutoChecksumHeader(String initiatedChecksumHeader, String sdkChecksumHeader) {
        String normalizedSdkHeader = normalizeChecksumHeaderName(sdkChecksumHeader);
        if (!normalizedSdkHeader.isBlank()) {
            return normalizedSdkHeader;
        }
        return normalizeChecksumHeaderName(initiatedChecksumHeader);
    }

    public void validateSdkChecksumHeaderMatchesPayloadHeader(String sdkChecksumHeader, String payloadChecksumHeader) {
        String normalizedSdkHeader = normalizeChecksumHeaderName(sdkChecksumHeader);
        if (normalizedSdkHeader.isBlank()) {
            return;
        }
        if (!normalizedSdkHeader.equals(normalizeChecksumHeaderName(payloadChecksumHeader))) {
            throw new ApiException(ApiErrorCode.BAD_DIGEST, AWS_SDK_CHECKSUM_ALGORITHM_HEADER + " does not match uploaded checksum.");
        }
    }

    public void validateUploadPartChecksumHeaderMatchesInitiate(String initiatedChecksumHeader, String payloadChecksumHeader) {
        String normalizedInitiatedHeader = normalizeChecksumHeaderName(initiatedChecksumHeader);
        if (normalizedInitiatedHeader.isBlank()) {
            return;
        }
        if (!normalizedInitiatedHeader.equals(normalizeChecksumHeaderName(payloadChecksumHeader))) {
            throw new ApiException(ApiErrorCode.BAD_DIGEST, "UploadPart checksum algorithm does not match initiated checksum algorithm.");
        }
    }

    public String multipartChecksumType(HttpServletRequest request) {
        String rawChecksumType = headerEvaluator.singleNonBlankHeaderValue(
                request,
                AWS_CHECKSUM_TYPE_HEADER,
                AWS_CHECKSUM_TYPE_HEADER + " must specify one checksum type."
        );
        if (rawChecksumType.isBlank()) {
            return "";
        }
        String checksumType = rawChecksumType.trim().toUpperCase(Locale.ROOT);
        if ("FULL_OBJECT".equals(checksumType) || "COMPOSITE".equals(checksumType)) {
            return checksumType;
        }
        throw new ApiException(ApiErrorCode.VALIDATION_ERROR, AWS_CHECKSUM_TYPE_HEADER + " must be COMPOSITE or FULL_OBJECT.");
    }

    public Long multipartObjectSize(HttpServletRequest request) {
        String rawSize = headerEvaluator.singleNonBlankHeaderValue(
                request,
                AWS_MP_OBJECT_SIZE_HEADER,
                AWS_MP_OBJECT_SIZE_HEADER + " must specify one size."
        );
        if (rawSize.isBlank()) {
            return null;
        }
        try {
            long size = Long.parseLong(rawSize.trim());
            if (size <= 0) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, AWS_MP_OBJECT_SIZE_HEADER + " must be positive.");
            }
            return size;
        } catch (NumberFormatException exception) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, AWS_MP_OBJECT_SIZE_HEADER + " must be a positive integer.");
        }
    }

    public String responseChecksumType(
            String requestedChecksumType,
            String initiatedChecksumType,
            ChecksumResponseHeader finalChecksumHeader,
            StoredObjectRecord object
    ) {
        if (requestedChecksumType != null && !requestedChecksumType.isBlank()) {
            return requestedChecksumType;
        }
        if (initiatedChecksumType != null && !initiatedChecksumType.isBlank()) {
            return initiatedChecksumType.trim().toUpperCase(Locale.ROOT);
        }
        if (object == null || object.checksums().isEmpty()) {
            return "";
        }
        return finalChecksumHeader != null && !finalChecksumHeader.asMap().isEmpty()
                ? "FULL_OBJECT"
                : "COMPOSITE";
    }

    public String copyObjectChecksum(
            S3ObjectHeaderEvaluator.CopySource copySource,
            AuthenticatedUser user,
            String headerName,
            ObjectService objectService
    ) throws IOException {
        try (InputStream content = headerEvaluator.copySourceObject(copySource, user, objectService).content()) {
            return Base64.getEncoder().encodeToString(objectChecksum(headerName, content));
        }
    }

    public void skipFully(InputStream inputStream, long bytesToSkip) throws IOException {
        long remaining = bytesToSkip;
        while (remaining > 0) {
            long skipped = inputStream.skip(remaining);
            if (skipped <= 0 && inputStream.read() == -1) {
                throw new IOException("Unexpected end of stream while skipping range.");
            }
            remaining -= skipped <= 0 ? 1 : skipped;
        }
    }

    public void transferRange(InputStream inputStream, OutputStream outputStream, long length) throws IOException {
        byte[] buffer = new byte[8192];
        long remaining = length;
        while (remaining > 0) {
            int read = inputStream.read(buffer, 0, (int) Math.min(buffer.length, remaining));
            if (read < 0) {
                return;
            }
            outputStream.write(buffer, 0, read);
            remaining -= read;
        }
    }

    public void closeQuietly(InputStream inputStream) {
        try {
            inputStream.close();
        } catch (IOException ignored) {
        }
    }

    public static MessageDigest messageDigest(String algorithm) {
        try {
            return MessageDigest.getInstance(algorithm);
        } catch (NoSuchAlgorithmException exception) {
            throw new ApiException(ApiErrorCode.INTERNAL_ERROR, algorithm + " digest is unavailable.");
        }
    }

    private void validateContentMd5(String expectedContentMd5, byte[] body) {
        byte[] expectedDigest = decodeContentMd5(expectedContentMd5);
        if (expectedDigest == null) {
            return;
        }
        byte[] actualDigest = messageDigest("MD5").digest(body);
        if (!MessageDigest.isEqual(expectedDigest, actualDigest)) {
            throw new ApiException(ApiErrorCode.BAD_DIGEST, "Content-MD5 does not match request body.");
        }
    }

    private byte[] objectChecksum(String headerName, InputStream content) throws IOException {
        return switch (headerName) {
            case S3ObjectHeaderEvaluator.AWS_CHECKSUM_SHA256_HEADER -> digestObject("SHA-256", content);
            case S3ObjectHeaderEvaluator.AWS_CHECKSUM_SHA1_HEADER -> digestObject("SHA-1", content);
            case S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC32_HEADER -> crcObject(new CRC32(), 4, content);
            case S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC32C_HEADER -> crcObject(new CRC32C(), 4, content);
            case S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC64NVME_HEADER -> crcObject(
                    new Crc64NvmeChecksum(),
                    Crc64NvmeChecksum.DIGEST_LENGTH_BYTES,
                    content
            );
            default -> throw new ApiException(ApiErrorCode.INVALID_DIGEST, headerName + " is not supported.");
        };
    }

    private byte[] digestObject(String algorithm, InputStream content) throws IOException {
        MessageDigest digest = messageDigest(algorithm);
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
        return BodyChecksumValidator.checksumDigest(checksum.getValue(), digestLength);
    }

    private long nonStreamingContentLength(HttpServletRequest request) {
        String rawContentLength = request.getHeader(HttpHeaders.CONTENT_LENGTH);
        if (rawContentLength == null || rawContentLength.isBlank()) {
            return request.getContentLengthLong();
        }
        return S3ObjectHeaderEvaluator.parseNonNegativeLong(rawContentLength, HttpHeaders.CONTENT_LENGTH);
    }

    private long requiredNonNegativeLongHeader(HttpServletRequest request, String name) {
        String rawValue = request.getHeader(name);
        if (rawValue == null || rawValue.isBlank()) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, name + " header is required.");
        }
        return S3ObjectHeaderEvaluator.parseNonNegativeLong(rawValue, name);
    }

    private boolean isAwsChunkedPayload(HttpServletRequest request) {
        String payloadHash = request.getHeader(AWS_CONTENT_SHA256_HEADER);
        String contentEncoding = request.getHeader(HttpHeaders.CONTENT_ENCODING);
        return payloadHash != null && payloadHash.trim().startsWith(AWS_STREAMING_PAYLOAD_PREFIX)
                || contentEncoding != null && contentEncoding.toLowerCase(Locale.ROOT).contains(AWS_CHUNKED_CONTENT_ENCODING);
    }

    private boolean isAwsStreamingPayload(HttpServletRequest request) {
        String payloadHash = request.getHeader(AWS_CONTENT_SHA256_HEADER);
        return payloadHash != null && payloadHash.trim().startsWith(AWS_STREAMING_PAYLOAD_PREFIX);
    }

    private S3SignatureV4Verifier.StreamingSignatureContext streamingSignatureContext(HttpServletRequest request) {
        Object context = request.getAttribute(S3SignatureV4Verifier.STREAMING_SIGNATURE_CONTEXT_ATTRIBUTE);
        return context instanceof S3SignatureV4Verifier.StreamingSignatureContext streamingContext
                ? streamingContext
                : null;
    }

    private BodyChecksumValidator payloadHashValidator(HttpServletRequest request) {
        String payloadHash = request.getHeader(AWS_CONTENT_SHA256_HEADER);
        if (payloadHash == null || payloadHash.isBlank()) {
            return null;
        }
        String normalized = payloadHash.trim();
        if (AWS_UNSIGNED_PAYLOAD.equals(normalized) || normalized.startsWith(AWS_STREAMING_PAYLOAD_PREFIX)) {
            return null;
        }
        return BodyChecksumValidator.messageDigest(
                AWS_CONTENT_SHA256_HEADER,
                messageDigest("SHA-256"),
                decodeHexChecksum(AWS_CONTENT_SHA256_HEADER, normalized, 32)
        );
    }

    private void addMessageDigestChecksum(
            List<BodyChecksumValidator> validators,
            Map<String, String> checksumValues,
            HttpServletRequest request,
            String headerName,
            String algorithm,
            int expectedLength
    ) {
        String rawChecksum = request.getHeader(headerName);
        if (rawChecksum == null || rawChecksum.isBlank()) {
            return;
        }
        checksumValues.put(headerName, rawChecksum.trim());
        validators.add(BodyChecksumValidator.messageDigest(
                headerName,
                messageDigest(algorithm),
                decodeChecksum(headerName, rawChecksum, expectedLength)
        ));
    }

    private void addCrcChecksum(
            List<BodyChecksumValidator> validators,
            Map<String, String> checksumValues,
            HttpServletRequest request,
            String headerName,
            Checksum checksum,
            int expectedLength
    ) {
        String rawChecksum = request.getHeader(headerName);
        if (rawChecksum == null || rawChecksum.isBlank()) {
            return;
        }
        checksumValues.put(headerName, rawChecksum.trim());
        validators.add(BodyChecksumValidator.crc(
                headerName,
                checksum,
                decodeChecksum(headerName, rawChecksum, expectedLength)
        ));
    }

    private void addAutoChecksum(
            List<BodyChecksumValidator> validators,
            Map<String, String> checksumValues,
            String headerName
    ) {
        switch (headerName) {
            case S3ObjectHeaderEvaluator.AWS_CHECKSUM_SHA256_HEADER -> validators.add(
                    BodyChecksumValidator.autoMessageDigest(headerName, messageDigest("SHA-256"), 32, checksumValues));
            case S3ObjectHeaderEvaluator.AWS_CHECKSUM_SHA1_HEADER -> validators.add(
                    BodyChecksumValidator.autoMessageDigest(headerName, messageDigest("SHA-1"), 20, checksumValues));
            case S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC32_HEADER -> validators.add(
                    BodyChecksumValidator.autoCrc(headerName, new CRC32(), 4, checksumValues));
            case S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC32C_HEADER -> validators.add(
                    BodyChecksumValidator.autoCrc(headerName, new CRC32C(), 4, checksumValues));
            case S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC64NVME_HEADER -> validators.add(
                    BodyChecksumValidator.autoCrc(headerName, new Crc64NvmeChecksum(), Crc64NvmeChecksum.DIGEST_LENGTH_BYTES, checksumValues));
            default -> throw new ApiException(ApiErrorCode.INVALID_DIGEST, headerName + " is not supported.");
        }
    }

    private String requestedTrailerChecksumHeader(HttpServletRequest request, RequestBodyContent requestContent) {
        String rawTrailer = request.getHeader(AWS_TRAILER_HEADER);
        if (rawTrailer == null || rawTrailer.isBlank()) {
            return null;
        }
        if (requestContent.chunkedInputStream() == null) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "x-amz-trailer requires aws-chunked request body.");
        }
        List<String> checksumTrailers = new ArrayList<>();
        for (String token : rawTrailer.split(",")) {
            String name = token.trim().toLowerCase(Locale.ROOT);
            if (name.isBlank()) {
                continue;
            }
            if (isSupportedChecksumHeader(name)) {
                checksumTrailers.add(name);
            } else if (name.startsWith("x-amz-checksum-")) {
                throw new ApiException(ApiErrorCode.INVALID_DIGEST, name + " trailer is not supported.");
            }
        }
        if (checksumTrailers.size() > 1) {
            throw new ApiException(ApiErrorCode.INVALID_DIGEST, "Only one x-amz-checksum-* trailer is supported.");
        }
        return checksumTrailers.isEmpty() ? null : checksumTrailers.get(0);
    }

    private boolean isSupportedChecksumHeader(String headerName) {
        return S3ObjectHeaderEvaluator.AWS_CHECKSUM_SHA256_HEADER.equals(headerName)
                || S3ObjectHeaderEvaluator.AWS_CHECKSUM_SHA1_HEADER.equals(headerName)
                || S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC32_HEADER.equals(headerName)
                || S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC32C_HEADER.equals(headerName)
                || S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC64NVME_HEADER.equals(headerName);
    }

    private String checksumHeaderForAlgorithm(String algorithm) {
        return switch (algorithm == null ? "" : algorithm.trim().toUpperCase(Locale.ROOT)) {
            case "SHA256" -> S3ObjectHeaderEvaluator.AWS_CHECKSUM_SHA256_HEADER;
            case "SHA1" -> S3ObjectHeaderEvaluator.AWS_CHECKSUM_SHA1_HEADER;
            case "CRC32" -> S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC32_HEADER;
            case "CRC32C" -> S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC32C_HEADER;
            case "CRC64NVME" -> S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC64NVME_HEADER;
            default -> throw new ApiException(ApiErrorCode.VALIDATION_ERROR, AWS_SDK_CHECKSUM_ALGORITHM_HEADER + " is not supported.");
        };
    }

    private String normalizeChecksumHeaderName(String headerName) {
        return headerName == null ? "" : headerName.trim().toLowerCase(Locale.ROOT);
    }

    private void addTrailerChecksum(
            List<BodyChecksumValidator> validators,
            Map<String, String> checksumValues,
            AwsChunkedInputStream chunkedInputStream,
            String headerName
    ) {
        switch (headerName) {
            case S3ObjectHeaderEvaluator.AWS_CHECKSUM_SHA256_HEADER -> validators.add(BodyChecksumValidator.trailerMessageDigest(
                    headerName, messageDigest("SHA-256"), 32, chunkedInputStream, checksumValues));
            case S3ObjectHeaderEvaluator.AWS_CHECKSUM_SHA1_HEADER -> validators.add(BodyChecksumValidator.trailerMessageDigest(
                    headerName, messageDigest("SHA-1"), 20, chunkedInputStream, checksumValues));
            case S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC32_HEADER -> validators.add(BodyChecksumValidator.trailerCrc(
                    headerName, new CRC32(), 4, chunkedInputStream, checksumValues));
            case S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC32C_HEADER -> validators.add(BodyChecksumValidator.trailerCrc(
                    headerName, new CRC32C(), 4, chunkedInputStream, checksumValues));
            case S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC64NVME_HEADER -> validators.add(BodyChecksumValidator.trailerCrc(
                    headerName, new Crc64NvmeChecksum(), Crc64NvmeChecksum.DIGEST_LENGTH_BYTES, chunkedInputStream, checksumValues));
            default -> throw new ApiException(ApiErrorCode.INVALID_DIGEST, headerName + " trailer is not supported.");
        }
    }

    private static String sha256Hex(byte[] value) {
        return HexFormat.of().formatHex(messageDigest("SHA-256").digest(value));
    }

    private static byte[] hmacSha256(byte[] key, String value) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            return mac.doFinal(value.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException exception) {
            throw new ApiException(ApiErrorCode.INTERNAL_ERROR, "HMAC-SHA256 is unavailable.");
        }
    }

    private static byte[] decodeContentMd5(String expectedContentMd5) {
        if (expectedContentMd5 == null || expectedContentMd5.isBlank()) {
            return null;
        }
        byte[] decoded;
        try {
            decoded = Base64.getDecoder().decode(expectedContentMd5.trim());
        } catch (IllegalArgumentException exception) {
            throw new ApiException(ApiErrorCode.INVALID_DIGEST, "Content-MD5 must be a valid base64 MD5 digest.");
        }
        if (decoded.length != 16) {
            throw new ApiException(ApiErrorCode.INVALID_DIGEST, "Content-MD5 must be a 128-bit MD5 digest.");
        }
        return decoded;
    }

    private static byte[] decodeChecksum(String headerName, String rawChecksum, int expectedLength) {
        byte[] decoded;
        try {
            decoded = Base64.getDecoder().decode(rawChecksum.trim());
        } catch (IllegalArgumentException exception) {
            throw new ApiException(ApiErrorCode.INVALID_DIGEST, headerName + " must be a valid base64 checksum.");
        }
        if (decoded.length != expectedLength) {
            throw new ApiException(ApiErrorCode.INVALID_DIGEST, headerName + " has invalid checksum length.");
        }
        return decoded;
    }

    private static byte[] decodeHexChecksum(String headerName, String rawChecksum, int expectedLength) {
        if (rawChecksum.length() != expectedLength * 2) {
            throw new ApiException(ApiErrorCode.INVALID_DIGEST, headerName + " has invalid checksum length.");
        }
        try {
            return HexFormat.of().parseHex(rawChecksum);
        } catch (IllegalArgumentException exception) {
            throw new ApiException(ApiErrorCode.INVALID_DIGEST, headerName + " must be a valid hex checksum.");
        }
    }

    public record RequestBodyContent(InputStream inputStream, long contentLength, AwsChunkedInputStream chunkedInputStream) {
    }

    public record ChecksumValidation(
            List<BodyChecksumValidator> validators,
            ChecksumResponseHeader responseHeader,
            Map<String, String> values
    ) {
    }

    public record ChecksumResponseHeader(String name, Map<String, String> values) {

        static ChecksumResponseHeader empty() {
            return new ChecksumResponseHeader("", Map.of());
        }

        void apply(ResponseEntity.BodyBuilder builder) {
            String value = values.get(name);
            if (name != null && !name.isBlank() && value != null && !value.isBlank()) {
                builder.header(name, value);
            }
        }

        Map<String, String> asMap() {
            if (name == null || name.isBlank()) {
                return Map.of();
            }
            String value = values.get(name);
            return value == null || value.isBlank() ? Map.of() : Map.of(name, value);
        }
    }

    public static final class AwsChunkedInputStream extends InputStream {
        private final InputStream input;
        private final long expectedDecodedLength;
        private final boolean requireChunkSignature;
        private final S3SignatureV4Verifier.StreamingSignatureContext signatureContext;
        private byte[] chunk = new byte[0];
        private int offset;
        private boolean finished;
        private long decodedLength;
        private String previousSignature;
        private final Map<String, String> trailers = new LinkedHashMap<>();

        private AwsChunkedInputStream(
                InputStream input,
                long expectedDecodedLength,
                boolean requireChunkSignature,
                S3SignatureV4Verifier.StreamingSignatureContext signatureContext
        ) {
            this.input = input;
            this.expectedDecodedLength = expectedDecodedLength;
            this.requireChunkSignature = requireChunkSignature;
            this.signatureContext = signatureContext;
            this.previousSignature = signatureContext == null ? null : signatureContext.seedSignature();
        }

        @Override
        public int read() throws IOException {
            if (!ensureChunk()) {
                return -1;
            }
            return chunk[offset++] & 0xff;
        }

        @Override
        public int read(byte[] buffer, int bufferOffset, int length) throws IOException {
            if (buffer == null) {
                throw new NullPointerException("buffer");
            }
            if (bufferOffset < 0 || length < 0 || length > buffer.length - bufferOffset) {
                throw new IndexOutOfBoundsException();
            }
            if (length == 0) {
                return 0;
            }
            if (!ensureChunk()) {
                return -1;
            }
            int count = Math.min(length, chunk.length - offset);
            System.arraycopy(chunk, offset, buffer, bufferOffset, count);
            offset += count;
            return count;
        }

        @Override
        public void close() throws IOException {
            input.close();
        }

        private boolean ensureChunk() throws IOException {
            while (!finished && offset >= chunk.length) {
                readNextChunk();
            }
            return !finished || offset < chunk.length;
        }

        private void readNextChunk() throws IOException {
            String header = readAsciiLine();
            while (header != null && header.isEmpty()) {
                header = readAsciiLine();
            }
            if (header == null) {
                throw new IOException("Unexpected end of aws-chunked stream.");
            }
            String[] headerParts = header.split(";", -1);
            String rawSize = headerParts[0].trim();
            String declaredSignature = requireChunkSignature ? requireValidChunkSignature(headerParts) : null;
            long size;
            try {
                size = Long.parseLong(rawSize, 16);
            } catch (NumberFormatException exception) {
                throw new IOException("Invalid aws-chunked size.", exception);
            }
            if (size < 0 || size > Integer.MAX_VALUE) {
                throw new IOException("Unsupported aws-chunked size.");
            }
            if (decodedLength + size > expectedDecodedLength) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "aws-chunked decoded content length exceeded.");
            }
            if (size == 0) {
                verifyChunkSignature(declaredSignature, new byte[0]);
                drainTrailers();
                if (decodedLength != expectedDecodedLength) {
                    throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "aws-chunked decoded content length mismatch.");
                }
                chunk = new byte[0];
                offset = 0;
                finished = true;
                return;
            }
            chunk = input.readNBytes((int) size);
            if (chunk.length != size) {
                throw new IOException("Unexpected end of aws-chunked data.");
            }
            verifyChunkSignature(declaredSignature, chunk);
            decodedLength += chunk.length;
            consumeCrlf();
            offset = 0;
        }

        private String requireValidChunkSignature(String[] headerParts) {
            String signature = null;
            for (int i = 1; i < headerParts.length; i++) {
                String extension = headerParts[i].trim();
                int separator = extension.indexOf('=');
                if (separator <= 0) {
                    continue;
                }
                String name = extension.substring(0, separator).trim();
                if ("chunk-signature".equalsIgnoreCase(name)) {
                    signature = extension.substring(separator + 1).trim();
                    break;
                }
            }
            if (signature == null || !isLowerHex(signature)) {
                throw new ApiException(
                        ApiErrorCode.VALIDATION_ERROR,
                        "aws-chunked chunk-signature must be a 64-character lowercase hex value."
                );
            }
            return signature;
        }

        private void verifyChunkSignature(String declaredSignature, byte[] chunkData) {
            if (signatureContext == null) {
                return;
            }
            String stringToSign = signatureContext.algorithm() + "\n"
                    + signatureContext.requestDate() + "\n"
                    + signatureContext.credentialScope() + "\n"
                    + previousSignature + "\n"
                    + sha256Hex(new byte[0]) + "\n"
                    + sha256Hex(chunkData);
            String expectedSignature = HexFormat.of().formatHex(hmacSha256(signatureContext.signingKey(), stringToSign));
            if (!MessageDigest.isEqual(
                    expectedSignature.getBytes(StandardCharsets.UTF_8),
                    declaredSignature.getBytes(StandardCharsets.UTF_8)
            )) {
                throw new ApiException(ApiErrorCode.AUTHENTICATION_REQUIRED, "Invalid AWS SigV4 chunk signature.");
            }
            previousSignature = declaredSignature;
        }

        private boolean isLowerHex(String value) {
            if (value.length() != 64) {
                return false;
            }
            for (int i = 0; i < value.length(); i++) {
                char current = value.charAt(i);
                if (!((current >= '0' && current <= '9') || (current >= 'a' && current <= 'f'))) {
                    return false;
                }
            }
            return true;
        }

        private void drainTrailers() throws IOException {
            String line;
            do {
                line = readAsciiLine();
                if (line != null && !line.isEmpty()) {
                    int separator = line.indexOf(':');
                    if (separator <= 0) {
                        throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Invalid aws-chunked trailer header.");
                    }
                    trailers.put(
                            line.substring(0, separator).trim().toLowerCase(Locale.ROOT),
                            line.substring(separator + 1).trim()
                    );
                }
            } while (line != null && !line.isEmpty());
        }

        private String trailer(String headerName) {
            return trailers.get(headerName.toLowerCase(Locale.ROOT));
        }

        private void consumeCrlf() throws IOException {
            int first = input.read();
            if (first == '\n') {
                return;
            }
            if (first != '\r' || input.read() != '\n') {
                throw new IOException("Invalid aws-chunked chunk terminator.");
            }
        }

        private String readAsciiLine() throws IOException {
            StringBuilder line = new StringBuilder();
            while (true) {
                int value = input.read();
                if (value < 0) {
                    return line.isEmpty() ? null : line.toString();
                }
                if (value == '\n') {
                    return line.toString();
                }
                if (value != '\r') {
                    line.append((char) value);
                }
            }
        }
    }

    public static final class S3ChecksumValidatingInputStream extends FilterInputStream {
        private final long expectedLength;
        private final MessageDigest md5;
        private final byte[] expectedDigest;
        private final BodyChecksumValidator payloadHashValidator;
        private final List<BodyChecksumValidator> checksumValidators;
        private long bytesRead;
        private byte[] actualDigest;

        private S3ChecksumValidatingInputStream(
                InputStream content,
                long expectedLength,
                String expectedContentMd5,
                BodyChecksumValidator payloadHashValidator,
                List<BodyChecksumValidator> checksumValidators
        ) {
            super(content);
            this.expectedLength = expectedLength;
            this.md5 = messageDigest("MD5");
            this.expectedDigest = decodeContentMd5(expectedContentMd5);
            this.payloadHashValidator = payloadHashValidator;
            this.checksumValidators = checksumValidators;
        }

        @Override
        public int read() throws IOException {
            int value = super.read();
            if (value < 0) {
                finish();
                return value;
            }
            if (actualDigest == null) {
                md5.update((byte) value);
                if (payloadHashValidator != null) {
                    payloadHashValidator.update(value);
                }
                checksumValidators.forEach(validator -> validator.update(value));
                bytesRead++;
                finishIfTrailerChecksumReady();
            }
            return value;
        }

        @Override
        public int read(byte[] buffer, int offset, int length) throws IOException {
            int count = super.read(buffer, offset, length);
            if (count < 0) {
                finish();
                return count;
            }
            if (count > 0 && actualDigest == null) {
                md5.update(buffer, offset, count);
                if (payloadHashValidator != null) {
                    payloadHashValidator.update(buffer, offset, count);
                }
                checksumValidators.forEach(validator -> validator.update(buffer, offset, count));
                bytesRead += count;
                finishIfTrailerChecksumReady();
            }
            return count;
        }

        public void finish() {
            if (actualDigest != null) {
                return;
            }
            assertNoUnreadBody();
            if (expectedLength >= 0 && bytesRead != expectedLength) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Request body length does not match expected content length.");
            }
            actualDigest = md5.digest();
            if (expectedDigest != null && !MessageDigest.isEqual(expectedDigest, actualDigest)) {
                throw new ApiException(ApiErrorCode.BAD_DIGEST, "Content-MD5 does not match uploaded object body.");
            }
            if (payloadHashValidator != null) {
                payloadHashValidator.validate();
            }
            checksumValidators.forEach(BodyChecksumValidator::validate);
        }

        public String md5Hex() {
            finish();
            return HexFormat.of().formatHex(actualDigest);
        }

        private void finishIfTrailerChecksumReady() {
            if (expectedLength >= 0
                    && bytesRead == expectedLength
                    && checksumValidators.stream().anyMatch(BodyChecksumValidator::requiresTrailerFinish)) {
                finish();
            }
        }

        private void assertNoUnreadBody() {
            if (expectedLength < 0 || bytesRead != expectedLength) {
                return;
            }
            try {
                if (super.read() >= 0) {
                    throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Request body length does not match expected content length.");
                }
            } catch (IOException exception) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, exception.getMessage());
            }
        }
    }

    public static final class BodyChecksumValidator {
        private final String headerName;
        private final MessageDigest messageDigest;
        private final Checksum checksum;
        private final byte[] expectedDigest;
        private final int expectedLength;
        private final AwsChunkedInputStream trailerSource;
        private final Map<String, String> checksumValues;

        private BodyChecksumValidator(
                String headerName,
                MessageDigest messageDigest,
                Checksum checksum,
                byte[] expectedDigest,
                int expectedLength,
                AwsChunkedInputStream trailerSource,
                Map<String, String> checksumValues
        ) {
            this.headerName = headerName;
            this.messageDigest = messageDigest;
            this.checksum = checksum;
            this.expectedDigest = expectedDigest;
            this.expectedLength = expectedLength;
            this.trailerSource = trailerSource;
            this.checksumValues = checksumValues;
        }

        static BodyChecksumValidator messageDigest(String headerName, MessageDigest messageDigest, byte[] expectedDigest) {
            return new BodyChecksumValidator(headerName, messageDigest, null, expectedDigest, expectedDigest.length, null, null);
        }

        static BodyChecksumValidator crc(String headerName, Checksum checksum, byte[] expectedDigest) {
            return new BodyChecksumValidator(headerName, null, checksum, expectedDigest, expectedDigest.length, null, null);
        }

        static BodyChecksumValidator trailerMessageDigest(
                String headerName,
                MessageDigest messageDigest,
                int expectedLength,
                AwsChunkedInputStream trailerSource,
                Map<String, String> checksumValues
        ) {
            return new BodyChecksumValidator(headerName, messageDigest, null, null, expectedLength, trailerSource, checksumValues);
        }

        static BodyChecksumValidator trailerCrc(
                String headerName,
                Checksum checksum,
                int expectedLength,
                AwsChunkedInputStream trailerSource,
                Map<String, String> checksumValues
        ) {
            return new BodyChecksumValidator(headerName, null, checksum, null, expectedLength, trailerSource, checksumValues);
        }

        static BodyChecksumValidator autoMessageDigest(
                String headerName,
                MessageDigest messageDigest,
                int expectedLength,
                Map<String, String> checksumValues
        ) {
            return new BodyChecksumValidator(headerName, messageDigest, null, null, expectedLength, null, checksumValues);
        }

        static BodyChecksumValidator autoCrc(
                String headerName,
                Checksum checksum,
                int expectedLength,
                Map<String, String> checksumValues
        ) {
            return new BodyChecksumValidator(headerName, null, checksum, null, expectedLength, null, checksumValues);
        }

        private void update(int value) {
            if (messageDigest != null) {
                messageDigest.update((byte) value);
            } else {
                checksum.update(value);
            }
        }

        private void update(byte[] buffer, int offset, int length) {
            if (messageDigest != null) {
                messageDigest.update(buffer, offset, length);
            } else {
                checksum.update(buffer, offset, length);
            }
        }

        private void validate() {
            byte[] actualDigest = messageDigest != null
                    ? messageDigest.digest()
                    : checksumDigest(checksum.getValue(), expectedLength);
            if (expectedDigest == null && trailerSource == null) {
                if (checksumValues != null) {
                    checksumValues.put(headerName, Base64.getEncoder().encodeToString(actualDigest));
                }
                return;
            }
            byte[] expected = expectedDigest();
            if (!MessageDigest.isEqual(expected, actualDigest)) {
                throw new ApiException(ApiErrorCode.BAD_DIGEST, headerName + " does not match uploaded object body.");
            }
        }

        private boolean requiresTrailerFinish() {
            return trailerSource != null;
        }

        private byte[] expectedDigest() {
            if (expectedDigest != null) {
                return expectedDigest;
            }
            if (trailerSource == null) {
                throw new ApiException(ApiErrorCode.INVALID_DIGEST, headerName + " checksum is unavailable.");
            }
            String rawChecksum = trailerSource.trailer(headerName);
            if (rawChecksum == null || rawChecksum.isBlank()) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, headerName + " trailer is required.");
            }
            if (checksumValues != null) {
                checksumValues.put(headerName, rawChecksum.trim());
            }
            return decodeChecksum(headerName, rawChecksum, expectedLength);
        }

        static byte[] checksumDigest(long value, int length) {
            return length == 8 ? longDigest(value) : intDigest(value);
        }

        private static byte[] intDigest(long value) {
            long normalized = value & 0xffffffffL;
            return new byte[]{
                    (byte) (normalized >>> 24),
                    (byte) (normalized >>> 16),
                    (byte) (normalized >>> 8),
                    (byte) normalized
            };
        }

        private static byte[] longDigest(long value) {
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
    }
}
