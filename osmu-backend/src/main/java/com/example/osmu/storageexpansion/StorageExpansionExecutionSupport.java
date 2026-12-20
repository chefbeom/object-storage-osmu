package com.example.osmu.storageexpansion;

import com.example.osmu.common.error.ApiErrorCode;
import com.example.osmu.common.error.ApiException;
import com.example.osmu.storageexpansion.repository.StorageExpansionExecutionRepository;
import com.example.osmu.storageexpansion.repository.StorageExpansionRequestRepository;
import java.util.Locale;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * Normalizes, sanitizes, and formats storage expansion execution inputs, logs, notes, and post-run verification results.
 */
@Component
public class StorageExpansionExecutionSupport {

    static final int MAX_APPLIED_EVIDENCE_LENGTH = 512;
    static final int MAX_EXECUTION_COMMAND_LENGTH = 1024;
    static final int MAX_EXECUTION_OUTPUT_LENGTH = 16384;
    static final int MAX_EXECUTION_URL_LENGTH = 1024;
    static final int MAX_EXECUTION_NOTES_LENGTH = 1024;
    private static final Set<String> EXECUTION_TYPES = Set.of("DRY_RUN", "GITOPS_PR", "HELM_DIFF", "KUBECTL_DIFF", "APPLY", "ROLLBACK");
    private static final Set<String> EXECUTION_RESULTS = Set.of("SUCCESS", "FAILED", "SKIPPED");

    private final StorageExpansionRequestRepository repository;
    private final StorageExpansionExecutionRepository executionRepository;
    private final StorageExpansionPostRunVerifier postRunVerifier;
    private final StorageExpansionExecutionLogSanitizer executionLogSanitizer;

    public StorageExpansionExecutionSupport(
            StorageExpansionRequestRepository repository,
            StorageExpansionExecutionRepository executionRepository,
            StorageExpansionPostRunVerifier postRunVerifier,
            StorageExpansionExecutionLogSanitizer executionLogSanitizer
    ) {
        this.repository = repository;
        this.executionRepository = executionRepository;
        this.postRunVerifier = postRunVerifier;
        this.executionLogSanitizer = executionLogSanitizer;
    }

    public String sanitizeCommand(String command) {
        return executionLogSanitizer.command(command);
    }

    public String sanitizeOutput(String output) {
        return executionLogSanitizer.output(output);
    }

    public String sanitizeNotes(String notes) {
        return executionLogSanitizer.notes(notes);
    }

    public String normalizeExecutionType(String executionType) {
        String value = executionType == null ? "" : executionType.trim().toUpperCase(Locale.ROOT);
        if (!EXECUTION_TYPES.contains(value)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion executionType is invalid.");
        }
        return value;
    }

    public String normalizeExecutionResult(String result) {
        String value = result == null ? "" : result.trim().toUpperCase(Locale.ROOT);
        if (!EXECUTION_RESULTS.contains(value)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion execution result is invalid.");
        }
        return value;
    }

    public String normalizeDryRunExecutionType(String executionType) {
        String value = normalizeExecutionType(executionType);
        if (!Set.of("HELM_DIFF", "KUBECTL_DIFF").contains(value)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion dry-run executionType must be HELM_DIFF or KUBECTL_DIFF.");
        }
        return value;
    }

    public String normalizeApplyRunType(String applyType) {
        String value = applyType == null ? "" : applyType.trim().toUpperCase(Locale.ROOT);
        if (!Set.of("KUBECTL_APPLY", "HELM_UPGRADE").contains(value)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion applyType must be KUBECTL_APPLY or HELM_UPGRADE.");
        }
        return value;
    }

    public String normalizeRollbackRunType(String rollbackType) {
        String value = rollbackType == null ? "" : rollbackType.trim().toUpperCase(Locale.ROOT);
        if (!Set.of("KUBECTL_ROLLOUT_UNDO", "HELM_ROLLBACK").contains(value)) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "Storage expansion rollbackType must be KUBECTL_ROLLOUT_UNDO or HELM_ROLLBACK.");
        }
        return value;
    }

    public Integer normalizeHelmRevision(Integer revision) {
        if (revision == null) {
            return null;
        }
        if (revision < 1 || revision > 999999) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "rollback helmRevision must be between 1 and 999999.");
        }
        return revision;
    }

    public String normalizeKubectlRollbackTarget(String target) {
        String normalized = normalizeOptionalText(target, 128, "rollback kubectlTarget");
        if (normalized == null) {
            return "statefulset/osmu-minio";
        }
        if (!normalized.matches("[A-Za-z0-9._/-]+")) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "rollback kubectlTarget contains unsupported characters.");
        }
        return normalized;
    }

    public String normalizeDryRunOutput(String output, String result) {
        String normalized = normalizeOptionalText(output, MAX_EXECUTION_OUTPUT_LENGTH, "dry-run output");
        if (!"SKIPPED".equals(result) && normalized == null) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "dry-run output is required unless result is SKIPPED.");
        }
        return normalized;
    }

    public String normalizeOptionalText(String value, int maxLength, String fieldName) {
        String normalized = value == null ? "" : value.trim();
        if (normalized.isBlank()) {
            return null;
        }
        if (normalized.length() > maxLength) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "%s must be %d characters or fewer.".formatted(fieldName, maxLength));
        }
        return normalized;
    }

    public String normalizeArtifactSha256(String value) {
        String normalized = normalizeOptionalText(value, 128, "execution artifactSha256");
        if (normalized == null) {
            return null;
        }
        if (!normalized.matches("[0-9a-fA-F]{64}")) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "execution artifactSha256 must be a 64-character SHA-256 hex string.");
        }
        return normalized.toLowerCase(Locale.ROOT);
    }

    public String normalizeRequiredHttpUrl(String value, String fieldName) {
        String normalized = normalizeOptionalHttpUrl(value, fieldName);
        if (normalized == null) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "%s is required.".formatted(fieldName));
        }
        return normalized;
    }

    public String normalizeOptionalHttpUrl(String value, String fieldName) {
        String normalized = normalizeOptionalText(value, MAX_EXECUTION_URL_LENGTH, fieldName);
        if (normalized == null) {
            return null;
        }
        String lower = normalized.toLowerCase(Locale.ROOT);
        if (!lower.startsWith("https://") && !lower.startsWith("http://")) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "%s must be an HTTP(S) URL.".formatted(fieldName));
        }
        return normalized;
    }

    public String normalizeMergeSha(String value) {
        String normalized = normalizeOptionalText(value, 64, "gitOps mergeSha");
        if (normalized == null) {
            return null;
        }
        if (!normalized.matches("[0-9a-fA-F]{7,64}")) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, "gitOps mergeSha must be a 7 to 64 character Git SHA.");
        }
        return normalized.toLowerCase(Locale.ROOT);
    }

    public String gitOpsPrCommand(StorageExpansionGitOpsPlanResponse plan) {
        return "git checkout -b %s && git add %s && git commit -m \"%s\" && gh pr create --title \"%s\""
                .formatted(
                        plan.branchName(),
                        String.join(" ", plan.changedFiles()),
                        plan.commitMessage(),
                        plan.pullRequestTitle()
                );
    }

    public String dryRunCommand(StorageExpansionExecutionPlanResponse plan, String executionType) {
        if ("HELM_DIFF".equals(executionType)) {
            return plan.suggestedCommands().stream()
                    .filter(command -> command.startsWith("helm diff "))
                    .findFirst()
                    .orElse("helm diff upgrade osmu-minio ./infra/helm/osmu -f osmu-storage-expansion-%s-bundle.yaml".formatted(plan.poolName()));
        }
        return plan.suggestedCommands().stream()
                .filter(command -> command.startsWith("kubectl -n osmu diff "))
                .findFirst()
                .orElse("kubectl -n osmu diff -f osmu-storage-expansion-%s-bundle.yaml".formatted(plan.poolName()));
    }

    public String dryRunOutput(StorageExpansionExecutionPlanResponse plan, String operatorOutput) {
        return """
                Storage expansion dry-run evidence.
                Pool: %s
                Artifact sha256: %s
                Reference only: %s

                Output:
                %s
                """.formatted(
                plan.poolName(),
                plan.artifactSha256(),
                plan.referenceOnly(),
                operatorOutput == null ? "SKIPPED" : operatorOutput
        );
    }

    public String runnerNotes(StorageExpansionDryRunRunner.Result result) {
        String exitCode = result.exitCode() == null ? "-" : String.valueOf(result.exitCode());
        return "runner=%s, exitCode=%s, timedOut=%s".formatted(result.result(), exitCode, result.timedOut());
    }

    public String applyRunnerNotes(String applyType, StorageExpansionApplyRunner.Result result) {
        String exitCode = result.exitCode() == null ? "-" : String.valueOf(result.exitCode());
        return "applyType=%s, runner=%s, exitCode=%s, timedOut=%s".formatted(applyType, result.result(), exitCode, result.timedOut());
    }

    public String rollbackRunnerNotes(
            String rollbackType,
            Integer helmRevision,
            String kubectlTarget,
            StorageExpansionRollbackRunner.Result result
    ) {
        String exitCode = result.exitCode() == null ? "-" : String.valueOf(result.exitCode());
        String target = "HELM_ROLLBACK".equals(rollbackType)
                ? "helmRevision=" + (helmRevision == null ? "-" : helmRevision)
                : "kubectlTarget=" + kubectlTarget;
        return "rollbackType=%s, %s, runner=%s, exitCode=%s, timedOut=%s"
                .formatted(rollbackType, target, result.result(), exitCode, result.timedOut());
    }

    public String gitOpsPrRunnerNotes(StorageExpansionGitOpsPrRunner.Result result) {
        String exitCode = result.exitCode() == null ? "-" : String.valueOf(result.exitCode());
        String externalUrl = result.externalUrl() == null ? "-" : result.externalUrl();
        String failureReason = result.failureReason() == null ? "-" : result.failureReason();
        return "gitOpsPrRunner=%s, exitCode=%s, timedOut=%s, externalUrl=%s, failureReason=%s"
                .formatted(result.result(), exitCode, result.timedOut(), externalUrl, failureReason);
    }

    public StorageExpansionPostRunVerification verifyAfterSuccessfulRun(String phase, long requestId, String runnerResult) {
        if (!"SUCCESS".equals(runnerResult)) {
            return null;
        }
        return postRunVerifier.verify(phase, requestId, repository.isHealthy() && executionRepository.isHealthy());
    }

    public String finalRunnerResult(String runnerResult, StorageExpansionPostRunVerification verification) {
        return verification != null && !verification.success() ? "FAILED" : runnerResult;
    }

    public String appendPostRunVerification(String output, StorageExpansionPostRunVerification verification) {
        if (verification == null) {
            return output;
        }
        String base = output == null || output.isBlank() ? "" : output.stripTrailing() + "\n\n";
        return base + verification.summary();
    }

    public String appendPostRunNotes(String notes, StorageExpansionPostRunVerification verification) {
        if (verification == null) {
            return notes;
        }
        String base = notes == null || notes.isBlank() ? "" : notes.stripTrailing() + "\n";
        return limitExecutionNotes(base + verification.notes());
    }

    public String gitOpsPrOutput(
            StorageExpansionGitOpsPlanResponse plan,
            String externalUrl,
            String mergeSha,
            String pipelineUrl
    ) {
        String changedFiles = String.join("\n", plan.changedFiles().stream().map(file -> "- " + file).toList());
        String reviewChecklist = String.join("\n", plan.reviewChecklist().stream().map(item -> "- " + item).toList());
        return """
                GitOps PR evidence recorded.
                PR: %s
                Pipeline: %s
                Merge SHA: %s
                Artifact sha256: %s
                Branch: %s
                Commit: %s

                Changed files:
                %s

                Review checklist:
                %s
                """.formatted(
                externalUrl,
                pipelineUrl == null ? "-" : pipelineUrl,
                mergeSha == null ? "-" : mergeSha,
                plan.artifactSha256(),
                plan.branchName(),
                plan.commitMessage(),
                changedFiles,
                reviewChecklist
        );
    }

    public String gitOpsPrNotes(String mergeSha, String pipelineUrl, String operatorNotes) {
        StringBuilder notes = new StringBuilder();
        if (mergeSha != null) {
            notes.append("mergeSha=").append(mergeSha);
        }
        if (pipelineUrl != null) {
            if (!notes.isEmpty()) {
                notes.append('\n');
            }
            notes.append("pipelineUrl=").append(pipelineUrl);
        }
        if (operatorNotes != null) {
            if (!notes.isEmpty()) {
                notes.append('\n');
            }
            notes.append(operatorNotes);
        }
        return notes.isEmpty() ? null : limitExecutionNotes(notes.toString());
    }

    public String appliedEvidenceFromExecution(StorageExpansionExecutionRecord execution) {
        String source = firstPresent(
                execution.externalUrl(),
                execution.command(),
                execution.artifactSha256(),
                execution.notes(),
                "execution-" + execution.id()
        );
        String evidence = "execution %s #%d: %s".formatted(execution.executionType(), execution.id(), source);
        return evidence.length() <= MAX_APPLIED_EVIDENCE_LENGTH
                ? evidence
                : evidence.substring(0, MAX_APPLIED_EVIDENCE_LENGTH);
    }

    private String limitExecutionNotes(String value) {
        if (value.length() > MAX_EXECUTION_NOTES_LENGTH) {
            throw new ApiException(
                    ApiErrorCode.VALIDATION_ERROR,
                    "gitOps notes must be %d characters or fewer after evidence fields.".formatted(MAX_EXECUTION_NOTES_LENGTH)
            );
        }
        return value;
    }

    private String firstPresent(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value.trim();
            }
        }
        return "-";
    }
}
