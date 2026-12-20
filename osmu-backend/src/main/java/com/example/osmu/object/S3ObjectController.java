package com.example.osmu.object;

import com.example.osmu.audit.AuditLogService;
import com.example.osmu.auth.AuthenticatedUser;
import com.example.osmu.bucket.S3RequestAuthService;
import com.example.osmu.common.error.ApiErrorCode;
import com.example.osmu.common.error.ApiException;
import com.example.osmu.common.error.S3ErrorCodeMapper;
import com.example.osmu.monitoring.DataFlowMonitoringService;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.io.InputStream;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

/**
 * S3-compatible HTTP object, bucket-listing, tagging, copy, and multipart upload controller.
 */
@RestController
@RequestMapping({"/api/s3/{bucketName}", "/{bucketName}"})
public class S3ObjectController {

    private static final String OSMU_MULTIPART_SIZE_HEADER = "X-OSMU-Multipart-Size-Bytes";
    private static final String AWS_META_OSMU_SIZE_HEADER = "x-amz-meta-osmu-size-bytes";
    private static final String OSMU_MULTIPART_PART_SIZE_HEADER = "X-OSMU-Multipart-Part-Size-Bytes";
    private static final String AWS_META_OSMU_PART_SIZE_HEADER = "x-amz-meta-osmu-part-size-bytes";
    private static final String OSMU_MULTIPART_EXPIRES_HEADER = "X-OSMU-Multipart-Expires-In-Seconds";

    private final ObjectService objectService;
    private final S3RequestAuthService s3RequestAuthService;
    private final AuditLogService auditLogService;
    private final DataFlowMonitoringService dataFlowMonitoringService;
    private final S3ObjectXmlCodec xmlCodec;
    private final S3ObjectHeaderEvaluator headerEvaluator;
    private final S3ObjectPayloadProcessor payloadProcessor;

    public S3ObjectController(
            ObjectService objectService,
            S3RequestAuthService s3RequestAuthService,
            AuditLogService auditLogService,
            DataFlowMonitoringService dataFlowMonitoringService
    ) {
        this(
                objectService,
                s3RequestAuthService,
                auditLogService,
                dataFlowMonitoringService,
                new S3ObjectXmlCodec(),
                new S3ObjectHeaderEvaluator(),
                new S3ObjectPayloadProcessor(new S3ObjectHeaderEvaluator())
        );
    }

    @Autowired
    public S3ObjectController(
            ObjectService objectService,
            S3RequestAuthService s3RequestAuthService,
            AuditLogService auditLogService,
            DataFlowMonitoringService dataFlowMonitoringService,
            S3ObjectXmlCodec xmlCodec,
            S3ObjectHeaderEvaluator headerEvaluator,
            S3ObjectPayloadProcessor payloadProcessor
    ) {
        this.objectService = objectService;
        this.s3RequestAuthService = s3RequestAuthService;
        this.auditLogService = auditLogService;
        this.dataFlowMonitoringService = dataFlowMonitoringService;
        this.xmlCodec = xmlCodec;
        this.headerEvaluator = headerEvaluator;
        this.payloadProcessor = payloadProcessor;
    }

    @GetMapping(value = {"", "/"}, params = "list-type=2", produces = MediaType.APPLICATION_XML_VALUE)
    public ResponseEntity<String> listObjectsV2(
            @PathVariable("bucketName") String bucketName,
            @RequestParam(name = "prefix", required = false) String prefix,
            @RequestParam(name = "delimiter", required = false) String delimiter,
            @RequestParam(name = "max-keys", required = false) Integer maxKeys,
            @RequestParam(name = "continuation-token", required = false) String continuationToken,
            @RequestParam(name = "encoding-type", required = false) String encodingType,
            @RequestParam(name = "fetch-owner", required = false) String fetchOwner,
            HttpServletRequest request
    ) {
        AuthenticatedUser user = s3RequestAuthService.currentUser(request, bucketName, "READ");
        int normalizedMaxKeys = headerEvaluator.normalizeMaxKeys(maxKeys);
        boolean urlEncode = headerEvaluator.useUrlEncoding(encodingType);
        boolean includeOwner = headerEvaluator.useFetchOwner(fetchOwner);
        StoredObjectPage page = objectService.list(
                bucketName,
                prefix,
                delimiter,
                "",
                null,
                continuationToken,
                normalizedMaxKeys,
                user
        );
        auditLogService.record("S3_OBJECT_LIST", user.loginId(), "BUCKET", bucketName, "SUCCESS", "S3-style object list read", request);
        dataFlowMonitoringService.recordList(bucketName, user.loginId(), "S3");
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_XML)
                .body(xmlCodec.listObjectsXml(bucketName, prefix, delimiter, continuationToken, normalizedMaxKeys, urlEncode, includeOwner, user, page));
    }

    @GetMapping(value = {"", "/"}, params = {"!list-type", "!uploads", "!location", "!lifecycle", "!delete", "!tagging"}, produces = MediaType.APPLICATION_XML_VALUE)
    public ResponseEntity<String> listObjectsV1(
            @PathVariable("bucketName") String bucketName,
            @RequestParam(name = "prefix", required = false) String prefix,
            @RequestParam(name = "delimiter", required = false) String delimiter,
            @RequestParam(name = "max-keys", required = false) Integer maxKeys,
            @RequestParam(name = "marker", required = false) String marker,
            @RequestParam(name = "encoding-type", required = false) String encodingType,
            @RequestParam(name = "fetch-owner", required = false) String fetchOwner,
            HttpServletRequest request
    ) {
        AuthenticatedUser user = s3RequestAuthService.currentUser(request, bucketName, "READ");
        int normalizedMaxKeys = headerEvaluator.normalizeMaxKeys(maxKeys);
        boolean urlEncode = headerEvaluator.useUrlEncoding(encodingType);
        boolean includeOwner = headerEvaluator.useFetchOwner(fetchOwner);
        StoredObjectPage page = objectService.list(
                bucketName,
                prefix,
                delimiter,
                "",
                null,
                marker,
                normalizedMaxKeys,
                user
        );
        auditLogService.record("S3_OBJECT_LIST", user.loginId(), "BUCKET", bucketName, "SUCCESS", "S3-style object list read", request);
        dataFlowMonitoringService.recordList(bucketName, user.loginId(), "S3");
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_XML)
                .body(xmlCodec.listObjectsV1Xml(bucketName, prefix, delimiter, marker, normalizedMaxKeys, urlEncode, includeOwner, user, page));
    }

    @GetMapping(value = {"", "/"}, params = "uploads", produces = MediaType.APPLICATION_XML_VALUE)
    public ResponseEntity<String> listMultipartUploads(
            @PathVariable("bucketName") String bucketName,
            @RequestParam(name = "prefix", required = false) String prefix,
            @RequestParam(name = "key-marker", required = false) String keyMarker,
            @RequestParam(name = "upload-id-marker", required = false) String uploadIdMarker,
            @RequestParam(name = "max-uploads", required = false) Integer maxUploads,
            HttpServletRequest request
    ) {
        AuthenticatedUser user = s3RequestAuthService.currentUser(request, bucketName, "WRITE");
        MultipartUploadListResponse response = objectService.listActiveMultipartUploads(
                bucketName,
                prefix,
                keyMarker,
                uploadIdMarker,
                headerEvaluator.normalizeMaxUploads(maxUploads),
                user
        );
        auditLogService.record("S3_OBJECT_MULTIPART_UPLOADS_LIST", user.loginId(), "BUCKET", response.bucketName(), "SUCCESS", "S3-style multipart uploads listed", request);
        dataFlowMonitoringService.recordList(bucketName, user.loginId(), "S3");
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_XML)
                .body(xmlCodec.listMultipartUploadsXml(response));
    }

    @GetMapping(value = "/{*objectKey}", params = "tagging", produces = MediaType.APPLICATION_XML_VALUE)
    public ResponseEntity<String> getObjectTagging(
            @PathVariable("bucketName") String bucketName,
            @PathVariable("objectKey") String objectKey,
            HttpServletRequest request
    ) {
        AuthenticatedUser user = s3RequestAuthService.currentUser(request, bucketName, "READ");
        ObjectMetadataDetail metadata = objectService.metadata(bucketName, objectKey, user);
        auditLogService.record("S3_OBJECT_TAGGING_GET", user.loginId(), "OBJECT", bucketName + "/" + metadata.key(), "SUCCESS", "S3-style object tags read", request);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_XML)
                .body(xmlCodec.taggingXml(metadata.tags()));
    }

    @PutMapping(value = "/{*objectKey}", params = "tagging", consumes = {MediaType.APPLICATION_XML_VALUE, MediaType.TEXT_XML_VALUE})
    public ResponseEntity<Void> putObjectTagging(
            @PathVariable("bucketName") String bucketName,
            @PathVariable("objectKey") String objectKey,
            HttpServletRequest request
    ) throws IOException {
        AuthenticatedUser user = s3RequestAuthService.currentUser(request, bucketName, "WRITE");
        StoredObjectRecord object = objectService.updateTags(
                bucketName,
                objectKey,
                xmlCodec.tagsFromTaggingXml(payloadProcessor.requestBody(request, false)),
                user
        );
        auditLogService.record("S3_OBJECT_TAGGING_PUT", user.loginId(), "OBJECT", bucketName + "/" + object.key(), "SUCCESS", "S3-style object tags updated", request);
        return ResponseEntity.ok()
                .header("x-amz-tagging-count", String.valueOf(object.tags().size()))
                .build();
    }

    @DeleteMapping(value = "/{*objectKey}", params = "tagging")
    public ResponseEntity<Void> deleteObjectTagging(
            @PathVariable("bucketName") String bucketName,
            @PathVariable("objectKey") String objectKey,
            HttpServletRequest request
    ) {
        AuthenticatedUser user = s3RequestAuthService.currentUser(request, bucketName, "WRITE");
        StoredObjectRecord object = objectService.updateTags(bucketName, objectKey, "", user);
        auditLogService.record("S3_OBJECT_TAGGING_DELETE", user.loginId(), "OBJECT", bucketName + "/" + object.key(), "SUCCESS", "S3-style object tags deleted", request);
        return ResponseEntity.noContent().build();
    }

    @PostMapping(value = {"", "/"}, params = "delete", consumes = MediaType.ALL_VALUE, produces = MediaType.APPLICATION_XML_VALUE)
    public ResponseEntity<String> deleteObjects(
            @PathVariable("bucketName") String bucketName,
            HttpServletRequest request
    ) throws IOException {
        AuthenticatedUser user = s3RequestAuthService.currentUser(request, bucketName, "DELETE");
        S3ObjectXmlCodec.DeleteObjectsRequest deleteRequest =
                xmlCodec.deleteObjectsFromXml(payloadProcessor.requestBody(request, true));
        List<String> deletedKeys = new ArrayList<>();
        List<S3ObjectXmlCodec.DeleteObjectError> errors = new ArrayList<>();
        for (String objectKey : deleteRequest.keys()) {
            try {
                StoredObjectRecord object = objectService.delete(bucketName, objectKey, user);
                deletedKeys.add(object.key());
            } catch (ApiException exception) {
                if (exception.code() != ApiErrorCode.NOT_FOUND || !exception.getMessage().toLowerCase().contains("object")) {
                    String code = S3ErrorCodeMapper.codeFor(exception.code(), exception.getMessage());
                    errors.add(new S3ObjectXmlCodec.DeleteObjectError(
                            objectKey,
                            code,
                            S3ErrorCodeMapper.messageFor(code, exception.getMessage())
                    ));
                    continue;
                }
                deletedKeys.add(objectKey);
            }
        }
        auditLogService.record("S3_OBJECT_DELETE_MULTI", user.loginId(), "BUCKET", bucketName, "SUCCESS", "S3-style multi-object delete", request);
        deletedKeys.forEach(key -> dataFlowMonitoringService.recordDelete(bucketName, key, user.loginId(), "S3"));
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_XML)
                .body(xmlCodec.deleteResultXml(deleteRequest.quiet() ? List.of() : deletedKeys, errors));
    }

    @PostMapping(value = "/{*objectKey}", params = "uploads", produces = MediaType.APPLICATION_XML_VALUE)
    public ResponseEntity<String> createMultipartUpload(
            @PathVariable("bucketName") String bucketName,
            @PathVariable("objectKey") String objectKey,
            HttpServletRequest request
    ) {
        AuthenticatedUser user = s3RequestAuthService.currentUser(request, bucketName, "WRITE");
        headerEvaluator.validateMultipartInitiateUnsupportedControls(request);
        String checksumAlgorithm = headerEvaluator.multipartInitiateChecksumAlgorithm(request);
        String checksumType = headerEvaluator.multipartInitiateChecksumType(request, checksumAlgorithm);
        MultipartUploadCreateResponse response = objectService.createS3MultipartUpload(
                bucketName,
                new MultipartUploadCreateRequest(
                        objectKey,
                        headerEvaluator.contentType(request),
                        headerEvaluator.optionalLongHeader(request, OSMU_MULTIPART_SIZE_HEADER, AWS_META_OSMU_SIZE_HEADER),
                        headerEvaluator.optionalLongHeader(request, OSMU_MULTIPART_PART_SIZE_HEADER, AWS_META_OSMU_PART_SIZE_HEADER),
                        headerEvaluator.optionalIntHeader(request, OSMU_MULTIPART_EXPIRES_HEADER),
                        headerEvaluator.tags(request),
                        checksumAlgorithm,
                        checksumType
                ),
                user
        );
        auditLogService.record("S3_OBJECT_MULTIPART_CREATE", user.loginId(), "OBJECT", bucketName + "/" + response.key(), "SUCCESS", "S3-style multipart upload created", request);
        ResponseEntity.BodyBuilder builder = ResponseEntity.ok().contentType(MediaType.APPLICATION_XML);
        if (!checksumAlgorithm.isBlank()) {
            builder.header(S3ObjectHeaderEvaluator.AWS_CHECKSUM_ALGORITHM_HEADER, checksumAlgorithm);
        }
        if (!checksumType.isBlank()) {
            builder.header(S3ObjectHeaderEvaluator.AWS_CHECKSUM_TYPE_HEADER, checksumType);
        }
        return builder.body(xmlCodec.initiateMultipartUploadResultXml(bucketName, response.key(), response.uploadId()));
    }

    @PutMapping(value = "/{*objectKey}", params = {"partNumber", "uploadId"}, consumes = MediaType.ALL_VALUE)
    public ResponseEntity<Void> uploadMultipartPart(
            @PathVariable("bucketName") String bucketName,
            @PathVariable("objectKey") String objectKey,
            @RequestParam("partNumber") int partNumber,
            @RequestParam("uploadId") String uploadId,
            HttpServletRequest request
    ) throws IOException {
        AuthenticatedUser user = s3RequestAuthService.currentUser(request, bucketName, "WRITE");
        S3ObjectPayloadProcessor.RequestBodyContent requestContent =
                payloadProcessor.requestBodyContent(request, "multipart part upload");
        String initiatedChecksumHeader =
                objectService.multipartUploadPartChecksumHeader(bucketName, objectKey, uploadId, user);
        String sdkChecksumHeader = payloadProcessor.sdkChecksumHeader(request);
        S3ObjectPayloadProcessor.ChecksumValidation checksumValidation = payloadProcessor.requestBodyChecksumValidation(
                request,
                requestContent,
                payloadProcessor.uploadPartAutoChecksumHeader(initiatedChecksumHeader, sdkChecksumHeader)
        );
        payloadProcessor.validateSdkChecksumHeaderMatchesPayloadHeader(
                sdkChecksumHeader,
                checksumValidation.responseHeader().name()
        );
        payloadProcessor.validateUploadPartChecksumHeaderMatchesInitiate(
                initiatedChecksumHeader,
                checksumValidation.responseHeader().name()
        );
        MultipartUploadUploadedPart part;
        try (S3ObjectPayloadProcessor.S3ChecksumValidatingInputStream content =
                     payloadProcessor.validatingInputStream(request, requestContent, checksumValidation)) {
            part = objectService.uploadMultipartPart(
                    bucketName,
                    objectKey,
                    uploadId,
                    partNumber,
                    content,
                    requestContent.contentLength(),
                    user
            );
            content.finish();
            objectService.recordMultipartUploadPartChecksums(
                    bucketName,
                    objectKey,
                    uploadId,
                    partNumber,
                    checksumValidation.values(),
                    user
            );
        }
        auditLogService.record("S3_OBJECT_MULTIPART_PART_PUT", user.loginId(), "OBJECT", bucketName + "/" + objectKey, "SUCCESS", "S3-style multipart part uploaded", request);
        ResponseEntity.BodyBuilder builder = ResponseEntity.ok();
        if (part.etag() != null && !part.etag().isBlank()) {
            builder.eTag(S3ObjectHeaderEvaluator.quoted(S3ObjectHeaderEvaluator.unquote(part.etag())));
        }
        checksumValidation.responseHeader().apply(builder);
        return builder.build();
    }

    @GetMapping(value = "/{*objectKey}", params = "uploadId", produces = MediaType.APPLICATION_XML_VALUE)
    public ResponseEntity<String> listMultipartUploadParts(
            @PathVariable("bucketName") String bucketName,
            @PathVariable("objectKey") String objectKey,
            @RequestParam("uploadId") String uploadId,
            @RequestParam(name = "max-parts", required = false) Integer maxParts,
            @RequestParam(name = "part-number-marker", required = false) Integer partNumberMarker,
            HttpServletRequest request
    ) {
        AuthenticatedUser user = s3RequestAuthService.currentUser(request, bucketName, "WRITE");
        int normalizedMaxParts = headerEvaluator.normalizeMaxParts(maxParts);
        int normalizedPartNumberMarker = headerEvaluator.normalizePartNumberMarker(partNumberMarker);
        MultipartUploadPartsResponse response = objectService.listMultipartUploadParts(
                bucketName,
                new MultipartUploadPartsRequest(uploadId, objectKey),
                user
        );
        S3ObjectXmlCodec.MultipartUploadPartsPage page = xmlCodec.multipartUploadPartsPage(
                response,
                normalizedMaxParts,
                normalizedPartNumberMarker
        );
        auditLogService.record("S3_OBJECT_MULTIPART_PARTS_LIST", user.loginId(), "OBJECT", bucketName + "/" + response.key(), "SUCCESS", "S3-style multipart parts listed", request);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_XML)
                .body(xmlCodec.listMultipartUploadPartsXml(bucketName, response, page));
    }

    @PostMapping(value = "/{*objectKey}", params = "uploadId", consumes = {MediaType.APPLICATION_XML_VALUE, MediaType.TEXT_XML_VALUE}, produces = MediaType.APPLICATION_XML_VALUE)
    public ResponseEntity<String> completeMultipartUpload(
            @PathVariable("bucketName") String bucketName,
            @PathVariable("objectKey") String objectKey,
            @RequestParam("uploadId") String uploadId,
            HttpServletRequest request
    ) throws IOException {
        AuthenticatedUser user = s3RequestAuthService.currentUser(request, bucketName, "WRITE");
        headerEvaluator.validateMultipartCompleteUnsupportedControls(request);
        headerEvaluator.assertCopyTargetPreconditions(request, bucketName, objectKey, user, objectService);
        S3ObjectPayloadProcessor.ChecksumResponseHeader checksumResponseHeader = payloadProcessor.checksumResponseHeader(request);
        List<CompletedMultipartUploadPart> completedParts =
                xmlCodec.completedPartsFromXml(payloadProcessor.requestBody(request, false));
        String checksumType = payloadProcessor.multipartChecksumType(request);
        Long expectedObjectSize = payloadProcessor.multipartObjectSize(request);
        String initiatedChecksumType =
                objectService.multipartUploadChecksumType(bucketName, uploadId, objectKey, user);
        StoredObjectRecord object = objectService.completeMultipartUpload(
                bucketName,
                new MultipartUploadCompleteRequest(uploadId, objectKey, completedParts),
                user,
                checksumResponseHeader.asMap(),
                expectedObjectSize,
                checksumType
        );
        auditLogService.record("S3_OBJECT_MULTIPART_COMPLETE", user.loginId(), "OBJECT", bucketName + "/" + object.key(), "SUCCESS", "S3-style multipart upload completed", request);
        dataFlowMonitoringService.recordUpload(bucketName, object.key(), object.sizeBytes(), user.loginId(), "S3");
        ResponseEntity.BodyBuilder builder = ResponseEntity.ok().contentType(MediaType.APPLICATION_XML);
        if (!object.etag().isBlank()) {
            builder.eTag(S3ObjectHeaderEvaluator.quoted(object.etag()));
        }
        object.checksums().forEach(builder::header);
        String responseChecksumType = payloadProcessor.responseChecksumType(
                checksumType,
                initiatedChecksumType,
                checksumResponseHeader,
                object
        );
        return builder.body(xmlCodec.completeMultipartUploadResultXml(bucketName, object, responseChecksumType));
    }

    @DeleteMapping(value = "/{*objectKey}", params = "uploadId")
    public ResponseEntity<Void> abortMultipartUpload(
            @PathVariable("bucketName") String bucketName,
            @PathVariable("objectKey") String objectKey,
            @RequestParam("uploadId") String uploadId,
            HttpServletRequest request
    ) {
        AuthenticatedUser user = s3RequestAuthService.currentUser(request, bucketName, "WRITE");
        objectService.abortMultipartUpload(bucketName, new MultipartUploadAbortRequest(uploadId, objectKey), user);
        auditLogService.record("S3_OBJECT_MULTIPART_ABORT", user.loginId(), "OBJECT", bucketName + "/" + objectKey, "SUCCESS", "S3-style multipart upload aborted", request);
        dataFlowMonitoringService.recordCancel("upload", bucketName, objectKey, user.loginId(), "S3");
        return ResponseEntity.noContent().build();
    }

    @PutMapping(value = "/{*objectKey}", params = {"!tagging", "!partNumber", "!uploadId"}, consumes = MediaType.ALL_VALUE)
    public ResponseEntity<?> putObject(
            @PathVariable("bucketName") String bucketName,
            @PathVariable("objectKey") String objectKey,
            HttpServletRequest request
    ) throws IOException {
        String copySourceHeader = request.getHeader("x-amz-copy-source");
        if (copySourceHeader != null && !copySourceHeader.isBlank()) {
            return copyObject(bucketName, objectKey, copySourceHeader, request);
        }
        AuthenticatedUser user = s3RequestAuthService.currentUser(request, bucketName, "WRITE");
        headerEvaluator.assertCopyTargetPreconditions(request, bucketName, objectKey, user, objectService);
        S3ObjectPayloadProcessor.RequestBodyContent requestContent =
                payloadProcessor.requestBodyContent(request, "S3 object upload");
        String sdkChecksumHeader = payloadProcessor.sdkChecksumHeader(request);
        S3ObjectPayloadProcessor.ChecksumValidation checksumValidation =
                payloadProcessor.requestBodyChecksumValidation(request, requestContent, sdkChecksumHeader);
        payloadProcessor.validateSdkChecksumHeaderMatchesPayloadHeader(
                sdkChecksumHeader,
                checksumValidation.responseHeader().name()
        );
        try (S3ObjectPayloadProcessor.S3ChecksumValidatingInputStream content =
                     payloadProcessor.validatingInputStream(request, requestContent, checksumValidation)) {
            StoredObjectRecord object = objectService.upload(
                    bucketName,
                    objectKey,
                    headerEvaluator.tags(request),
                    content,
                    requestContent.contentLength(),
                    headerEvaluator.contentType(request),
                    user,
                    checksumValidation.values(),
                    headerEvaluator.userMetadata(request)
            );
            content.finish();
            String calculatedMd5 = content.md5Hex();
            auditLogService.record("S3_OBJECT_PUT", user.loginId(), "OBJECT", bucketName + "/" + object.key(), "SUCCESS", "S3-style object uploaded", request);
            dataFlowMonitoringService.recordUpload(bucketName, object.key(), object.sizeBytes(), user.loginId(), "S3");
            ResponseEntity.BodyBuilder builder = ResponseEntity.ok()
                    .eTag(S3ObjectHeaderEvaluator.quoted(object.etag().isBlank() ? calculatedMd5 : object.etag()))
                    .header("x-amz-tagging-count", String.valueOf(object.tags().size()));
            checksumValidation.responseHeader().apply(builder);
            return builder.build();
        } catch (IOException | RuntimeException exception) {
            dataFlowMonitoringService.recordFailure("upload", bucketName, objectKey, user.loginId(), exception.getMessage(), "S3");
            throw exception;
        }
    }

    @GetMapping(value = "/{*objectKey}", params = {"!tagging", "!uploadId"})
    public ResponseEntity<StreamingResponseBody> getObject(
            @PathVariable("bucketName") String bucketName,
            @PathVariable("objectKey") String objectKey,
            HttpServletRequest request
    ) {
        AuthenticatedUser user = s3RequestAuthService.currentUser(request, bucketName, "READ");
        StoredObjectStream object = objectService.downloadStream(bucketName, objectKey, user);
        auditLogService.record("S3_OBJECT_GET", user.loginId(), "OBJECT", bucketName + "/" + object.metadata().key(), "SUCCESS", "S3-style object download started", request);
        ResponseEntity<StreamingResponseBody> conditionalResponse = headerEvaluator.conditionalGetResponse(request, object);
        if (conditionalResponse != null) {
            payloadProcessor.closeQuietly(object.content());
            return conditionalResponse;
        }
        S3ObjectHeaderEvaluator.ByteRange range = headerEvaluator.byteRange(request, object.metadata());
        long responseBytes = range == null ? object.metadata().sizeBytes() : range.length();
        dataFlowMonitoringService.recordDownload(bucketName, object.metadata().key(), responseBytes, user.loginId(), "S3");
        StreamingResponseBody body = outputStream -> {
            try (InputStream inputStream = object.content()) {
                if (range == null) {
                    inputStream.transferTo(outputStream);
                } else {
                    payloadProcessor.skipFully(inputStream, range.start());
                    payloadProcessor.transferRange(inputStream, outputStream, range.length());
                }
            } catch (IOException | RuntimeException exception) {
                dataFlowMonitoringService.recordFailure("download", bucketName, object.metadata().key(), user.loginId(), exception.getMessage(), "S3");
                throw exception;
            }
        };
        if (range != null) {
            return headerEvaluator.objectHeaders(ResponseEntity.status(206), object.metadata())
                    .contentLength(range.length())
                    .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                    .header(HttpHeaders.CONTENT_RANGE, "bytes %d-%d/%d".formatted(
                            range.start(),
                            range.end(),
                            object.metadata().sizeBytes()
                    ))
                    .body(body);
        }
        return headerEvaluator.objectHeaders(ResponseEntity.ok(), object.metadata()).body(body);
    }

    @RequestMapping(value = "/{*objectKey}", params = "!tagging", method = RequestMethod.HEAD)
    public ResponseEntity<Void> headObject(
            @PathVariable("bucketName") String bucketName,
            @PathVariable("objectKey") String objectKey,
            HttpServletRequest request
    ) {
        AuthenticatedUser user = s3RequestAuthService.currentUser(request, bucketName, "READ");
        ObjectMetadataDetail metadata = objectService.metadata(bucketName, objectKey, user);
        auditLogService.record("S3_OBJECT_HEAD", user.loginId(), "OBJECT", bucketName + "/" + metadata.key(), "SUCCESS", "S3-style object metadata read", request);
        ResponseEntity<Void> conditionalResponse = headerEvaluator.conditionalHeadResponse(request, metadata);
        if (conditionalResponse != null) {
            return conditionalResponse;
        }
        ResponseEntity.BodyBuilder builder = ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(metadata.contentType()))
                .contentLength(metadata.sizeBytes())
                .lastModified(metadata.lastModifiedAt().toInstant().toEpochMilli())
                .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                .header("x-amz-tagging-count", String.valueOf(metadata.tags().size()));
        if (!metadata.etag().isBlank()) {
            builder.eTag(S3ObjectHeaderEvaluator.quoted(metadata.etag()));
        }
        metadata.checksums().forEach(builder::header);
        headerEvaluator.applyUserMetadataHeaders(builder, metadata.userMetadata());
        return builder.build();
    }

    @DeleteMapping(value = "/{*objectKey}", params = {"!tagging", "!uploadId"})
    public ResponseEntity<Void> deleteObject(
            @PathVariable("bucketName") String bucketName,
            @PathVariable("objectKey") String objectKey,
            HttpServletRequest request
    ) {
        AuthenticatedUser user = s3RequestAuthService.currentUser(request, bucketName, "DELETE");
        StoredObjectRecord object = objectService.delete(bucketName, objectKey, user);
        auditLogService.record("S3_OBJECT_DELETE", user.loginId(), "OBJECT", bucketName + "/" + object.key(), "SUCCESS", "S3-style object moved to trash", request);
        dataFlowMonitoringService.recordDelete(bucketName, object.key(), user.loginId(), "S3");
        return ResponseEntity.noContent().build();
    }

    private ResponseEntity<String> copyObject(
            String targetBucketName,
            String targetObjectKey,
            String copySourceHeader,
            HttpServletRequest request
    ) throws IOException {
        S3ObjectHeaderEvaluator.CopySource copySource = headerEvaluator.copySource(copySourceHeader);
        AuthenticatedUser user = s3RequestAuthService.currentUser(request, targetBucketName, "WRITE");
        s3RequestAuthService.currentUser(request, copySource.bucketName(), "READ");
        headerEvaluator.assertCopyTargetPreconditions(request, targetBucketName, targetObjectKey, user, objectService);
        String checksumHeaderName = headerEvaluator.copyObjectChecksumHeader(request);
        String metadataDirective = headerEvaluator.copyDirective(
                request.getHeader(S3ObjectHeaderEvaluator.AWS_METADATA_DIRECTIVE_HEADER),
                S3ObjectHeaderEvaluator.AWS_METADATA_DIRECTIVE_HEADER
        );
        String taggingDirective = headerEvaluator.copyDirective(
                request.getHeader(S3ObjectHeaderEvaluator.AWS_TAGGING_DIRECTIVE_HEADER),
                S3ObjectHeaderEvaluator.AWS_TAGGING_DIRECTIVE_HEADER
        );
        StoredObjectStream sourceObject = headerEvaluator.copySourceObject(copySource, user, objectService);
        String copyTags = "REPLACE".equals(taggingDirective)
                ? headerEvaluator.tags(request)
                : headerEvaluator.tagsHeader(sourceObject.metadata());
        String copyContentType = "REPLACE".equals(metadataDirective)
                ? headerEvaluator.contentType(request)
                : sourceObject.metadata().contentType();
        Map<String, String> copyUserMetadata = "REPLACE".equals(metadataDirective)
                ? headerEvaluator.userMetadata(request)
                : sourceObject.metadata().userMetadata();
        MessageDigest md5 = S3ObjectPayloadProcessor.messageDigest("MD5");
        StoredObjectRecord copiedObject;
        try (InputStream sourceContent = sourceObject.content()) {
            headerEvaluator.assertCopySourcePreconditions(request, sourceObject.metadata());
            Map<String, String> copyChecksums = checksumHeaderName == null
                    ? sourceObject.metadata().checksums()
                    : Map.of(checksumHeaderName, payloadProcessor.copyObjectChecksum(copySource, user, checksumHeaderName, objectService));
            try (DigestInputStream content = new DigestInputStream(sourceContent, md5)) {
                copiedObject = objectService.upload(
                        targetBucketName,
                        targetObjectKey,
                        copyTags,
                        content,
                        sourceObject.metadata().sizeBytes(),
                        copyContentType,
                        user,
                        copyChecksums,
                        copyUserMetadata
                );
            }
        }
        String etag = HexFormat.of().formatHex(md5.digest());
        auditLogService.record("S3_OBJECT_COPY", user.loginId(), "OBJECT", targetBucketName + "/" + copiedObject.key(), "SUCCESS", "S3-style object copied", request);
        dataFlowMonitoringService.recordCopy(targetBucketName, copiedObject.key(), copiedObject.sizeBytes(), user.loginId(), "S3-COPY");
        ResponseEntity.BodyBuilder builder = ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_XML)
                .eTag(S3ObjectHeaderEvaluator.quoted(etag));
        copiedObject.checksums().forEach(builder::header);
        return builder.body(xmlCodec.copyObjectResultXml(copiedObject, etag));
    }
}
