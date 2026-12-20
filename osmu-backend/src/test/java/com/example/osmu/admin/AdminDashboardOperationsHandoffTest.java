package com.example.osmu.admin;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasItems;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;


class AdminDashboardOperationsHandoffTest extends AdminDashboardSummaryTestSupport {

    @Test
    void dashboardReadinessKeepsKubernetesSyncWarningUntilSourceReportReady() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");
        Files.createDirectories(Path.of(".osmu-run"));
        Files.writeString(
                Path.of(".osmu-run/latest-kubernetes-operations-report-sync.json"),
                """
                        {
                          "formatVersion": "osmu.kubernetes-operations-report-sync.v1",
                          "generatedAt": "2026-06-16T08:50:40+09:00",
                          "result": "applied",
                          "namespace": "osmu",
                          "configMapName": "osmu-operations-reports",
                          "configMapKey": "latest-operations-readiness-convergence.json",
                          "sourceReportPath": ".osmu-run/latest-operations-readiness-convergence.json",
                          "sourceReportFormatVersion": "osmu.operations-readiness-convergence.v1",
                          "sourceReportResult": "action-required",
                          "sourceReportBytes": 5249,
                          "sourceReportSha256": "abc123",
                          "dataFlowQueryRetentionBudgetResult": "passed",
                          "dataFlowQueryRetentionBudgetStoragePlanResult": "passed",
                          "dataFlowQueryRetentionBudgetCandidateStore": "MARIADB_PARTITION",
                          "dataFlowQueryRetentionBudgetTargetP95QueryLatencyMs": 500,
                          "dataFlowQueryRetentionBudgetObservedP95QueryLatencyMs": 420,
                          "dataFlowQueryRetentionBudgetRetentionBudgetSeconds": 30,
                          "dataFlowQueryRetentionBudgetFailureCount": 0,
                          "dataFlowQueryRetentionBudgetCheckCount": 8,
                          "dataFlowQueryRetentionBudgetBytes": 1024,
                          "dataFlowQueryRetentionBudgetSha256": "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
                          "clientDryRunCommand": "kubectl -n osmu create configmap osmu-operations-reports --dry-run=client -o yaml",
                          "serverDryRunCommand": "kubectl -n osmu create configmap osmu-operations-reports --dry-run=server -o yaml",
                          "applyCommand": "kubectl apply -f -",
                          "checkCount": 1,
                          "failedCount": 0,
                          "checks": [
                            {
                              "name": "report-file-exists",
                              "passed": true,
                              "summary": "Report file exists.",
                              "command": "",
                              "exitCode": 0
                            }
                          ],
                          "safetyPolicy": "No implicit Kubernetes writes."
                        }
                        """
        );

        mockMvc.perform(get("/api/admin/dashboard/readiness")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[*].code").value(hasItem("KUBERNETES_OPERATIONS_REPORT_SYNC")))
                .andExpect(jsonPath("$.data.items[*].message").value(hasItem("Kubernetes operations report sync is applied: namespace=osmu, configMap=osmu-operations-reports, failedCount=0. sourceReportResult=action-required.")))
                .andExpect(jsonPath("$.data.kubernetesOperationsReportSync.result").value("applied"))
                .andExpect(jsonPath("$.data.kubernetesOperationsReportSync.failedCount").value(0))
                .andExpect(jsonPath("$.data.kubernetesOperationsReportSync.sourceReportResult").value("action-required"));

        Files.writeString(
                Path.of(".osmu-run/latest-kubernetes-operations-report-sync.json"),
                """
                        {
                          "formatVersion": "osmu.kubernetes-operations-report-sync.v1",
                          "generatedAt": "2026-06-16T08:55:40+09:00",
                          "result": "applied",
                          "namespace": "osmu",
                          "configMapName": "osmu-operations-reports",
                          "configMapKey": "latest-operations-readiness-convergence.json",
                          "sourceReportPath": ".osmu-run/latest-operations-readiness-convergence.json",
                          "sourceReportFormatVersion": "osmu.operations-readiness-convergence.v1",
                          "sourceReportResult": "ready",
                          "sourceReportBytes": 5249,
                          "sourceReportSha256": "def456",
                          "clientDryRunCommand": "kubectl -n osmu create configmap osmu-operations-reports --dry-run=client -o yaml",
                          "serverDryRunCommand": "kubectl -n osmu create configmap osmu-operations-reports --dry-run=server -o yaml",
                          "applyCommand": "kubectl apply -f -",
                          "checkCount": 1,
                          "failedCount": 0,
                          "checks": [
                            {
                              "name": "report-file-exists",
                              "passed": true,
                              "summary": "Report file exists.",
                              "command": "",
                              "exitCode": 0
                            }
                          ],
                          "safetyPolicy": "No implicit Kubernetes writes."
                        }
                        """
        );

        mockMvc.perform(get("/api/admin/dashboard/readiness")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[*].code").value(not(hasItem("KUBERNETES_OPERATIONS_REPORT_SYNC"))))
                .andExpect(jsonPath("$.data.kubernetesOperationsReportSync.result").value("applied"))
                .andExpect(jsonPath("$.data.kubernetesOperationsReportSync.failedCount").value(0))
                .andExpect(jsonPath("$.data.kubernetesOperationsReportSync.sourceReportResult").value("ready"));
    }
}
