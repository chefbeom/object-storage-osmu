package com.example.osmu.bucket;

import java.time.OffsetDateTime;
import java.util.List;

public record BucketDirectoryTreeResponse(
        String bucketName,
        long quotaBytes,
        long totalBytes,
        long totalObjects,
        int directoryCount,
        int maxDepth,
        long rootFilesBytes,
        long rootFilesCount,
        boolean truncated,
        List<DirectoryContentCategory> categories,
        List<DirectoryFilePreview> rootFiles,
        List<BucketDirectoryNode> directories
) {
    public record BucketDirectoryNode(
            String name,
            String prefix,
            int depth,
            long totalBytes,
            long totalObjects,
            long directBytes,
            long directObjects,
            double sharePercent,
            OffsetDateTime lastModifiedAt,
            List<DirectoryFilePreview> directFiles,
            List<BucketDirectoryNode> children
    ) {
    }

    public record DirectoryFilePreview(
            String key,
            String name,
            long sizeBytes,
            String contentType,
            OffsetDateTime lastModifiedAt
    ) {
    }

    public record DirectoryContentCategory(
            String code,
            String label,
            long sizeBytes,
            long objectCount,
            double sharePercent
    ) {
    }
}
