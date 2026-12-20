package com.example.osmu.admin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Shared JSON report reader, node extraction helpers, and readiness item builders.
 */
@Component
public class ReadinessEvidenceFileReader {

    private static final ObjectMapper JSON_MAPPER = new ObjectMapper();

    public JsonNode readOptionalJsonReport(String reportPath) {
        if (reportPath == null || reportPath.isBlank()) {
            return null;
        }
        Path path = Path.of(reportPath).toAbsolutePath().normalize();
        if (!Files.isRegularFile(path)) {
            return null;
        }
        try {
            return JSON_MAPPER.readTree(path.toFile());
        } catch (IOException exception) {
            return null;
        }
    }

    public void addBlockerIfNotUp(
            ArrayList<DashboardReadinessItemResponse> items,
            String category,
            String code,
            String label,
            String status,
            String targetPage,
            String targetPanel,
            String actionLabel
    ) {
        if (!"UP".equalsIgnoreCase(status)) {
            addReadinessItem(
                    items,
                    "BLOCKER",
                    category,
                    code,
                    "%s is %s.".formatted(label, status == null || status.isBlank() ? "UNKNOWN" : status),
                    targetPage,
                    targetPanel,
                    actionLabel
            );
        }
    }

    public void addUniqueReadinessItem(
            ArrayList<DashboardReadinessItemResponse> items,
            String severity,
            String category,
            String code,
            String message,
            String targetPage,
            String targetPanel,
            String actionLabel
    ) {
        boolean exists = items.stream().anyMatch(item -> item.message().equals(message));
        if (!exists) {
            addReadinessItem(items, severity, category, code, message, targetPage, targetPanel, actionLabel);
        }
    }

    public void addReadinessItem(
            ArrayList<DashboardReadinessItemResponse> items,
            String severity,
            String category,
            String code,
            String message,
            String targetPage,
            String targetPanel,
            String actionLabel
    ) {
        addReadinessItem(items, severity, category, code, message, targetPage, targetPanel, actionLabel, "", "", "", "", "");
    }

    public void addReadinessItem(
            ArrayList<DashboardReadinessItemResponse> items,
            String severity,
            String category,
            String code,
            String message,
            String targetPage,
            String targetPanel,
            String actionLabel,
            String evidencePath,
            String remediationCommand,
            String remediationWorkflow,
            String remediationWorkflowCommand,
            String remediationNote
    ) {
        items.add(new DashboardReadinessItemResponse(
                severity,
                category,
                code,
                message,
                targetPage,
                targetPanel,
                actionLabel,
                evidencePath,
                remediationCommand,
                remediationWorkflow,
                remediationWorkflowCommand,
                remediationNote
        ));
    }

    public List<DashboardOperationsEvidenceHandoffPostDispatchCommandResponse> operationsPostDispatchCommands(
            JsonNode report,
            String fieldName
    ) {
        ArrayList<DashboardOperationsEvidenceHandoffPostDispatchCommandResponse> commands = new ArrayList<>();
        JsonNode commandNodes = report.path(fieldName);
        if (commandNodes.isArray()) {
            for (JsonNode command : commandNodes) {
                commands.add(new DashboardOperationsEvidenceHandoffPostDispatchCommandResponse(
                        jsonText(command, "name"),
                        jsonText(command, "command"),
                        jsonText(command, "note")
                ));
            }
        }
        return List.copyOf(commands);
    }

    public JsonNode summaryOrSelf(JsonNode report) {
        JsonNode summary = report.path("summary");
        return summary.isObject() ? summary : report;
    }

    public JsonNode firstArrayNode(JsonNode first, JsonNode second) {
        return first.isArray() ? first : second;
    }

    public String jsonText(JsonNode node, String fieldName) {
        JsonNode value = node.path(fieldName);
        if (value.isMissingNode() || value.isNull()) {
            return "";
        }
        return value.asText("");
    }

    public int jsonInt(JsonNode node, String fieldName) {
        JsonNode value = node.path(fieldName);
        return value.isNumber() ? value.asInt(0) : 0;
    }

    public long jsonLong(JsonNode node, String fieldName) {
        JsonNode value = node.path(fieldName);
        return value.isNumber() ? value.asLong(0L) : 0L;
    }

    public Integer jsonNullableInt(JsonNode node, String fieldName) {
        JsonNode value = node.path(fieldName);
        return value.isNumber() ? value.asInt() : null;
    }

    public boolean jsonBoolean(JsonNode node, String fieldName) {
        JsonNode value = node.path(fieldName);
        return value.isBoolean() && value.asBoolean(false);
    }

    public void putIfNotBlank(LinkedHashMap<String, String> values, String key, String value) {
        if (value != null && !value.isBlank()) {
            values.put(key, value);
        }
    }

    public LinkedHashMap<String, String> jsonTextMap(JsonNode node) {
        LinkedHashMap<String, String> values = new LinkedHashMap<>();
        if (node == null || !node.isObject()) {
            return values;
        }
        for (Map.Entry<String, JsonNode> entry : node.properties()) {
            String text = entry.getValue().asText("");
            if (!text.isBlank()) {
                values.put(entry.getKey(), text);
            }
        }
        return values;
    }

    public LinkedHashMap<String, String> jsonRawTextMap(JsonNode node) {
        LinkedHashMap<String, String> values = new LinkedHashMap<>();
        if (node == null || !node.isObject()) {
            return values;
        }
        for (Map.Entry<String, JsonNode> entry : node.properties()) {
            values.put(entry.getKey(), entry.getValue().asText(""));
        }
        return values;
    }

    public LinkedHashMap<String, Boolean> jsonBooleanMap(JsonNode node) {
        LinkedHashMap<String, Boolean> values = new LinkedHashMap<>();
        if (node == null || !node.isObject()) {
            return values;
        }
        for (Map.Entry<String, JsonNode> entry : node.properties()) {
            if (entry.getValue().isBoolean()) {
                values.put(entry.getKey(), entry.getValue().asBoolean(false));
            }
        }
        return values;
    }

    public LinkedHashMap<String, Boolean> jsonCoercedBooleanMap(JsonNode node) {
        LinkedHashMap<String, Boolean> values = new LinkedHashMap<>();
        if (node == null || !node.isObject()) {
            return values;
        }
        for (Map.Entry<String, JsonNode> entry : node.properties()) {
            values.put(entry.getKey(), entry.getValue().asBoolean(false));
        }
        return values;
    }

    public List<String> jsonTextList(JsonNode node, String fieldName) {
        JsonNode value = node.path(fieldName);
        if (!value.isArray()) {
            return List.of();
        }
        ArrayList<String> values = new ArrayList<>();
        for (JsonNode item : value) {
            if (!item.isNull()) {
                String text = item.asText("");
                if (!text.isBlank()) {
                    values.add(text);
                }
            }
        }
        return List.copyOf(values);
    }

    public List<Integer> jsonIntList(JsonNode node, String fieldName) {
        JsonNode value = node.path(fieldName);
        if (!value.isArray()) {
            return List.of();
        }
        ArrayList<Integer> values = new ArrayList<>();
        for (JsonNode item : value) {
            if (item.isNumber()) {
                values.add(item.asInt());
            }
        }
        return List.copyOf(values);
    }

    public String firstNonBlank(String first, String second) {
        if (first != null && !first.isBlank()) {
            return first;
        }
        return second == null ? "" : second;
    }

    public String nonNullPath(String path) {
        return path == null ? "" : path;
    }
}
