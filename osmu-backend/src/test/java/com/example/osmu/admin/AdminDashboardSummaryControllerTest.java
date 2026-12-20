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


class AdminDashboardSummaryControllerTest extends AdminDashboardSummaryTestSupport {

    @Test
    void adminCanReadDashboardSummary() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");

        mockMvc.perform(get("/api/admin/dashboard/summary")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.usage.totalQuotaBytes").isNumber())
                .andExpect(jsonPath("$.data.usage.usedBytes").isNumber())
                .andExpect(jsonPath("$.data.system.backend").value("UP"))
                .andExpect(jsonPath("$.data.system.database").value("UP"))
                .andExpect(jsonPath("$.data.system.storage").value("UP"))
                .andExpect(jsonPath("$.data.system.accessKeyProvisioner").value("UP"))
                .andExpect(jsonPath("$.data.system.metadataEngine").value("in-memory"))
                .andExpect(jsonPath("$.data.system.storageEngine").value("in-memory"))
                .andExpect(jsonPath("$.data.backup.status").value("DRILL_PENDING"))
                .andExpect(jsonPath("$.data.backup.metadataStore").value("in-memory"))
                .andExpect(jsonPath("$.data.backup.objectStore").value("in-memory"))
                .andExpect(jsonPath("$.data.retention.enabled").isBoolean())
                .andExpect(jsonPath("$.data.shareAnalytics.totalLinks").isNumber())
                .andExpect(jsonPath("$.data.shareAnalytics.recentLinks").isArray())
                .andExpect(jsonPath("$.data.quota.policyCount").isNumber())
                .andExpect(jsonPath("$.data.quota.topPolicies").isArray())
                .andExpect(jsonPath("$.data.readiness.status").value("REVIEW"))
                .andExpect(jsonPath("$.data.readiness.runtimeProfile").value("Local demo runtime"))
                .andExpect(jsonPath("$.data.readiness.blockerCount").value(0))
                .andExpect(jsonPath("$.data.readiness.warningCount").isNumber())
                .andExpect(jsonPath("$.data.readiness.blockers").isArray())
                .andExpect(jsonPath("$.data.readiness.warnings").isArray())
                .andExpect(jsonPath("$.data.readiness.severitySummaries").isArray())
                .andExpect(jsonPath("$.data.readiness.severitySummaries[0].severity").value("WARNING"))
                .andExpect(jsonPath("$.data.readiness.categorySummaries").isArray())
                .andExpect(jsonPath("$.data.readiness.categorySummaries[0].category").value("RUNTIME"))
                .andExpect(jsonPath("$.data.readiness.categorySummaries[0].warningCount").isNumber())
                .andExpect(jsonPath("$.data.readiness.items").isArray())
                .andExpect(jsonPath("$.data.readiness.items[0].severity").value("WARNING"))
                .andExpect(jsonPath("$.data.readiness.items[0].category").value("RUNTIME"))
                .andExpect(jsonPath("$.data.readiness.items[0].code").value("METADATA_ENGINE"))
                .andExpect(jsonPath("$.data.readiness.items[0].targetPage").value("dashboard"))
                .andExpect(jsonPath("$.data.readiness.items[0].targetPanel").value("dashboard-widget-runtime"))
                .andExpect(jsonPath("$.data.readiness.generatedAt").exists())
                .andExpect(jsonPath("$.data.dataFlow.traffic.uploadedBytes").isNumber())
                .andExpect(jsonPath("$.data.dataFlow.traffic.downloadedBytes").isNumber())
                .andExpect(jsonPath("$.data.dataFlow.traffic.copiedBytes").isNumber())
                .andExpect(jsonPath("$.data.dataFlow.traffic.internalBytes").isNumber())
                .andExpect(jsonPath("$.data.dataFlow.operations.uploadCount").isNumber())
                .andExpect(jsonPath("$.data.dataFlow.operations.copyCount").isNumber())
                .andExpect(jsonPath("$.data.dataFlow.operations.failureCount").isNumber())
                .andExpect(jsonPath("$.data.dataFlow.topBuckets").isArray())
                .andExpect(jsonPath("$.data.dataFlow.trendPoints").isArray())
                .andExpect(jsonPath("$.data.dataFlow.recentEvents").isArray())
                .andExpect(jsonPath("$.data.recentAuditLogs.items").isArray())
                .andExpect(jsonPath("$.data.generatedAt").exists());
    }

    @Test
    void adminCanReadStorageBackendStatus() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");

        mockMvc.perform(get("/api/admin/storage/backend-status")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.mode").value("in-memory"))
                .andExpect(jsonPath("$.data.metadataMode").value("in-memory"))
                .andExpect(jsonPath("$.data.storageHealthy").value(true))
                .andExpect(jsonPath("$.data.accessKeyProvisionerHealthy").value(true))
                .andExpect(jsonPath("$.data.bucketCount").isNumber())
                .andExpect(jsonPath("$.data.objectCount").isNumber())
                .andExpect(jsonPath("$.data.usedBytes").isNumber())
                .andExpect(jsonPath("$.data.quotaBytes").isNumber())
                .andExpect(jsonPath("$.data.remainingBytes").isNumber())
                .andExpect(jsonPath("$.data.directMetricTotalBytes").value(0))
                .andExpect(jsonPath("$.data.directMetricFreeBytes").value(0))
                .andExpect(jsonPath("$.data.capacitySource").value("bucket_metadata_usage"))
                .andExpect(jsonPath("$.data.directStorageMetricsEnabled").value(false))
                .andExpect(jsonPath("$.data.minioAdminMetricsEnabled").value(false))
                .andExpect(jsonPath("$.data.directStorageMetricsStatus").value("DISABLED"))
                .andExpect(jsonPath("$.data.directStorageMetricsSource").value("disabled"))
                .andExpect(jsonPath("$.data.directStorageMetricsDetail").value("Direct MinIO capacity metrics are disabled."))
                .andExpect(jsonPath("$.data.directStorageMetricNames").isArray())
                .andExpect(jsonPath("$.data.readiness").value("DEMO_ONLY"))
                .andExpect(jsonPath("$.data.pendingGates").isArray())
                .andExpect(jsonPath("$.data.generatedAt").exists());
    }


    @Test
    void dashboardSummaryReflectsRecordedRestoreDrillEvidence() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");

        mockMvc.perform(post("/api/admin/backup/restore-drill-evidence")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "environment": "kubernetes-drill",
                                  "operator": "admin",
                                  "result": "SUCCESS",
                                  "startedAt": "2026-06-15T10:00:00+09:00",
                                  "completedAt": "2026-06-15T10:30:00+09:00",
                                  "backupTimestamp": "2026-06-15T00:00:00+09:00",
                                  "metadataRowCount": 42,
                                  "objectCount": 7,
                                  "objectBytes": 8192,
                                  "evidenceUri": "osmu-run/latest-kubernetes-dr-finalize.json",
                                  "gaps": []
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.statusImpact").value("READY_GATE_SATISFIED"));

        mockMvc.perform(get("/api/admin/dashboard/summary")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.backup.restoreDrillExecuted").value(true))
                .andExpect(jsonPath("$.data.backup.lastRestoreDrillAt").exists())
                .andExpect(jsonPath("$.data.backup.latestRestoreDrillEvidence.environment").value("kubernetes-drill"))
                .andExpect(jsonPath("$.data.backup.latestRestoreDrillEvidence.result").value("SUCCESS"))
                .andExpect(jsonPath("$.data.backup.pendingGates").value(not(hasItem("Successful restore drill evidence has not been recorded."))))
                .andExpect(jsonPath("$.data.readiness.warnings").value(not(hasItem("Successful restore drill evidence has not been recorded."))));
    }

    @Test
    void adminCanRefreshDashboardReadinessOnly() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");

        mockMvc.perform(get("/api/admin/dashboard/readiness")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REVIEW"))
                .andExpect(jsonPath("$.data.runtimeProfile").value("Local demo runtime"))
                .andExpect(jsonPath("$.data.severitySummaries[0].severity").value("WARNING"))
                .andExpect(jsonPath("$.data.categorySummaries[0].category").value("RUNTIME"))
                .andExpect(jsonPath("$.data.items").isArray())
                .andExpect(jsonPath("$.data.items[0].category").value("RUNTIME"))
                .andExpect(jsonPath("$.data.items[0].targetPanel").value("dashboard-widget-runtime"))
                .andExpect(jsonPath("$.data.generatedAt").exists());
    }

}
