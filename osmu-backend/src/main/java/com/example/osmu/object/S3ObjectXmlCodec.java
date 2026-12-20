package com.example.osmu.object;

import com.example.osmu.auth.AuthenticatedUser;
import com.example.osmu.common.error.ApiErrorCode;
import com.example.osmu.common.error.ApiException;
import java.io.IOException;
import java.io.StringReader;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.parsers.ParserConfigurationException;
import javax.xml.stream.XMLOutputFactory;
import javax.xml.stream.XMLStreamException;
import javax.xml.stream.XMLStreamWriter;
import org.springframework.stereotype.Component;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;
import org.xml.sax.InputSource;
import org.xml.sax.SAXException;

/**
 * S3 XML request parser and response serializer for S3ObjectController.
 */
@Component
public class S3ObjectXmlCodec {

    private static final String S3_XML_NS = "http://s3.amazonaws.com/doc/2006-03-01/";
    private static final int MAX_MULTIPART_PART_NUMBER = 10_000;

    public String tagsFromTaggingXml(String rawXml) {
        if (rawXml == null || rawXml.isBlank()) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Tagging XML is required.");
        }
        try {
            Element root = xmlDocument(rawXml).getDocumentElement();
            if (!"Tagging".equals(localName(root))) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Invalid Tagging XML.");
            }
            NodeList tagNodes = root.getElementsByTagNameNS("*", "Tag");
            Map<String, String> tags = new LinkedHashMap<>();
            for (int i = 0; i < tagNodes.getLength(); i++) {
                Element tag = (Element) tagNodes.item(i);
                tags.put(requiredTagText(tag, "Key"), requiredTagText(tag, "Value"));
            }
            return tags.entrySet().stream()
                    .map(entry -> entry.getKey() + "=" + entry.getValue())
                    .collect(Collectors.joining(","));
        } catch (ParserConfigurationException | IOException | SAXException exception) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Invalid Tagging XML.");
        }
    }

    public List<CompletedMultipartUploadPart> completedPartsFromXml(String rawXml) {
        if (rawXml == null || rawXml.isBlank()) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "CompleteMultipartUpload XML is required.");
        }
        try {
            Element root = xmlDocument(rawXml).getDocumentElement();
            if (!"CompleteMultipartUpload".equals(localName(root))) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Invalid CompleteMultipartUpload XML.");
            }
            List<Element> partNodes = completeMultipartPartElements(root);
            if (partNodes.isEmpty()) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "CompleteMultipartUpload requires at least one Part.");
            }
            if (partNodes.size() > MAX_MULTIPART_PART_NUMBER) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "CompleteMultipartUpload can contain at most 10000 parts.");
            }
            List<CompletedMultipartUploadPart> parts = new ArrayList<>();
            int lastPartNumber = 0;
            for (Element part : partNodes) {
                int partNumber = parseMultipartPartNumber(requiredMultipartTagText(part, "PartNumber"));
                if (partNumber <= lastPartNumber) {
                    throw new ApiException(
                            ApiErrorCode.VALIDATION_ERROR,
                            "CompleteMultipartUpload parts must be in ascending PartNumber order without duplicates."
                    );
                }
                lastPartNumber = partNumber;
                String etag = S3ObjectHeaderEvaluator.unquote(requiredMultipartTagText(part, "ETag"));
                if (etag.isBlank()) {
                    throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "CompleteMultipartUpload Part ETag is required.");
                }
                rejectUnsupportedMultipartPartChecksumXml(part);
                validateSingleMultipartPartChecksumXml(part);
                Map<String, String> checksums = new LinkedHashMap<>();
                addOptionalChecksum(checksums, part, "ChecksumSHA256", S3ObjectHeaderEvaluator.AWS_CHECKSUM_SHA256_HEADER);
                addOptionalChecksum(checksums, part, "ChecksumSHA1", S3ObjectHeaderEvaluator.AWS_CHECKSUM_SHA1_HEADER);
                addOptionalChecksum(checksums, part, "ChecksumCRC32", S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC32_HEADER);
                addOptionalChecksum(checksums, part, "ChecksumCRC32C", S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC32C_HEADER);
                addOptionalChecksum(checksums, part, "ChecksumCRC64NVME", S3ObjectHeaderEvaluator.AWS_CHECKSUM_CRC64NVME_HEADER);
                parts.add(new CompletedMultipartUploadPart(partNumber, etag, checksums));
            }
            return parts;
        } catch (ParserConfigurationException | IOException | SAXException exception) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Invalid CompleteMultipartUpload XML.");
        }
    }

    public DeleteObjectsRequest deleteObjectsFromXml(String rawXml) {
        if (rawXml == null || rawXml.isBlank()) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Delete XML is required.");
        }
        try {
            Element root = xmlDocument(rawXml).getDocumentElement();
            if (!"Delete".equals(localName(root))) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Invalid Delete XML.");
            }
            NodeList objectNodes = root.getElementsByTagNameNS("*", "Object");
            if (objectNodes.getLength() == 0) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Delete XML requires at least one Object.");
            }
            if (objectNodes.getLength() > 1000) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Delete XML can contain at most 1000 objects.");
            }
            List<String> keys = new ArrayList<>();
            for (int i = 0; i < objectNodes.getLength(); i++) {
                String key = requiredTagText((Element) objectNodes.item(i), "Key");
                if (key.isBlank()) {
                    throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Delete XML requires non-empty Key.");
                }
                keys.add(key);
            }
            return new DeleteObjectsRequest(List.copyOf(keys), quietDelete(root));
        } catch (ParserConfigurationException | IOException | SAXException exception) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Invalid Delete XML.");
        }
    }

    public String copyObjectResultXml(StoredObjectRecord object, String etag) {
        try {
            StringWriter output = new StringWriter();
            XMLStreamWriter xml = startDocument(output, "CopyObjectResult");
            writeElement(xml, "LastModified", object.lastModifiedAt().toInstant().toString());
            writeElement(xml, "ETag", S3ObjectHeaderEvaluator.quoted(etag));
            writeChecksumElements(xml, object.checksums());
            return finishDocument(output, xml);
        } catch (XMLStreamException exception) {
            throw new ApiException(ApiErrorCode.INTERNAL_ERROR, "Failed to render S3 copy result XML.");
        }
    }

    public String taggingXml(Map<String, String> tags) {
        try {
            StringWriter output = new StringWriter();
            XMLStreamWriter xml = startDocument(output, "Tagging");
            xml.writeStartElement("TagSet");
            for (Map.Entry<String, String> tag : tags.entrySet()) {
                xml.writeStartElement("Tag");
                writeElement(xml, "Key", tag.getKey());
                writeElement(xml, "Value", tag.getValue());
                xml.writeEndElement();
            }
            xml.writeEndElement();
            return finishDocument(output, xml);
        } catch (XMLStreamException exception) {
            throw new ApiException(ApiErrorCode.INTERNAL_ERROR, "Failed to render S3 tagging XML.");
        }
    }

    public String deleteResultXml(List<String> deletedKeys, List<DeleteObjectError> errors) {
        try {
            StringWriter output = new StringWriter();
            XMLStreamWriter xml = startDocument(output, "DeleteResult");
            for (String key : deletedKeys) {
                xml.writeStartElement("Deleted");
                writeElement(xml, "Key", key);
                xml.writeEndElement();
            }
            for (DeleteObjectError error : errors) {
                xml.writeStartElement("Error");
                writeElement(xml, "Key", error.key());
                writeElement(xml, "Code", error.code());
                writeElement(xml, "Message", error.message());
                xml.writeEndElement();
            }
            return finishDocument(output, xml);
        } catch (XMLStreamException exception) {
            throw new ApiException(ApiErrorCode.INTERNAL_ERROR, "Failed to render S3 delete result XML.");
        }
    }

    public String initiateMultipartUploadResultXml(String bucketName, String key, String uploadId) {
        try {
            StringWriter output = new StringWriter();
            XMLStreamWriter xml = startDocument(output, "InitiateMultipartUploadResult");
            writeElement(xml, "Bucket", bucketName);
            writeElement(xml, "Key", key);
            writeElement(xml, "UploadId", uploadId);
            return finishDocument(output, xml);
        } catch (XMLStreamException exception) {
            throw new ApiException(ApiErrorCode.INTERNAL_ERROR, "Failed to render S3 multipart initiate XML.");
        }
    }

    public MultipartUploadPartsPage multipartUploadPartsPage(
            MultipartUploadPartsResponse response,
            int maxParts,
            int partNumberMarker
    ) {
        List<MultipartUploadUploadedPart> afterMarker = response.parts().stream()
                .filter(part -> part.partNumber() > partNumberMarker)
                .sorted(Comparator.comparingInt(MultipartUploadUploadedPart::partNumber))
                .toList();
        boolean isTruncated = afterMarker.size() > maxParts;
        List<MultipartUploadUploadedPart> pageParts = afterMarker.stream()
                .limit(maxParts)
                .toList();
        Integer nextPartNumberMarker = isTruncated && !pageParts.isEmpty()
                ? pageParts.get(pageParts.size() - 1).partNumber()
                : null;
        return new MultipartUploadPartsPage(partNumberMarker, maxParts, isTruncated, nextPartNumberMarker, pageParts);
    }

    public String listMultipartUploadPartsXml(
            String bucketName,
            MultipartUploadPartsResponse response,
            MultipartUploadPartsPage page
    ) {
        try {
            StringWriter output = new StringWriter();
            XMLStreamWriter xml = startDocument(output, "ListPartsResult");
            writeElement(xml, "Bucket", bucketName);
            writeElement(xml, "Key", response.key());
            writeElement(xml, "UploadId", response.uploadId());
            writeElement(xml, "PartNumberMarker", String.valueOf(page.partNumberMarker()));
            writeOptionalElement(xml, "NextPartNumberMarker", page.nextPartNumberMarkerValue());
            writeElement(xml, "MaxParts", String.valueOf(page.maxParts()));
            writeElement(xml, "IsTruncated", String.valueOf(page.isTruncated()));
            for (MultipartUploadUploadedPart part : page.parts()) {
                xml.writeStartElement("Part");
                writeElement(xml, "PartNumber", String.valueOf(part.partNumber()));
                writeElement(xml, "ETag", S3ObjectHeaderEvaluator.quoted(S3ObjectHeaderEvaluator.unquote(part.etag())));
                writeElement(xml, "Size", String.valueOf(part.sizeBytes()));
                writeChecksumElements(xml, part.checksums());
                xml.writeEndElement();
            }
            return finishDocument(output, xml);
        } catch (XMLStreamException exception) {
            throw new ApiException(ApiErrorCode.INTERNAL_ERROR, "Failed to render S3 multipart parts XML.");
        }
    }

    public String completeMultipartUploadResultXml(String bucketName, StoredObjectRecord object, String checksumType) {
        try {
            StringWriter output = new StringWriter();
            XMLStreamWriter xml = startDocument(output, "CompleteMultipartUploadResult");
            writeElement(xml, "Location", "/api/s3/" + bucketName + "/" + object.key());
            writeElement(xml, "Bucket", bucketName);
            writeElement(xml, "Key", object.key());
            writeOptionalElement(xml, "ETag", etag(object));
            writeChecksumElements(xml, object.checksums());
            writeOptionalElement(xml, "ChecksumType", checksumType);
            return finishDocument(output, xml);
        } catch (XMLStreamException exception) {
            throw new ApiException(ApiErrorCode.INTERNAL_ERROR, "Failed to render S3 multipart complete XML.");
        }
    }

    public String listMultipartUploadsXml(MultipartUploadListResponse response) {
        try {
            StringWriter output = new StringWriter();
            XMLStreamWriter xml = startDocument(output, "ListMultipartUploadsResult");
            writeElement(xml, "Bucket", response.bucketName());
            writeElement(xml, "KeyMarker", response.keyMarker());
            writeElement(xml, "UploadIdMarker", response.uploadIdMarker());
            writeOptionalElement(xml, "NextKeyMarker", response.nextKeyMarker());
            writeOptionalElement(xml, "NextUploadIdMarker", response.nextUploadIdMarker());
            writeOptionalElement(xml, "Prefix", response.prefix());
            writeElement(xml, "MaxUploads", String.valueOf(response.maxUploads()));
            writeElement(xml, "IsTruncated", String.valueOf(response.truncated()));
            for (MultipartUploadListItem upload : response.uploads()) {
                xml.writeStartElement("Upload");
                writeElement(xml, "Key", upload.key());
                writeElement(xml, "UploadId", upload.uploadId());
                writeElement(xml, "Initiated", upload.initiatedAt().toInstant().toString());
                xml.writeEndElement();
            }
            return finishDocument(output, xml);
        } catch (XMLStreamException exception) {
            throw new ApiException(ApiErrorCode.INTERNAL_ERROR, "Failed to render S3 multipart uploads XML.");
        }
    }

    public String listObjectsXml(
            String bucketName,
            String prefix,
            String delimiter,
            String continuationToken,
            int maxKeys,
            boolean urlEncode,
            boolean includeOwner,
            AuthenticatedUser user,
            StoredObjectPage page
    ) {
        try {
            StringWriter output = new StringWriter();
            XMLStreamWriter xml = startDocument(output, "ListBucketResult");
            writeElement(xml, "Name", bucketName);
            writeElement(xml, "Prefix", listValue(prefix, urlEncode));
            writeEncodingType(xml, urlEncode);
            writeElement(xml, "KeyCount", String.valueOf(page.items().size() + page.prefixes().size()));
            writeElement(xml, "MaxKeys", String.valueOf(maxKeys));
            writeElement(xml, "IsTruncated", String.valueOf(page.nextCursor() != null));
            writeOptionalListElement(xml, "Delimiter", delimiter, urlEncode);
            writeOptionalListElement(xml, "ContinuationToken", continuationToken, urlEncode);
            writeOptionalListElement(xml, "NextContinuationToken", page.nextCursor(), urlEncode);
            writeListContentsAndPrefixes(xml, page, urlEncode, includeOwner, user);
            return finishDocument(output, xml);
        } catch (XMLStreamException exception) {
            throw new ApiException(ApiErrorCode.INTERNAL_ERROR, "Failed to render S3 ListObjectsV2 XML.");
        }
    }

    public String listObjectsV1Xml(
            String bucketName,
            String prefix,
            String delimiter,
            String marker,
            int maxKeys,
            boolean urlEncode,
            boolean includeOwner,
            AuthenticatedUser user,
            StoredObjectPage page
    ) {
        try {
            StringWriter output = new StringWriter();
            XMLStreamWriter xml = startDocument(output, "ListBucketResult");
            writeElement(xml, "Name", bucketName);
            writeElement(xml, "Prefix", listValue(prefix, urlEncode));
            writeElement(xml, "Marker", listValue(marker, urlEncode));
            writeEncodingType(xml, urlEncode);
            writeOptionalListElement(xml, "NextMarker", page.nextCursor(), urlEncode);
            writeElement(xml, "MaxKeys", String.valueOf(maxKeys));
            writeElement(xml, "IsTruncated", String.valueOf(page.nextCursor() != null));
            writeOptionalListElement(xml, "Delimiter", delimiter, urlEncode);
            writeListContentsAndPrefixes(xml, page, urlEncode, includeOwner, user);
            return finishDocument(output, xml);
        } catch (XMLStreamException exception) {
            throw new ApiException(ApiErrorCode.INTERNAL_ERROR, "Failed to render S3 ListObjects XML.");
        }
    }

    private void writeListContentsAndPrefixes(
            XMLStreamWriter xml,
            StoredObjectPage page,
            boolean urlEncode,
            boolean includeOwner,
            AuthenticatedUser user
    ) throws XMLStreamException {
        for (StoredObjectRecord object : page.items()) {
            xml.writeStartElement("Contents");
            writeElement(xml, "Key", listValue(object.key(), urlEncode));
            writeElement(xml, "LastModified", object.lastModifiedAt().toInstant().toString());
            writeOptionalElement(xml, "ETag", etag(object));
            writeChecksumAlgorithms(xml, object);
            writeElement(xml, "Size", String.valueOf(object.sizeBytes()));
            writeElement(xml, "StorageClass", "STANDARD");
            writeOptionalOwner(xml, includeOwner, user);
            xml.writeEndElement();
        }
        for (String commonPrefix : page.prefixes()) {
            xml.writeStartElement("CommonPrefixes");
            writeElement(xml, "Prefix", listValue(commonPrefix, urlEncode));
            xml.writeEndElement();
        }
    }

    private XMLStreamWriter startDocument(StringWriter output, String rootElement) throws XMLStreamException {
        XMLStreamWriter xml = XMLOutputFactory.newFactory().createXMLStreamWriter(output);
        xml.writeStartDocument("UTF-8", "1.0");
        xml.writeStartElement(rootElement);
        xml.writeDefaultNamespace(S3_XML_NS);
        return xml;
    }

    private String finishDocument(StringWriter output, XMLStreamWriter xml) throws XMLStreamException {
        xml.writeEndElement();
        xml.writeEndDocument();
        xml.flush();
        xml.close();
        return output.toString();
    }

    private int parseMultipartPartNumber(String rawValue) {
        long partNumber = S3ObjectHeaderEvaluator.parsePositiveLong(rawValue, "PartNumber");
        if (partNumber > MAX_MULTIPART_PART_NUMBER) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "PartNumber must be between 1 and 10000.");
        }
        return (int) partNumber;
    }

    private List<Element> completeMultipartPartElements(Element root) {
        List<Element> parts = new ArrayList<>();
        NodeList children = root.getChildNodes();
        for (int i = 0; i < children.getLength(); i++) {
            Node node = children.item(i);
            if (!(node instanceof Element child)) {
                continue;
            }
            if (!"Part".equals(localName(child))) {
                throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Invalid CompleteMultipartUpload XML.");
            }
            parts.add(child);
        }
        return parts;
    }

    private String localName(Element element) {
        return element.getLocalName() == null ? element.getNodeName() : element.getLocalName();
    }

    private String requiredMultipartTagText(Element parent, String localName) {
        List<String> values = directChildTexts(parent, localName);
        if (values.size() != 1) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Invalid CompleteMultipartUpload XML.");
        }
        return values.get(0);
    }

    private void rejectUnsupportedMultipartPartChecksumXml(Element part) {
        NodeList children = part.getChildNodes();
        for (int i = 0; i < children.getLength(); i++) {
            Node node = children.item(i);
            if (!(node instanceof Element child)) {
                continue;
            }
            String xmlName = localName(child);
            if (xmlName.startsWith("Checksum") && !isSupportedMultipartPartChecksumXml(xmlName)) {
                throw new ApiException(
                        ApiErrorCode.INVALID_DIGEST,
                        xmlName + " is not supported for S3 CompleteMultipartUpload."
                );
            }
        }
    }

    private void validateSingleMultipartPartChecksumXml(Element part) {
        int checksumElementCount = 0;
        NodeList children = part.getChildNodes();
        for (int i = 0; i < children.getLength(); i++) {
            Node node = children.item(i);
            if (!(node instanceof Element child)) {
                continue;
            }
            if (isSupportedMultipartPartChecksumXml(localName(child))
                    && child.getTextContent() != null
                    && !child.getTextContent().isBlank()) {
                checksumElementCount++;
            }
        }
        if (checksumElementCount > 1) {
            throw new ApiException(
                    ApiErrorCode.INVALID_DIGEST,
                    "CompleteMultipartUpload Part can contain only one supported checksum element."
            );
        }
    }

    private boolean isSupportedMultipartPartChecksumXml(String xmlName) {
        return "ChecksumSHA256".equals(xmlName)
                || "ChecksumSHA1".equals(xmlName)
                || "ChecksumCRC32".equals(xmlName)
                || "ChecksumCRC32C".equals(xmlName)
                || "ChecksumCRC64NVME".equals(xmlName);
    }

    private void addOptionalChecksum(Map<String, String> checksums, Element part, String xmlName, String headerName) {
        String value = optionalDirectChildText(part, xmlName);
        if (value == null || value.isBlank()) {
            return;
        }
        checksums.put(headerName, value.trim());
    }

    private String optionalDirectChildText(Element parent, String localName) {
        List<String> values = directChildTexts(parent, localName);
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value;
            }
        }
        return values.isEmpty() ? null : values.get(values.size() - 1);
    }

    private List<String> directChildTexts(Element parent, String localName) {
        List<String> values = new ArrayList<>();
        NodeList children = parent.getChildNodes();
        for (int i = 0; i < children.getLength(); i++) {
            Node node = children.item(i);
            if (node instanceof Element child && localName.equals(localName(child))) {
                values.add(child.getTextContent());
            }
        }
        return values;
    }

    private boolean quietDelete(Element root) {
        NodeList quietNodes = root.getElementsByTagNameNS("*", "Quiet");
        if (quietNodes.getLength() == 0) {
            return false;
        }
        String value = quietNodes.item(0).getTextContent();
        if (value == null || value.isBlank()) {
            return false;
        }
        String normalized = value.trim().toLowerCase(Locale.ROOT);
        if ("true".equals(normalized)) {
            return true;
        }
        if ("false".equals(normalized)) {
            return false;
        }
        throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Delete Quiet must be true or false.");
    }

    private Document xmlDocument(String rawXml)
            throws ParserConfigurationException, IOException, SAXException {
        DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
        factory.setNamespaceAware(true);
        factory.setXIncludeAware(false);
        factory.setExpandEntityReferences(false);
        factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
        factory.setFeature("http://xml.org/sax/features/external-general-entities", false);
        factory.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
        factory.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false);
        return factory.newDocumentBuilder().parse(new InputSource(new StringReader(rawXml)));
    }

    private String requiredTagText(Element parent, String localName) {
        NodeList nodes = parent.getElementsByTagNameNS("*", localName);
        if (nodes.getLength() == 0) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Tagging XML requires Key and Value.");
        }
        return nodes.item(0).getTextContent();
    }

    private void writeEncodingType(XMLStreamWriter xml, boolean urlEncode) throws XMLStreamException {
        if (urlEncode) {
            writeElement(xml, "EncodingType", "url");
        }
    }

    private void writeOptionalOwner(XMLStreamWriter xml, boolean includeOwner, AuthenticatedUser user) throws XMLStreamException {
        if (!includeOwner) {
            return;
        }
        xml.writeStartElement("Owner");
        writeElement(xml, "ID", String.valueOf(user.id()));
        writeElement(xml, "DisplayName", user.loginId());
        xml.writeEndElement();
    }

    private void writeChecksumAlgorithms(XMLStreamWriter xml, StoredObjectRecord object) throws XMLStreamException {
        for (String headerName : object.checksums().keySet()) {
            String algorithm = S3ObjectHeaderEvaluator.checksumAlgorithm(headerName);
            if (!algorithm.isBlank()) {
                writeElement(xml, "ChecksumAlgorithm", algorithm);
            }
        }
    }

    private void writeChecksumElements(XMLStreamWriter xml, Map<String, String> checksums) throws XMLStreamException {
        for (Map.Entry<String, String> checksum : checksums.entrySet()) {
            String elementName = S3ObjectHeaderEvaluator.checksumResultElementName(checksum.getKey());
            if (!elementName.isBlank() && checksum.getValue() != null && !checksum.getValue().isBlank()) {
                writeElement(xml, elementName, checksum.getValue());
            }
        }
    }

    private void writeOptionalListElement(XMLStreamWriter xml, String name, String value, boolean urlEncode) throws XMLStreamException {
        if (value == null || value.isBlank()) {
            return;
        }
        writeElement(xml, name, listValue(value, urlEncode));
    }

    private void writeOptionalElement(XMLStreamWriter xml, String name, String value) throws XMLStreamException {
        if (value == null || value.isBlank()) {
            return;
        }
        writeElement(xml, name, value);
    }

    private void writeElement(XMLStreamWriter xml, String name, String value) throws XMLStreamException {
        xml.writeStartElement(name);
        xml.writeCharacters(value == null ? "" : value);
        xml.writeEndElement();
    }

    private String listValue(String value, boolean urlEncode) {
        String normalized = value == null ? "" : value;
        return urlEncode ? s3UrlEncode(normalized) : normalized;
    }

    private String s3UrlEncode(String value) {
        byte[] bytes = value.getBytes(StandardCharsets.UTF_8);
        StringBuilder encoded = new StringBuilder(bytes.length);
        for (byte b : bytes) {
            int ch = b & 0xff;
            if ((ch >= 'A' && ch <= 'Z')
                    || (ch >= 'a' && ch <= 'z')
                    || (ch >= '0' && ch <= '9')
                    || ch == '-' || ch == '_' || ch == '.' || ch == '~') {
                encoded.append((char) ch);
            } else {
                encoded.append('%')
                        .append(Character.toUpperCase(Character.forDigit((ch >>> 4) & 0x0f, 16)))
                        .append(Character.toUpperCase(Character.forDigit(ch & 0x0f, 16)));
            }
        }
        return encoded.toString();
    }

    private String etag(StoredObjectRecord object) {
        return object.etag() == null || object.etag().isBlank() ? "" : S3ObjectHeaderEvaluator.quoted(object.etag());
    }

    record DeleteObjectsRequest(List<String> keys, boolean quiet) {
    }

    record DeleteObjectError(String key, String code, String message) {
    }

    record MultipartUploadPartsPage(
            int partNumberMarker,
            int maxParts,
            boolean isTruncated,
            Integer nextPartNumberMarker,
            List<MultipartUploadUploadedPart> parts
    ) {
        String nextPartNumberMarkerValue() {
            return nextPartNumberMarker == null ? "" : String.valueOf(nextPartNumberMarker);
        }
    }
}
