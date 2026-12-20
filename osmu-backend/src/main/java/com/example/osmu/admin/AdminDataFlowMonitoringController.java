package com.example.osmu.admin;

import com.example.osmu.common.api.ApiResponse;
import com.example.osmu.common.error.ApiErrorCode;
import com.example.osmu.common.error.ApiException;
import com.example.osmu.monitoring.DataFlowDailyRollupMaterializationResponse;
import com.example.osmu.monitoring.DataFlowDailyRollupResponse;
import com.example.osmu.monitoring.DataFlowEventFilter;
import com.example.osmu.monitoring.DataFlowMonitoringResponse;
import com.example.osmu.monitoring.DataFlowMonitoringService;
import com.example.osmu.monitoring.DataFlowMonthlyRollupMaterializationResponse;
import com.example.osmu.monitoring.DataFlowMonthlyRollupResponse;
import com.example.osmu.monitoring.DataFlowStorageStatusResponse;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
public class AdminDataFlowMonitoringController {

    private final DataFlowMonitoringService dataFlowMonitoringService;

    public AdminDataFlowMonitoringController(DataFlowMonitoringService dataFlowMonitoringService) {
        this.dataFlowMonitoringService = dataFlowMonitoringService;
    }

    @GetMapping("/monitoring/data-flow")
    public ApiResponse<DataFlowMonitoringResponse> dataFlowMonitoring(
            @RequestParam(name = "bucketName", required = false) String bucketName,
            @RequestParam(name = "actorId", required = false) String actorId,
            @RequestParam(name = "source", required = false) String source,
            @RequestParam(name = "operation", required = false) String operation,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "from", required = false) String from,
            @RequestParam(name = "to", required = false) String to,
            @RequestParam(name = "limit", required = false) Integer limit
    ) {
        return ApiResponse.of(dataFlowMonitoringService.snapshot(
                dataFlowFilter(bucketName, actorId, source, operation, status, from, to),
                normalizeDataFlowLimit(limit)
        ));
    }

    @GetMapping("/monitoring/data-flow/storage-status")
    public ApiResponse<DataFlowStorageStatusResponse> dataFlowStorageStatus() {
        return ApiResponse.of(dataFlowMonitoringService.storageStatus());
    }

    @GetMapping(value = "/monitoring/data-flow/export.csv", produces = "text/csv")
    public ResponseEntity<String> exportDataFlowMonitoringCsv(
            @RequestParam(name = "bucketName", required = false) String bucketName,
            @RequestParam(name = "actorId", required = false) String actorId,
            @RequestParam(name = "source", required = false) String source,
            @RequestParam(name = "operation", required = false) String operation,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "from", required = false) String from,
            @RequestParam(name = "to", required = false) String to,
            @RequestParam(name = "limit", required = false) Integer limit
    ) {
        String csv = dataFlowMonitoringService.exportCsv(
                dataFlowFilter(bucketName, actorId, source, operation, status, from, to),
                normalizeDataFlowLimit(limit)
        );
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("text/csv"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"osmu-data-flow.csv\"")
                .body(csv);
    }

    @GetMapping("/monitoring/data-flow/daily-rollup")
    public ApiResponse<DataFlowDailyRollupResponse> dataFlowDailyRollup(
            @RequestParam(name = "bucketName", required = false) String bucketName,
            @RequestParam(name = "actorId", required = false) String actorId,
            @RequestParam(name = "source", required = false) String source,
            @RequestParam(name = "operation", required = false) String operation,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "from", required = false) String from,
            @RequestParam(name = "to", required = false) String to,
            @RequestParam(name = "days", required = false) Integer days,
            @RequestParam(name = "limit", required = false) Integer limit
    ) {
        return ApiResponse.of(dataFlowMonitoringService.dailyRollup(
                dataFlowFilter(bucketName, actorId, source, operation, status, from, to),
                days,
                limit
        ));
    }

    @PostMapping("/monitoring/data-flow/daily-rollup/materialize")
    public ApiResponse<DataFlowDailyRollupMaterializationResponse> materializeDataFlowDailyRollup(
            @RequestParam(name = "bucketName", required = false) String bucketName,
            @RequestParam(name = "actorId", required = false) String actorId,
            @RequestParam(name = "source", required = false) String source,
            @RequestParam(name = "operation", required = false) String operation,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "from", required = false) String from,
            @RequestParam(name = "to", required = false) String to,
            @RequestParam(name = "days", required = false) Integer days,
            @RequestParam(name = "limit", required = false) Integer limit
    ) {
        return ApiResponse.of(dataFlowMonitoringService.materializeDailyRollup(
                dataFlowFilter(bucketName, actorId, source, operation, status, from, to),
                days,
                limit
        ));
    }

    @GetMapping("/monitoring/data-flow/daily-rollup/materialized")
    public ApiResponse<DataFlowDailyRollupResponse> materializedDataFlowDailyRollup(
            @RequestParam(name = "bucketName", required = false) String bucketName,
            @RequestParam(name = "actorId", required = false) String actorId,
            @RequestParam(name = "source", required = false) String source,
            @RequestParam(name = "operation", required = false) String operation,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "from", required = false) String from,
            @RequestParam(name = "to", required = false) String to,
            @RequestParam(name = "days", required = false) Integer days,
            @RequestParam(name = "limit", required = false) Integer limit
    ) {
        return ApiResponse.of(dataFlowMonitoringService.materializedDailyRollup(
                dataFlowFilter(bucketName, actorId, source, operation, status, from, to),
                days,
                limit
        ));
    }

    @GetMapping(value = "/monitoring/data-flow/daily-rollup/export.csv", produces = "text/csv")
    public ResponseEntity<String> exportDataFlowDailyRollupCsv(
            @RequestParam(name = "bucketName", required = false) String bucketName,
            @RequestParam(name = "actorId", required = false) String actorId,
            @RequestParam(name = "source", required = false) String source,
            @RequestParam(name = "operation", required = false) String operation,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "from", required = false) String from,
            @RequestParam(name = "to", required = false) String to,
            @RequestParam(name = "days", required = false) Integer days,
            @RequestParam(name = "limit", required = false) Integer limit
    ) {
        String csv = dataFlowMonitoringService.exportDailyRollupCsv(
                dataFlowFilter(bucketName, actorId, source, operation, status, from, to),
                days,
                limit
        );
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("text/csv"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"osmu-data-flow-daily-rollup.csv\"")
                .body(csv);
    }

    @GetMapping(value = "/monitoring/data-flow/daily-rollup/materialized/export.csv", produces = "text/csv")
    public ResponseEntity<String> exportMaterializedDataFlowDailyRollupCsv(
            @RequestParam(name = "bucketName", required = false) String bucketName,
            @RequestParam(name = "actorId", required = false) String actorId,
            @RequestParam(name = "source", required = false) String source,
            @RequestParam(name = "operation", required = false) String operation,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "from", required = false) String from,
            @RequestParam(name = "to", required = false) String to,
            @RequestParam(name = "days", required = false) Integer days,
            @RequestParam(name = "limit", required = false) Integer limit
    ) {
        String csv = dataFlowMonitoringService.exportMaterializedDailyRollupCsv(
                dataFlowFilter(bucketName, actorId, source, operation, status, from, to),
                days,
                limit
        );
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("text/csv"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"osmu-data-flow-daily-rollup-materialized.csv\"")
                .body(csv);
    }

    @GetMapping("/monitoring/data-flow/monthly-rollup")
    public ApiResponse<DataFlowMonthlyRollupResponse> dataFlowMonthlyRollup(
            @RequestParam(name = "bucketName", required = false) String bucketName,
            @RequestParam(name = "actorId", required = false) String actorId,
            @RequestParam(name = "source", required = false) String source,
            @RequestParam(name = "operation", required = false) String operation,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "from", required = false) String from,
            @RequestParam(name = "to", required = false) String to,
            @RequestParam(name = "months", required = false) Integer months,
            @RequestParam(name = "limit", required = false) Integer limit,
            @RequestParam(name = "materialized", required = false) Boolean materialized
    ) {
        return ApiResponse.of(dataFlowMonitoringService.monthlyRollup(
                dataFlowFilter(bucketName, actorId, source, operation, status, from, to),
                months,
                limit,
                Boolean.TRUE.equals(materialized)
        ));
    }

    @PostMapping("/monitoring/data-flow/monthly-rollup/materialize")
    public ApiResponse<DataFlowMonthlyRollupMaterializationResponse> materializeDataFlowMonthlyRollup(
            @RequestParam(name = "bucketName", required = false) String bucketName,
            @RequestParam(name = "actorId", required = false) String actorId,
            @RequestParam(name = "source", required = false) String source,
            @RequestParam(name = "operation", required = false) String operation,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "from", required = false) String from,
            @RequestParam(name = "to", required = false) String to,
            @RequestParam(name = "months", required = false) Integer months,
            @RequestParam(name = "limit", required = false) Integer limit
    ) {
        return ApiResponse.of(dataFlowMonitoringService.materializeMonthlyRollup(
                dataFlowFilter(bucketName, actorId, source, operation, status, from, to),
                months,
                limit
        ));
    }

    @GetMapping("/monitoring/data-flow/monthly-rollup/materialized")
    public ApiResponse<DataFlowMonthlyRollupResponse> materializedDataFlowMonthlyRollup(
            @RequestParam(name = "bucketName", required = false) String bucketName,
            @RequestParam(name = "actorId", required = false) String actorId,
            @RequestParam(name = "source", required = false) String source,
            @RequestParam(name = "operation", required = false) String operation,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "from", required = false) String from,
            @RequestParam(name = "to", required = false) String to,
            @RequestParam(name = "months", required = false) Integer months,
            @RequestParam(name = "limit", required = false) Integer limit
    ) {
        return ApiResponse.of(dataFlowMonitoringService.storedMonthlyRollup(
                dataFlowFilter(bucketName, actorId, source, operation, status, from, to),
                months,
                limit
        ));
    }

    @GetMapping(value = "/monitoring/data-flow/monthly-rollup/export.csv", produces = "text/csv")
    public ResponseEntity<String> exportDataFlowMonthlyRollupCsv(
            @RequestParam(name = "bucketName", required = false) String bucketName,
            @RequestParam(name = "actorId", required = false) String actorId,
            @RequestParam(name = "source", required = false) String source,
            @RequestParam(name = "operation", required = false) String operation,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "from", required = false) String from,
            @RequestParam(name = "to", required = false) String to,
            @RequestParam(name = "months", required = false) Integer months,
            @RequestParam(name = "limit", required = false) Integer limit,
            @RequestParam(name = "materialized", required = false) Boolean materialized
    ) {
        String csv = dataFlowMonitoringService.exportMonthlyRollupCsv(
                dataFlowFilter(bucketName, actorId, source, operation, status, from, to),
                months,
                limit,
                Boolean.TRUE.equals(materialized)
        );
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("text/csv"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"osmu-data-flow-monthly-rollup.csv\"")
                .body(csv);
    }

    @GetMapping(value = "/monitoring/data-flow/monthly-rollup/materialized/export.csv", produces = "text/csv")
    public ResponseEntity<String> exportMaterializedDataFlowMonthlyRollupCsv(
            @RequestParam(name = "bucketName", required = false) String bucketName,
            @RequestParam(name = "actorId", required = false) String actorId,
            @RequestParam(name = "source", required = false) String source,
            @RequestParam(name = "operation", required = false) String operation,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "from", required = false) String from,
            @RequestParam(name = "to", required = false) String to,
            @RequestParam(name = "months", required = false) Integer months,
            @RequestParam(name = "limit", required = false) Integer limit
    ) {
        String csv = dataFlowMonitoringService.exportStoredMonthlyRollupCsv(
                dataFlowFilter(bucketName, actorId, source, operation, status, from, to),
                months,
                limit
        );
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("text/csv"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"osmu-data-flow-monthly-rollup-materialized.csv\"")
                .body(csv);
    }

    private DataFlowEventFilter dataFlowFilter(
            String bucketName,
            String actorId,
            String source,
            String operation,
            String status,
            String from,
            String to
    ) {
        return new DataFlowEventFilter(
                bucketName,
                actorId,
                source,
                operation,
                status,
                parseOptionalOffsetDateTime(from, "from"),
                parseOptionalOffsetDateTime(to, "to")
        );
    }

    private OffsetDateTime parseOptionalOffsetDateTime(String value, String fieldName) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            return OffsetDateTime.parse(value.trim());
        } catch (DateTimeParseException exception) {
            throw new ApiException(ApiErrorCode.VALIDATION_ERROR, fieldName + " must be an ISO-8601 offset datetime.");
        }
    }

    private int normalizeDataFlowLimit(Integer limit) {
        if (limit == null || limit <= 0) {
            return 50;
        }
        return Math.min(500, limit);
    }
}
