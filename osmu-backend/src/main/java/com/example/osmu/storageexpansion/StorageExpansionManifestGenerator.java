package com.example.osmu.storageexpansion;

import com.example.osmu.common.error.ApiErrorCode;
import com.example.osmu.common.error.ApiException;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.springframework.stereotype.Component;

/**
 * Generates storage expansion Kubernetes Tenant / Helm values manifests, execution plans, and GitOps ZIP bundles.
 */
@Component
public class StorageExpansionManifestGenerator {

    private static final long GIB = 1024L * 1024L * 1024L;

    public StorageExpansionManifestResponse manifest(StorageExpansionRequestRecord request) {
        String poolName = StorageExpansionRequestResponse.of(request).poolName();
        String volumeSize = formatGi(request.volumeSizeBytes());
        return new StorageExpansionManifestResponse(
                request.id(),
                poolName,
                request.status(),
                true,
                tenantPatchYaml(request, poolName, volumeSize),
                helmValuesPatchYaml(request, poolName, volumeSize)
        );
    }

    public StorageExpansionManifestArtifact manifestArtifact(StorageExpansionRequestRecord request, String artifact) {
        String value = artifact == null ? "" : artifact.trim().toLowerCase(Locale.ROOT);
        if (!Set.of("tenant", "helm", "bundle").contains(value)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion manifest artifact is invalid.");
        }
        StorageExpansionManifestResponse manifest = manifest(request);
        String fileName = switch (value) {
            case "tenant" -> "osmu-storage-expansion-%s-tenant.yaml".formatted(manifest.poolName());
            case "helm" -> "osmu-storage-expansion-%s-helm-values.yaml".formatted(manifest.poolName());
            default -> "osmu-storage-expansion-%s-bundle.yaml".formatted(manifest.poolName());
        };
        String content = switch (value) {
            case "tenant" -> manifest.tenantPatchYaml();
            case "helm" -> manifest.helmValuesPatchYaml();
            default -> manifestBundleYaml(manifest);
        };
        return new StorageExpansionManifestArtifact(manifest.requestId(), value, fileName, content);
    }

    public StorageExpansionExecutionPlanResponse executionPlan(StorageExpansionRequestRecord request) {
        if (!"APPROVED".equals(request.status())) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion execution plan requires APPROVED status.");
        }
        StorageExpansionManifestResponse manifest = manifest(request);
        String bundle = manifestBundleYaml(manifest);
        String bundleSha256 = sha256(bundle);
        String fileName = "osmu-storage-expansion-%s-bundle.yaml".formatted(manifest.poolName());
        return new StorageExpansionExecutionPlanResponse(
                request.id(),
                manifest.poolName(),
                request.status(),
                true,
                true,
                bundleSha256,
                "dry-run bundle %s sha256:%s".formatted(fileName, bundleSha256),
                List.of(
                        "Confirm StorageClass osmu-storage exists and supports requested PV size.",
                        "Confirm namespace osmu and Tenant osmu-minio exist before patch.",
                        "Confirm MinIO Operator Tenant CRD schema matches apiVersion minio.min.io/v2.",
                        "Run kubectl diff or helm diff before live apply.",
                        "Capture GitOps PR, Helm release revision, or kubectl apply log as appliedEvidence."
                ),
                List.of(
                        "kubectl -n osmu diff -f %s".formatted(fileName),
                        "kubectl -n osmu apply --server-side --dry-run=server -f %s".formatted(fileName),
                        "helm diff upgrade osmu-minio ./infra/helm/osmu -f %s".formatted(fileName),
                        "helm upgrade osmu-minio ./infra/helm/osmu -f %s --dry-run".formatted(fileName)
                )
        );
    }

    public StorageExpansionGitOpsPlanResponse gitOpsPlan(StorageExpansionRequestRecord request) {
        if (!"APPROVED".equals(request.status())) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion GitOps plan requires APPROVED status.");
        }
        StorageExpansionManifestResponse manifest = manifest(request);
        String bundleSha256 = sha256(manifestBundleYaml(manifest));
        String basePath = "infra/gitops/storage-expansion/%s".formatted(manifest.poolName());
        String manifestPath = "%s/tenant-patch.yaml".formatted(basePath);
        String valuesPath = "%s/helm-values.yaml".formatted(basePath);
        List<String> reviewChecklist = gitOpsReviewChecklist();
        List<String> changedFiles = gitOpsArtifactFiles(request, manifest, bundleSha256, reviewChecklist).stream()
                .map(GitOpsArtifactFile::path)
                .toList();
        String reviewChecklistMarkdown = String.join("\n", reviewChecklist.stream()
                .map(item -> "- [ ] " + item)
                .toList());
        String changedFilesMarkdown = String.join("\n", changedFiles.stream()
                .map(item -> "- " + item)
                .toList());
        String pullRequestTitle = "[I] Storage expansion %s GitOps draft".formatted(manifest.poolName());
        String pullRequestBody = """
                Storage expansion GitOps draft.

                Request: %d
                Pool: %s
                Status: %s
                Requested capacity: %s
                Estimated raw capacity: %s
                Estimated usable capacity: %s
                Bundle sha256: %s

                Changed files:
                %s

                Review checklist:
                %s

                Dry-run commands:
                - kubectl -n osmu diff -f %s
                - helm upgrade osmu-minio ./infra/helm/osmu -f %s --dry-run
                """.formatted(
                request.id(),
                manifest.poolName(),
                request.status(),
                formatGi(request.requestedCapacityBytes()),
                formatGi(request.estimatedRawCapacityBytes()),
                formatGi(request.estimatedUsableCapacityBytes()),
                bundleSha256,
                changedFilesMarkdown,
                reviewChecklistMarkdown,
                manifestPath,
                valuesPath
        );
        return new StorageExpansionGitOpsPlanResponse(
                request.id(),
                manifest.poolName(),
                request.status(),
                true,
                true,
                "storage-expansion/%s".formatted(manifest.poolName()),
                "[Feat][I] : storage expansion %s GitOps manifest draft".formatted(manifest.poolName()),
                pullRequestTitle,
                pullRequestBody,
                manifestPath,
                valuesPath,
                bundleSha256,
                changedFiles,
                reviewChecklist
        );
    }

    public StorageExpansionGitOpsArtifactBundle gitOpsArtifactBundle(StorageExpansionRequestRecord request) {
        if (!"APPROVED".equals(request.status())) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion GitOps artifact bundle requires APPROVED status.");
        }
        StorageExpansionManifestResponse manifest = manifest(request);
        List<GitOpsArtifactFile> files = gitOpsArtifactFiles(request, manifest);
        return new StorageExpansionGitOpsArtifactBundle(
                request.id(),
                manifest.poolName(),
                "osmu-storage-expansion-%s-gitops.zip".formatted(manifest.poolName()),
                zipGitOpsArtifacts(files)
        );
    }

    public String manifestBundleYaml(StorageExpansionManifestResponse manifest) {
        return """
                # OSMU storage expansion manifest bundle.
                # Request: %d
                # Pool: %s
                # Status: %s
                # Reference only. Review before GitOps, Helm, or kubectl apply.
                ---
                %s
                ---
                %s
                """.formatted(
                manifest.requestId(),
                manifest.poolName(),
                manifest.status(),
                manifest.tenantPatchYaml().stripTrailing(),
                manifest.helmValuesPatchYaml().stripTrailing()
        );
    }

    public List<GitOpsArtifactFile> gitOpsArtifactFiles(
            StorageExpansionRequestRecord request,
            StorageExpansionManifestResponse manifest
    ) {
        String bundleSha256 = sha256(manifestBundleYaml(manifest));
        return gitOpsArtifactFiles(request, manifest, bundleSha256, gitOpsReviewChecklist());
    }

    public String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new ApiException(ApiErrorCode.INTERNAL_ERROR, "SHA-256 digest is unavailable.");
        }
    }

    public String formatGi(long bytes) {
        return (bytes / GIB) + "Gi";
    }

    private String tenantPatchYaml(StorageExpansionRequestRecord request, String poolName, String volumeSize) {
        return """
                # Reference only. Validate MinIO Operator Tenant CRD schema before apply.
                # Generated from OSMU storage expansion request %d.
                # Status: %s
                # Estimated raw capacity: %s
                # Estimated usable capacity: %s
                apiVersion: minio.min.io/v2
                kind: Tenant
                metadata:
                  name: osmu-minio
                  namespace: osmu
                spec:
                  pools:
                    - name: %s
                      servers: %d
                      volumesPerServer: %d
                      volumeClaimTemplate:
                        metadata:
                          name: data
                        spec:
                          accessModes:
                            - ReadWriteOnce
                          resources:
                            requests:
                              storage: %s
                          storageClassName: osmu-storage
                """.formatted(
                request.id(),
                request.status(),
                formatGi(request.estimatedRawCapacityBytes()),
                formatGi(request.estimatedUsableCapacityBytes()),
                poolName,
                request.serverCount(),
                request.volumesPerServer(),
                volumeSize
        );
    }

    private String helmValuesPatchYaml(StorageExpansionRequestRecord request, String poolName, String volumeSize) {
        return """
                # Reference only. Requires MinIO Operator and target Tenant CRD schema validation before apply.
                # OSMU Helm chart renders this topology when minio.tenant.enabled=true.
                minio:
                  tenant:
                    enabled: true
                  pools:
                    - name: %s
                      servers: %d
                      volumesPerServer: %d
                      size: %s
                      storageClassName: osmu-storage
                      estimatedRawCapacity: %s
                      estimatedUsableCapacity: %s
                """.formatted(
                poolName,
                request.serverCount(),
                request.volumesPerServer(),
                volumeSize,
                formatGi(request.estimatedRawCapacityBytes()),
                formatGi(request.estimatedUsableCapacityBytes())
        );
    }

    private List<String> gitOpsReviewChecklist() {
        return List.of(
                "Confirm StorageClass osmu-storage and PV quota before merge.",
                "Confirm MinIO Operator Tenant CRD apiVersion minio.min.io/v2 in target cluster.",
                "Run kubectl diff against tenant-patch.yaml.",
                "Run helm diff or helm upgrade --dry-run with helm-values.yaml.",
                "Attach GitOps PR URL, merge SHA, or pipeline log as appliedEvidence before APPLIED."
        );
    }

    private List<GitOpsArtifactFile> gitOpsArtifactFiles(
            StorageExpansionRequestRecord request,
            StorageExpansionManifestResponse manifest,
            String bundleSha256,
            List<String> reviewChecklist
    ) {
        String basePath = "infra/gitops/storage-expansion/%s".formatted(manifest.poolName());
        return List.of(
                new GitOpsArtifactFile("%s/tenant-patch.yaml".formatted(basePath), manifest.tenantPatchYaml()),
                new GitOpsArtifactFile("%s/helm-values.yaml".formatted(basePath), manifest.helmValuesPatchYaml()),
                new GitOpsArtifactFile("%s/README.md".formatted(basePath), gitOpsReadmeMarkdown(request, manifest, bundleSha256, reviewChecklist))
        );
    }

    private String gitOpsReadmeMarkdown(
            StorageExpansionRequestRecord request,
            StorageExpansionManifestResponse manifest,
            String bundleSha256,
            List<String> reviewChecklist
    ) {
        String checklist = String.join("\n", reviewChecklist.stream()
                .map(item -> "- [ ] " + item)
                .toList());
        return """
                # OSMU Storage Expansion %s

                Request ID: %d
                Status: %s
                Requested usable capacity: %s
                Estimated raw capacity: %s
                Estimated usable capacity: %s
                Servers: %d
                Volumes per server: %d
                PV size: %s
                Bundle sha256: %s

                ## Review

                %s

                ## Dry Run

                ```bash
                kubectl -n osmu diff -f tenant-patch.yaml
                helm upgrade osmu-minio ./infra/helm/osmu -f helm-values.yaml --dry-run
                ```

                ## Evidence

                After merge or dry-run approval, attach the GitOps PR URL, merge SHA, pipeline log, or helm/kubectl output as appliedEvidence before marking the request APPLIED.
                """.formatted(
                manifest.poolName(),
                request.id(),
                request.status(),
                formatGi(request.requestedCapacityBytes()),
                formatGi(request.estimatedRawCapacityBytes()),
                formatGi(request.estimatedUsableCapacityBytes()),
                request.serverCount(),
                request.volumesPerServer(),
                formatGi(request.volumeSizeBytes()),
                bundleSha256,
                checklist
        );
    }

    private byte[] zipGitOpsArtifacts(List<GitOpsArtifactFile> files) {
        try (ByteArrayOutputStream output = new ByteArrayOutputStream();
             ZipOutputStream zip = new ZipOutputStream(output, StandardCharsets.UTF_8)) {
            for (GitOpsArtifactFile file : files) {
                ZipEntry entry = new ZipEntry(file.path());
                entry.setTime(0L);
                zip.putNextEntry(entry);
                zip.write(file.content().getBytes(StandardCharsets.UTF_8));
                zip.closeEntry();
            }
            zip.finish();
            return output.toByteArray();
        } catch (IOException exception) {
            throw new ApiException(ApiErrorCode.INTERNAL_ERROR, "Storage expansion GitOps artifact bundle could not be generated.");
        }
    }

    public record GitOpsArtifactFile(String path, String content) {
    }
}
