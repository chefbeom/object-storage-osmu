package com.example.osmu.admin;

import com.example.osmu.audit.AuditLogEntry;
import com.example.osmu.audit.AuditLogService;
import com.example.osmu.common.api.ListResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
public class AdminAuditController {

    private final AuditLogService auditLogService;

    public AdminAuditController(AuditLogService auditLogService) {
        this.auditLogService = auditLogService;
    }

    @GetMapping("/audit-logs")
    public ListResponse<AuditLogEntry> auditLogs(
            @RequestParam(name = "eventType", required = false) String eventType,
            @RequestParam(name = "actorId", required = false) String actorId,
            @RequestParam(name = "requestId", required = false) String requestId,
            @RequestParam(name = "targetType", required = false) String targetType,
            @RequestParam(name = "targetId", required = false) String targetId,
            @RequestParam(name = "result", required = false) String result,
            @RequestParam(name = "cursor", required = false) String cursor,
            @RequestParam(name = "from", required = false) String from,
            @RequestParam(name = "to", required = false) String to,
            @RequestParam(name = "limit", required = false) Integer limit
    ) {
        return auditLogService.list(eventType, actorId, requestId, targetType, targetId, result, cursor, from, to, limit);
    }

    @GetMapping(value = "/audit-logs/export.csv", produces = "text/csv")
    public ResponseEntity<String> exportAuditLogsCsv(
            @RequestParam(name = "eventType", required = false) String eventType,
            @RequestParam(name = "actorId", required = false) String actorId,
            @RequestParam(name = "requestId", required = false) String requestId,
            @RequestParam(name = "targetType", required = false) String targetType,
            @RequestParam(name = "targetId", required = false) String targetId,
            @RequestParam(name = "result", required = false) String result,
            @RequestParam(name = "cursor", required = false) String cursor,
            @RequestParam(name = "from", required = false) String from,
            @RequestParam(name = "to", required = false) String to,
            @RequestParam(name = "limit", required = false) Integer limit
    ) {
        String csv = auditLogService.exportCsv(eventType, actorId, requestId, targetType, targetId, result, cursor, from, to, limit);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("text/csv"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"osmu-audit-logs.csv\"")
                .body(csv);
    }
}
