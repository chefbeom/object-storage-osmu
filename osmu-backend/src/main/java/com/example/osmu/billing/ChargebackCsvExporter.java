package com.example.osmu.billing;

import java.math.BigDecimal;
import org.springframework.stereotype.Component;

/**
 * Formats chargeback preview, daily rollup, and invoice draft reports as CSV.
 */
@Component
public class ChargebackCsvExporter {

    public String exportPreviewCsv(ChargebackPreviewResponse preview) {
        ChargebackRateResponse rates = preview.rates();
        BigDecimal totalStorageCost = sumCost(preview, "storage");
        BigDecimal totalIngressCost = sumCost(preview, "ingress");
        BigDecimal totalEgressCost = sumCost(preview, "egress");
        BigDecimal totalInternalCost = sumCost(preview, "internal");
        BigDecimal totalOperationCost = sumCost(preview, "operation");
        long totalObjectCount = preview.organizations().stream()
                .mapToLong(ChargebackOrganizationPreviewResponse::objectCount)
                .sum();

        StringBuilder csv = new StringBuilder(
                "rowType,currency,from,to,generatedAt,eventScanLimit,scannedEventCount,organizationCount,"
                        + "organizationId,organizationName,bucketCount,objectCount,usedBytes,ingressBytes,egressBytes,"
                        + "internalBytes,billableOperationCount,failedOperationCount,cancelledOperationCount,"
                        + "storageGbMonthRate,ingressGbRate,egressGbRate,internalGbRate,operationThousandRate,"
                        + "projectedStorageCost,ingressCost,egressCost,internalCost,operationCost,estimatedTotalCost\n"
        );
        appendCsvRow(
                csv,
                "TOTAL",
                preview.currency(),
                preview.from(),
                preview.to(),
                preview.generatedAt(),
                preview.eventScanLimit(),
                preview.scannedEventCount(),
                preview.organizationCount(),
                "",
                "TOTAL",
                preview.bucketCount(),
                totalObjectCount,
                preview.usedBytes(),
                preview.ingressBytes(),
                preview.egressBytes(),
                preview.internalBytes(),
                preview.billableOperationCount(),
                preview.failedOperationCount(),
                preview.cancelledOperationCount(),
                rates.storageGbMonthRate(),
                rates.ingressGbRate(),
                rates.egressGbRate(),
                rates.internalGbRate(),
                rates.operationThousandRate(),
                totalStorageCost,
                totalIngressCost,
                totalEgressCost,
                totalInternalCost,
                totalOperationCost,
                preview.estimatedTotalCost()
        );
        for (ChargebackOrganizationPreviewResponse organization : preview.organizations()) {
            appendCsvRow(
                    csv,
                    "ORGANIZATION",
                    preview.currency(),
                    preview.from(),
                    preview.to(),
                    preview.generatedAt(),
                    preview.eventScanLimit(),
                    preview.scannedEventCount(),
                    "",
                    organization.organizationId(),
                    organization.organizationName(),
                    organization.bucketCount(),
                    organization.objectCount(),
                    organization.usedBytes(),
                    organization.ingressBytes(),
                    organization.egressBytes(),
                    organization.internalBytes(),
                    organization.billableOperationCount(),
                    organization.failedOperationCount(),
                    organization.cancelledOperationCount(),
                    rates.storageGbMonthRate(),
                    rates.ingressGbRate(),
                    rates.egressGbRate(),
                    rates.internalGbRate(),
                    rates.operationThousandRate(),
                    organization.projectedStorageCost(),
                    organization.ingressCost(),
                    organization.egressCost(),
                    organization.internalCost(),
                    organization.operationCost(),
                    organization.estimatedTotalCost()
            );
        }
        return csv.toString();
    }

    public String exportDailyRollupCsv(ChargebackDailyRollupResponse rollup) {
        StringBuilder csv = new StringBuilder(
                "rowType,currency,generatedAt,rollupSource,granularity,days,limit,inputPointCount,pointCount,"
                        + "day,organizationId,organizationName,bucketCount,objectCount,usedBytes,ingressBytes,"
                        + "egressBytes,internalBytes,billableOperationCount,failedOperationCount,cancelledOperationCount,"
                        + "projectedStorageCost,ingressCost,egressCost,internalCost,operationCost,estimatedTotalCost,note\n"
        );
        appendCsvRow(
                csv,
                "TOTAL",
                rollup.currency(),
                rollup.generatedAt(),
                rollup.rollupSource(),
                rollup.granularity(),
                rollup.days(),
                rollup.limit(),
                rollup.inputPointCount(),
                rollup.pointCount(),
                "",
                "",
                "TOTAL",
                "",
                "",
                "",
                "",
                "",
                "",
                "",
                "",
                "",
                "",
                "",
                "",
                "",
                "",
                rollup.totalEstimatedCost(),
                "Aggregate daily chargeback trend only - not a final invoice or AWS billing parity report."
        );
        for (ChargebackDailyRollupPointResponse point : rollup.points()) {
            appendCsvRow(
                    csv,
                    "DAILY_ORGANIZATION",
                    rollup.currency(),
                    rollup.generatedAt(),
                    rollup.rollupSource(),
                    rollup.granularity(),
                    rollup.days(),
                    rollup.limit(),
                    rollup.inputPointCount(),
                    rollup.pointCount(),
                    point.day(),
                    point.organizationId(),
                    point.organizationName(),
                    point.bucketCount(),
                    point.objectCount(),
                    point.usedBytes(),
                    point.ingressBytes(),
                    point.egressBytes(),
                    point.internalBytes(),
                    point.billableOperationCount(),
                    point.failedOperationCount(),
                    point.cancelledOperationCount(),
                    point.projectedStorageCost(),
                    point.ingressCost(),
                    point.egressCost(),
                    point.internalCost(),
                    point.operationCost(),
                    point.estimatedTotalCost(),
                    rollup.storageCostPolicy()
            );
        }
        return csv.toString();
    }

    public String exportInvoiceDraftCsv(ChargebackPreviewResponse preview) {
        StringBuilder csv = new StringBuilder(
                "rowType,invoiceNumber,invoiceStatus,currency,from,to,generatedAt,organizationId,"
                        + "organizationName,bucketCount,objectCount,usedBytes,storageCost,trafficCost,"
                        + "operationCost,estimatedTotalCost,note\n"
        );
        for (ChargebackOrganizationPreviewResponse organization : preview.organizations()) {
            BigDecimal trafficCost = ChargebackSupport.money(organization.ingressCost()
                    .add(organization.egressCost())
                    .add(organization.internalCost()));
            appendCsvRow(
                    csv,
                    "DRAFT_INVOICE",
                    ChargebackSupport.draftInvoiceNumber(preview, organization),
                    "DRAFT",
                    preview.currency(),
                    preview.from(),
                    preview.to(),
                    preview.generatedAt(),
                    organization.organizationId(),
                    organization.organizationName(),
                    organization.bucketCount(),
                    organization.objectCount(),
                    organization.usedBytes(),
                    organization.projectedStorageCost(),
                    trafficCost,
                    organization.operationCost(),
                    organization.estimatedTotalCost(),
                    "Preview only - not a final invoice or approved commercial price list."
            );
        }
        return csv.toString();
    }

    private static BigDecimal sumCost(ChargebackPreviewResponse preview, String field) {
        BigDecimal total = BigDecimal.ZERO;
        for (ChargebackOrganizationPreviewResponse organization : preview.organizations()) {
            total = switch (field) {
                case "storage" -> total.add(organization.projectedStorageCost());
                case "ingress" -> total.add(organization.ingressCost());
                case "egress" -> total.add(organization.egressCost());
                case "internal" -> total.add(organization.internalCost());
                case "operation" -> total.add(organization.operationCost());
                default -> total;
            };
        }
        return ChargebackSupport.money(total);
    }

    private static void appendCsvRow(StringBuilder csv, Object... values) {
        for (int index = 0; index < values.length; index += 1) {
            if (index > 0) {
                csv.append(',');
            }
            csv.append(csvCell(values[index]));
        }
        csv.append('\n');
    }

    private static String csvCell(Object value) {
        String text = value == null ? "" : String.valueOf(value);
        return "\"" + text.replace("\"", "\"\"").replace("\r", " ").replace("\n", " ") + "\"";
    }
}
