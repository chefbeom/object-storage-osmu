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


class AdminDashboardDataFlowControllerTest extends AdminDashboardSummaryTestSupport {

    @Test
    void adminCanReadDataFlowMonitoring() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");

        mockMvc.perform(get("/api/admin/monitoring/data-flow")
                        .param("bucketName", "media")
                        .param("actorId", "admin")
                        .param("source", "rest")
                        .param("operation", "upload")
                        .param("status", "SUCCESS")
                        .param("from", "2026-06-18T00:00:00Z")
                        .param("to", "2026-06-19T00:00:00Z")
                        .param("limit", "25")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.traffic.uploadedBytes").isNumber())
                .andExpect(jsonPath("$.data.traffic.downloadedBytes").isNumber())
                .andExpect(jsonPath("$.data.traffic.copiedBytes").isNumber())
                .andExpect(jsonPath("$.data.operations.totalCount").isNumber())
                .andExpect(jsonPath("$.data.operations.copyCount").isNumber())
                .andExpect(jsonPath("$.data.topBuckets").isArray())
                .andExpect(jsonPath("$.data.trendPoints").isArray())
                .andExpect(jsonPath("$.data.recentEvents").isArray())
                .andExpect(jsonPath("$.data.generatedAt").exists());
    }

    @Test
    void adminCanReadDataFlowStorageStatus() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");

        mockMvc.perform(get("/api/admin/monitoring/data-flow/storage-status")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.mode").value("DATA_FLOW_STORAGE_STATUS"))
                .andExpect(jsonPath("$.data.metadataMode").value("in-memory"))
                .andExpect(jsonPath("$.data.repositoryHealthy").value(true))
                .andExpect(jsonPath("$.data.eventRowCount").isNumber())
                .andExpect(jsonPath("$.data.dailyRollupRowCount").isNumber())
                .andExpect(jsonPath("$.data.monthlyRollupRowCount").isNumber())
                .andExpect(jsonPath("$.data.summaryEventScanLimit").value(10000))
                .andExpect(jsonPath("$.data.dailyRollupWindowLimitDays").value(366))
                .andExpect(jsonPath("$.data.monthlyRollupWindowLimitMonths").value(60))
                .andExpect(jsonPath("$.data.aggregateStoreReady").value(true))
                .andExpect(jsonPath("$.data.partitionedOrTimeSeriesStoreEnabled").value(false))
                .andExpect(jsonPath("$.data.readiness").value("DEMO_ONLY"))
                .andExpect(jsonPath("$.data.generatedAt").exists());
    }

    @Test
    void adminCanExportDataFlowMonitoringCsv() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");

        mockMvc.perform(get("/api/admin/monitoring/data-flow/export.csv")
                        .param("bucketName", "media")
                        .param("actorId", "admin")
                        .param("source", "rest")
                        .param("operation", "upload")
                        .param("status", "SUCCESS")
                        .param("from", "2026-06-18T00:00:00Z")
                        .param("to", "2026-06-19T00:00:00Z")
                        .param("limit", "25")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"osmu-data-flow.csv\""))
                .andExpect(content().contentTypeCompatibleWith("text/csv"))
                .andExpect(content().string(org.hamcrest.Matchers.startsWith("createdAt,eventType,operation,direction,bucketName,objectKey,actorId,status,sizeBytes,source,message\n")));
    }

    @Test
    void adminCanReadDataFlowDailyRollup() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");

        mockMvc.perform(get("/api/admin/monitoring/data-flow/daily-rollup")
                        .param("bucketName", "media")
                        .param("actorId", "admin")
                        .param("source", "rest")
                        .param("operation", "upload")
                        .param("status", "SUCCESS")
                        .param("from", "2026-06-18T00:00:00Z")
                        .param("to", "2026-06-19T00:00:00Z")
                        .param("days", "14")
                        .param("limit", "25")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.mode").value("DATA_FLOW_DAILY_ROLLUP"))
                .andExpect(jsonPath("$.data.granularity").value("UTC_DAY"))
                .andExpect(jsonPath("$.data.dayWindow").value(14))
                .andExpect(jsonPath("$.data.pointLimit").value(25))
                .andExpect(jsonPath("$.data.pointCount").isNumber())
                .andExpect(jsonPath("$.data.points").isArray())
                .andExpect(jsonPath("$.data.storagePolicy", org.hamcrest.Matchers.containsString("data_flow_events")))
                .andExpect(jsonPath("$.data.generatedAt").exists());
    }

    @Test
    void adminCanMaterializeDataFlowDailyRollup() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");

        mockMvc.perform(post("/api/admin/monitoring/data-flow/daily-rollup/materialize")
                        .param("bucketName", "media")
                        .param("actorId", "admin")
                        .param("source", "rest")
                        .param("operation", "upload")
                        .param("status", "SUCCESS")
                        .param("from", "2026-06-18T00:00:00Z")
                        .param("to", "2026-06-19T00:00:00Z")
                        .param("days", "14")
                        .param("limit", "25")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.mode").value("DATA_FLOW_DAILY_ROLLUP_MATERIALIZATION"))
                .andExpect(jsonPath("$.data.granularity").value("UTC_DAY"))
                .andExpect(jsonPath("$.data.dayWindow").value(14))
                .andExpect(jsonPath("$.data.pointLimit").value(25))
                .andExpect(jsonPath("$.data.pointCount").isNumber())
                .andExpect(jsonPath("$.data.storedPointCount").isNumber())
                .andExpect(jsonPath("$.data.storagePolicy", org.hamcrest.Matchers.containsString("data_flow_daily_rollups")))
                .andExpect(jsonPath("$.data.generatedAt").exists());
    }

    @Test
    void adminCanReadMaterializedDataFlowDailyRollup() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");

        mockMvc.perform(get("/api/admin/monitoring/data-flow/daily-rollup/materialized")
                        .param("bucketName", "media")
                        .param("actorId", "admin")
                        .param("source", "rest")
                        .param("operation", "upload")
                        .param("status", "SUCCESS")
                        .param("from", "2026-06-18T00:00:00Z")
                        .param("to", "2026-06-19T00:00:00Z")
                        .param("days", "14")
                        .param("limit", "25")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.mode").value("DATA_FLOW_DAILY_ROLLUP_MATERIALIZED"))
                .andExpect(jsonPath("$.data.granularity").value("UTC_DAY"))
                .andExpect(jsonPath("$.data.dayWindow").value(14))
                .andExpect(jsonPath("$.data.pointLimit").value(25))
                .andExpect(jsonPath("$.data.pointCount").isNumber())
                .andExpect(jsonPath("$.data.storagePolicy", org.hamcrest.Matchers.containsString("data_flow_daily_rollups")))
                .andExpect(jsonPath("$.data.generatedAt").exists());
    }

    @Test
    void adminCanExportDataFlowDailyRollupCsv() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");

        mockMvc.perform(get("/api/admin/monitoring/data-flow/daily-rollup/export.csv")
                        .param("bucketName", "media")
                        .param("actorId", "admin")
                        .param("source", "rest")
                        .param("operation", "upload")
                        .param("status", "SUCCESS")
                        .param("from", "2026-06-18T00:00:00Z")
                        .param("to", "2026-06-19T00:00:00Z")
                        .param("days", "14")
                        .param("limit", "25")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"osmu-data-flow-daily-rollup.csv\""))
                .andExpect(content().contentTypeCompatibleWith("text/csv"))
                .andExpect(content().string(org.hamcrest.Matchers.startsWith("day,bucketName,source,operation,successCount,failureCount,cancelCount,totalCount,uploadedBytes,downloadedBytes,copiedBytes,totalBytes\n")));
    }

    @Test
    void adminCanExportMaterializedDataFlowDailyRollupCsv() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");

        mockMvc.perform(get("/api/admin/monitoring/data-flow/daily-rollup/materialized/export.csv")
                        .param("bucketName", "media")
                        .param("actorId", "admin")
                        .param("source", "rest")
                        .param("operation", "upload")
                        .param("status", "SUCCESS")
                        .param("from", "2026-06-18T00:00:00Z")
                        .param("to", "2026-06-19T00:00:00Z")
                        .param("days", "14")
                        .param("limit", "25")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"osmu-data-flow-daily-rollup-materialized.csv\""))
                .andExpect(content().contentTypeCompatibleWith("text/csv"))
                .andExpect(content().string(org.hamcrest.Matchers.startsWith("day,bucketName,source,operation,successCount,failureCount,cancelCount,totalCount,uploadedBytes,downloadedBytes,copiedBytes,totalBytes\n")));
    }

    @Test
    void adminCanReadDataFlowMonthlyRollup() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");

        mockMvc.perform(get("/api/admin/monitoring/data-flow/monthly-rollup")
                        .param("bucketName", "media")
                        .param("actorId", "admin")
                        .param("source", "rest")
                        .param("operation", "upload")
                        .param("status", "SUCCESS")
                        .param("from", "2026-01-01T00:00:00Z")
                        .param("to", "2026-06-30T00:00:00Z")
                        .param("months", "6")
                        .param("limit", "25")
                        .param("materialized", "true")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.mode").value("DATA_FLOW_MONTHLY_ROLLUP_MATERIALIZED"))
                .andExpect(jsonPath("$.data.rollupSource").value("DATA_FLOW_DAILY_ROLLUP_MATERIALIZED"))
                .andExpect(jsonPath("$.data.granularity").value("UTC_MONTH"))
                .andExpect(jsonPath("$.data.monthWindow").value(6))
                .andExpect(jsonPath("$.data.pointLimit").value(25))
                .andExpect(jsonPath("$.data.pointCount").isNumber())
                .andExpect(jsonPath("$.data.points").isArray())
                .andExpect(jsonPath("$.data.note", org.hamcrest.Matchers.containsString("not AWS billing parity")))
                .andExpect(jsonPath("$.data.generatedAt").exists());
    }

    @Test
    void adminCanMaterializeDataFlowMonthlyRollup() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");

        mockMvc.perform(post("/api/admin/monitoring/data-flow/monthly-rollup/materialize")
                        .param("bucketName", "media")
                        .param("actorId", "admin")
                        .param("source", "rest")
                        .param("operation", "upload")
                        .param("status", "SUCCESS")
                        .param("from", "2026-01-01T00:00:00Z")
                        .param("to", "2026-06-30T00:00:00Z")
                        .param("months", "6")
                        .param("limit", "25")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.mode").value("DATA_FLOW_MONTHLY_ROLLUP_MATERIALIZATION"))
                .andExpect(jsonPath("$.data.rollupSource").value("DATA_FLOW_DAILY_ROLLUP_MATERIALIZED"))
                .andExpect(jsonPath("$.data.granularity").value("UTC_MONTH"))
                .andExpect(jsonPath("$.data.monthWindow").value(6))
                .andExpect(jsonPath("$.data.pointLimit").value(25))
                .andExpect(jsonPath("$.data.pointCount").isNumber())
                .andExpect(jsonPath("$.data.storedPointCount").isNumber())
                .andExpect(jsonPath("$.data.storagePolicy", org.hamcrest.Matchers.containsString("data_flow_monthly_rollups")))
                .andExpect(jsonPath("$.data.generatedAt").exists());
    }

    @Test
    void adminCanReadMaterializedDataFlowMonthlyRollup() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");

        mockMvc.perform(get("/api/admin/monitoring/data-flow/monthly-rollup/materialized")
                        .param("bucketName", "media")
                        .param("actorId", "admin")
                        .param("source", "rest")
                        .param("operation", "upload")
                        .param("status", "SUCCESS")
                        .param("from", "2026-01-01T00:00:00Z")
                        .param("to", "2026-06-30T00:00:00Z")
                        .param("months", "6")
                        .param("limit", "25")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.mode").value("DATA_FLOW_MONTHLY_ROLLUP_STORED"))
                .andExpect(jsonPath("$.data.rollupSource").value("DATA_FLOW_MONTHLY_ROLLUPS"))
                .andExpect(jsonPath("$.data.granularity").value("UTC_MONTH"))
                .andExpect(jsonPath("$.data.monthWindow").value(6))
                .andExpect(jsonPath("$.data.pointLimit").value(25))
                .andExpect(jsonPath("$.data.pointCount").isNumber())
                .andExpect(jsonPath("$.data.storagePolicy", org.hamcrest.Matchers.containsString("data_flow_monthly_rollups")))
                .andExpect(jsonPath("$.data.generatedAt").exists());
    }

    @Test
    void adminCanExportDataFlowMonthlyRollupCsv() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");

        mockMvc.perform(get("/api/admin/monitoring/data-flow/monthly-rollup/export.csv")
                        .param("bucketName", "media")
                        .param("actorId", "admin")
                        .param("source", "rest")
                        .param("operation", "upload")
                        .param("status", "SUCCESS")
                        .param("from", "2026-01-01T00:00:00Z")
                        .param("to", "2026-06-30T00:00:00Z")
                        .param("months", "6")
                        .param("limit", "25")
                        .param("materialized", "true")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"osmu-data-flow-monthly-rollup.csv\""))
                .andExpect(content().contentTypeCompatibleWith("text/csv"))
                .andExpect(content().string(org.hamcrest.Matchers.startsWith("month,bucketName,source,operation,successCount,failureCount,cancelCount,totalCount,uploadedBytes,downloadedBytes,copiedBytes,totalBytes\n")));
    }

    @Test
    void adminCanExportMaterializedDataFlowMonthlyRollupCsv() throws Exception {
        String adminToken = loginAndReturnAccessToken("admin", "password");

        mockMvc.perform(get("/api/admin/monitoring/data-flow/monthly-rollup/materialized/export.csv")
                        .param("bucketName", "media")
                        .param("actorId", "admin")
                        .param("source", "rest")
                        .param("operation", "upload")
                        .param("status", "SUCCESS")
                        .param("from", "2026-01-01T00:00:00Z")
                        .param("to", "2026-06-30T00:00:00Z")
                        .param("months", "6")
                        .param("limit", "25")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"osmu-data-flow-monthly-rollup-materialized.csv\""))
                .andExpect(content().contentTypeCompatibleWith("text/csv"))
                .andExpect(content().string(org.hamcrest.Matchers.startsWith("month,bucketName,source,operation,successCount,failureCount,cancelCount,totalCount,uploadedBytes,downloadedBytes,copiedBytes,totalBytes\n")));
    }

}
