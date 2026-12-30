package com.example.osmu.bucket;

import com.example.osmu.bucket.BucketDirectoryTreeResponse.BucketDirectoryNode;
import com.example.osmu.bucket.BucketDirectoryTreeResponse.DirectoryContentCategory;
import com.example.osmu.bucket.BucketDirectoryTreeResponse.DirectoryFilePreview;
import com.example.osmu.object.StoredObjectRecord;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

public final class BucketDirectoryTreeBuilder {

    public static final int MAX_SCANNED_OBJECTS = 10_000;
    private static final int MAX_PREVIEW_FILES_PER_DIR = 10;

    private static final Set<String> MEDIA_EXTENSIONS = Set.of(
            ".mp4", ".mov", ".mkv", ".avi", ".webm", ".mp3", ".wav", ".flac", ".m3u8", ".ts"
    );
    private static final Set<String> IMAGE_EXTENSIONS = Set.of(
            ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".bmp", ".ico"
    );
    private static final Set<String> DATA_EXTENSIONS = Set.of(
            ".json", ".jsonl", ".csv", ".tsv", ".parquet", ".avro", ".orc", ".ndjson", ".yaml", ".yml", ".xml", ".sql", ".log"
    );
    private static final Set<String> DOCUMENT_EXTENSIONS = Set.of(
            ".pdf", ".md", ".txt", ".doc", ".docx", ".ppt", ".pptx", ".xls", ".xlsx", ".html"
    );
    private static final Set<String> ARCHIVE_EXTENSIONS = Set.of(
            ".zip", ".tar", ".gz", ".tgz", ".bz2", ".xz", ".7z", ".jar", ".war", ".bin"
    );

    private static final Map<String, String> CATEGORY_LABELS = Map.of(
            "MEDIA", "미디어 · 영상/오디오",
            "IMAGE", "이미지",
            "DATA", "데이터 · 로그/AI",
            "DOCUMENT", "문서 · 텍스트",
            "ARCHIVE", "압축 · 바이너리",
            "OTHER", "기타"
    );

    private static final Comparator<DirectoryFilePreview> FILE_PREVIEW_COMPARATOR =
            Comparator.comparingLong(DirectoryFilePreview::sizeBytes).reversed()
                    .thenComparing(DirectoryFilePreview::key);

    private static final Comparator<BucketDirectoryNode> NODE_COMPARATOR =
            Comparator.comparingLong(BucketDirectoryNode::totalBytes).reversed()
                    .thenComparing(Comparator.comparingLong(BucketDirectoryNode::totalObjects).reversed())
                    .thenComparing(BucketDirectoryNode::name);

    private BucketDirectoryTreeBuilder() {
    }

    public static BucketDirectoryTreeResponse build(
            String bucketName,
            long quotaBytes,
            List<StoredObjectRecord> records
    ) {
        List<StoredObjectRecord> active = new ArrayList<>();
        if (records != null) {
            for (StoredObjectRecord record : records) {
                if (record == null || record.deletedAt() != null) {
                    continue;
                }
                if (record.key() == null || record.key().isBlank()) {
                    continue;
                }
                active.add(record);
            }
        }

        boolean truncated = active.size() > MAX_SCANNED_OBJECTS;
        List<StoredObjectRecord> scanned = truncated ? active.subList(0, MAX_SCANNED_OBJECTS) : active;

        MutableNode virtualRoot = new MutableNode("", "", 0);
        Map<String, MutableCategory> categoryMap = new LinkedHashMap<>();
        long totalBytes = 0L;
        long totalObjects = 0L;
        int directoryCount = 0;
        int maxDepth = 0;

        for (StoredObjectRecord record : scanned) {
            String normalizedKey = stripLeadingSlashes(record.key().trim());
            if (normalizedKey.isEmpty()) {
                continue;
            }
            long sizeBytes = Math.max(0L, record.sizeBytes());
            totalBytes += sizeBytes;
            totalObjects += 1;

            String categoryCode = classifyCategory(normalizedKey, record.contentType());
            MutableCategory category = categoryMap.computeIfAbsent(categoryCode, MutableCategory::new);
            category.sizeBytes += sizeBytes;
            category.objectCount += 1;

            String[] segments = normalizedKey.split("/", -1);
            if (segments.length == 1) {
                virtualRoot.directBytes += sizeBytes;
                virtualRoot.directObjects += 1;
                virtualRoot.directFiles.add(new DirectoryFilePreview(
                        normalizedKey,
                        segments[0],
                        sizeBytes,
                        record.contentType(),
                        record.lastModifiedAt()
                ));
                virtualRoot.updateLastModified(record.lastModifiedAt());
                continue;
            }

            MutableNode current = virtualRoot;
            StringBuilder prefixBuilder = new StringBuilder();
            for (int index = 0; index < segments.length - 1; index++) {
                String segment = segments[index];
                if (segment.isEmpty()) {
                    continue;
                }
                prefixBuilder.append(segment).append('/');
                String prefix = prefixBuilder.toString();
                MutableNode child = current.children.get(segment);
                if (child == null) {
                    int depth = current.depth + 1;
                    child = new MutableNode(segment, prefix, depth);
                    current.children.put(segment, child);
                    directoryCount += 1;
                    if (depth > maxDepth) {
                        maxDepth = depth;
                    }
                }
                child.totalBytes += sizeBytes;
                child.totalObjects += 1;
                child.updateLastModified(record.lastModifiedAt());
                current = child;
            }

            String fileName = segments[segments.length - 1];
            if (!fileName.isEmpty()) {
                current.directBytes += sizeBytes;
                current.directObjects += 1;
                current.directFiles.add(new DirectoryFilePreview(
                        normalizedKey,
                        fileName,
                        sizeBytes,
                        record.contentType(),
                        record.lastModifiedAt()
                ));
                current.updateLastModified(record.lastModifiedAt());
            } else {
                // Directory placeholder key ending with '/'
                current.totalObjects = Math.max(0L, current.totalObjects - 1);
                totalObjects = Math.max(0L, totalObjects - 1);
                category.objectCount = Math.max(0L, category.objectCount - 1);
            }
        }

        final long finalTotalBytes = totalBytes;
        List<DirectoryContentCategory> categories = categoryMap.values().stream()
                .filter(item -> item.objectCount > 0 || item.sizeBytes > 0)
                .map(item -> new DirectoryContentCategory(
                        item.code,
                        CATEGORY_LABELS.getOrDefault(item.code, item.code),
                        item.sizeBytes,
                        item.objectCount,
                        sharePercent(item.sizeBytes, finalTotalBytes)
                ))
                .sorted(Comparator.comparingLong(DirectoryContentCategory::sizeBytes).reversed()
                        .thenComparing(Comparator.comparingLong(DirectoryContentCategory::objectCount).reversed())
                        .thenComparing(DirectoryContentCategory::code))
                .toList();

        List<DirectoryFilePreview> rootFiles = trimFilePreviews(virtualRoot.directFiles);
        List<BucketDirectoryNode> directories = virtualRoot.children.values().stream()
                .map(child -> toImmutable(child, finalTotalBytes))
                .sorted(NODE_COMPARATOR)
                .toList();

        return new BucketDirectoryTreeResponse(
                bucketName,
                Math.max(0L, quotaBytes),
                finalTotalBytes,
                totalObjects,
                directoryCount,
                maxDepth,
                virtualRoot.directBytes,
                virtualRoot.directObjects,
                truncated,
                categories,
                rootFiles,
                directories
        );
    }

    public static String classifyCategory(String key, String contentType) {
        String lowerType = contentType == null ? "" : contentType.trim().toLowerCase(Locale.ROOT);
        String ext = extensionOf(key);

        if (lowerType.startsWith("video/") || lowerType.startsWith("audio/") || MEDIA_EXTENSIONS.contains(ext)) {
            return "MEDIA";
        }
        if (lowerType.startsWith("image/") || IMAGE_EXTENSIONS.contains(ext)) {
            return "IMAGE";
        }
        if (lowerType.contains("json")
                || lowerType.contains("csv")
                || lowerType.contains("xml")
                || DATA_EXTENSIONS.contains(ext)) {
            return "DATA";
        }
        if (lowerType.equals("application/pdf")
                || lowerType.startsWith("text/")
                || DOCUMENT_EXTENSIONS.contains(ext)) {
            return "DOCUMENT";
        }
        if (lowerType.contains("zip")
                || lowerType.contains("gzip")
                || lowerType.contains("tar")
                || lowerType.contains("compressed")
                || ARCHIVE_EXTENSIONS.contains(ext)) {
            return "ARCHIVE";
        }
        return "OTHER";
    }

    private static BucketDirectoryNode toImmutable(MutableNode node, long bucketTotalBytes) {
        List<BucketDirectoryNode> children = node.children.values().stream()
                .map(child -> toImmutable(child, bucketTotalBytes))
                .sorted(NODE_COMPARATOR)
                .toList();
        return new BucketDirectoryNode(
                node.name,
                node.prefix,
                node.depth,
                node.totalBytes,
                node.totalObjects,
                node.directBytes,
                node.directObjects,
                sharePercent(node.totalBytes, bucketTotalBytes),
                node.lastModifiedAt,
                trimFilePreviews(node.directFiles),
                children
        );
    }

    private static List<DirectoryFilePreview> trimFilePreviews(List<DirectoryFilePreview> files) {
        if (files.isEmpty()) {
            return List.of();
        }
        return files.stream()
                .sorted(FILE_PREVIEW_COMPARATOR)
                .limit(MAX_PREVIEW_FILES_PER_DIR)
                .toList();
    }

    private static double sharePercent(long bytes, long totalBytes) {
        if (totalBytes <= 0L || bytes <= 0L) {
            return 0.0;
        }
        return Math.round((bytes * 1000.0) / totalBytes) / 10.0;
    }

    private static String stripLeadingSlashes(String value) {
        int index = 0;
        while (index < value.length() && value.charAt(index) == '/') {
            index++;
        }
        return value.substring(index);
    }

    private static String extensionOf(String key) {
        if (key == null || key.isBlank()) {
            return "";
        }
        int slashIndex = key.lastIndexOf('/');
        String fileName = slashIndex >= 0 ? key.substring(slashIndex + 1) : key;
        int dotIndex = fileName.lastIndexOf('.');
        if (dotIndex < 0 || dotIndex == fileName.length() - 1) {
            return "";
        }
        return fileName.substring(dotIndex).toLowerCase(Locale.ROOT);
    }

    private static final class MutableNode {
        private final String name;
        private final String prefix;
        private final int depth;
        private long totalBytes;
        private long totalObjects;
        private long directBytes;
        private long directObjects;
        private OffsetDateTime lastModifiedAt;
        private final List<DirectoryFilePreview> directFiles = new ArrayList<>();
        private final Map<String, MutableNode> children = new LinkedHashMap<>();

        private MutableNode(String name, String prefix, int depth) {
            this.name = name;
            this.prefix = prefix;
            this.depth = depth;
        }

        private void updateLastModified(OffsetDateTime candidate) {
            if (candidate == null) {
                return;
            }
            if (this.lastModifiedAt == null || candidate.isAfter(this.lastModifiedAt)) {
                this.lastModifiedAt = candidate;
            }
        }
    }

    private static final class MutableCategory {
        private final String code;
        private long sizeBytes;
        private long objectCount;

        private MutableCategory(String code) {
            this.code = code;
        }
    }
}
