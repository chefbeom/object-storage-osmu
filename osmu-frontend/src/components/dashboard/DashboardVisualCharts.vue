<template>
  <section class="dashboard-visuals-grid" data-testid="dashboard-visuals-grid">
    <article class="panel dashboard-visual-card" data-testid="dashboard-capacity-visual">
      <div class="panel-head">
        <div>
          <p class="eyebrow">{{ t('dashboard.visuals.capacityEyebrow') }}</p>
          <h3>{{ t('dashboard.visuals.capacityTitle') }}</h3>
        </div>
        <strong class="status-pill" :class="capacityToneClass">{{ clampedPercent }}%</strong>
      </div>

      <div class="capacity-visual-body">
        <div class="capacity-ring-wrap" aria-hidden="true">
          <svg viewBox="0 0 120 120" class="capacity-ring-svg">
            <circle cx="60" cy="60" r="48" class="capacity-ring-track" />
            <circle
              cx="60"
              cy="60"
              r="48"
              class="capacity-ring-fill"
              :style="{
                stroke: capacityStrokeColor,
                strokeDasharray: `${ringCircumference}`,
                strokeDashoffset: `${ringDashOffset}`,
              }"
            />
          </svg>
          <div class="capacity-ring-center">
            <strong>{{ clampedPercent }}%</strong>
            <small>{{ t('dashboard.visuals.usedLabel') }}</small>
          </div>
        </div>

        <div class="capacity-breakdown">
          <div class="capacity-progress-track" role="progressbar" :aria-valuenow="clampedPercent" aria-valuemin="0" aria-valuemax="100">
            <div class="capacity-progress-fill" :style="{ width: `${barWidthPercent}%`, background: capacityStrokeColor }"></div>
          </div>
          <dl class="capacity-stats-dl">
            <div>
              <dt>{{ t('dashboard.visuals.usedLabel') }}</dt>
              <dd>{{ formatBytes(usage.usedBytes || 0) }}</dd>
            </div>
            <div>
              <dt>{{ t('dashboard.visuals.remainingLabel') }}</dt>
              <dd>{{ formatBytes(usage.remainingBytes || 0) }}</dd>
            </div>
            <div>
              <dt>{{ t('dashboard.visuals.quotaLabel') }}</dt>
              <dd>{{ formatBytes(usage.totalQuotaBytes || 0) }}</dd>
            </div>
          </dl>
          <p class="capacity-meta-note">
            {{ formatCount(usage.bucketCount || 0) }} buckets · {{ formatCount(usage.objectCount || 0) }} objects
          </p>
        </div>
      </div>
    </article>

    <article class="panel dashboard-visual-card" data-testid="dashboard-dataflow-visual">
      <div class="panel-head">
        <div>
          <p class="eyebrow">{{ t('dashboard.visuals.dataFlowEyebrow') }}</p>
          <h3>{{ t('dashboard.visuals.dataFlowTitle') }}</h3>
        </div>
        <strong class="bucket-label">{{ formatBytes(traffic.totalBytes || 0) }}</strong>
      </div>

      <div class="dataflow-visual-body">
        <div v-if="chartPoints.length > 0" class="dataflow-svg-chart">
          <svg viewBox="0 0 360 112" preserveAspectRatio="none" role="img" :aria-label="t('dashboard.visuals.dataFlowTitle')">
            <line x1="0" y1="28" x2="360" y2="28" class="dataflow-grid-line" />
            <line x1="0" y1="60" x2="360" y2="60" class="dataflow-grid-line" />
            <line x1="0" y1="92" x2="360" y2="92" class="dataflow-grid-line" />
            <g v-for="(bar, idx) in svgBars" :key="bar.label + idx">
              <rect
                :x="bar.x"
                :y="bar.ingressY"
                :width="bar.width"
                :height="bar.ingressHeight"
                rx="3"
                class="dataflow-bar-ingress"
              />
              <rect
                :x="bar.x"
                :y="bar.egressY"
                :width="bar.width"
                :height="bar.egressHeight"
                rx="3"
                class="dataflow-bar-egress"
              />
              <text :x="bar.x + bar.width / 2" y="108" text-anchor="middle" class="dataflow-axis-label">
                {{ bar.shortLabel }}
              </text>
            </g>
          </svg>
        </div>
        <p v-else class="dataflow-empty-note">{{ t('dashboard.visuals.noTrendData') }}</p>

        <dl class="dataflow-legend-dl">
          <div>
            <dt><i class="dot ingress" aria-hidden="true"></i>{{ t('dashboard.visuals.ingress') }}</dt>
            <dd>{{ formatBytes(traffic.uploadedBytes || 0) }}</dd>
          </div>
          <div>
            <dt><i class="dot egress" aria-hidden="true"></i>{{ t('dashboard.visuals.egress') }}</dt>
            <dd>{{ formatBytes(traffic.downloadedBytes || 0) }}</dd>
          </div>
          <div>
            <dt><i class="dot internal" aria-hidden="true"></i>{{ t('dashboard.visuals.internal') }}</dt>
            <dd>{{ formatBytes(traffic.copiedBytes || 0) }}</dd>
          </div>
          <div>
            <dt>{{ t('dashboard.visuals.operationsCount') }}</dt>
            <dd>{{ formatCount(totalOperations) }}</dd>
          </div>
        </dl>
      </div>
    </article>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from '../../utils/i18n.js'

const { t } = useI18n()

const props = defineProps({
  usagePercent: { type: Number, required: true },
  usage: { type: Object, required: true },
  dataFlowMonitoring: { type: Object, required: true },
  formatBytes: { type: Function, required: true },
  formatCount: { type: Function, required: true },
})

const ringCircumference = 2 * Math.PI * 48
const clampedPercent = computed(() => Math.max(0, Math.min(100, Math.round(Number(props.usagePercent || 0)))))
const barWidthPercent = computed(() => {
  if (Number(props.usage?.usedBytes || 0) > 0 && clampedPercent.value < 2) {
    return 2
  }
  return clampedPercent.value
})
const ringDashOffset = computed(() => ringCircumference * (1 - clampedPercent.value / 100))
const capacityStrokeColor = computed(() => {
  if (clampedPercent.value >= 90) return 'var(--accent-red)'
  if (clampedPercent.value >= 70) return 'var(--accent-amber)'
  return 'var(--accent-cyan)'
})
const capacityToneClass = computed(() => {
  if (clampedPercent.value >= 90) return 'down'
  if (clampedPercent.value >= 70) return 'mock'
  return 'up'
})

const traffic = computed(() => props.dataFlowMonitoring?.traffic || {})
const operations = computed(() => props.dataFlowMonitoring?.operations || {})
const totalOperations = computed(() => (
  Number(operations.value.uploadCount || 0)
  + Number(operations.value.downloadCount || 0)
  + Number(operations.value.copyCount || 0)
))

const chartPoints = computed(() => {
  const daily = Array.isArray(props.dataFlowMonitoring?.dailyRollup?.points)
    ? props.dataFlowMonitoring.dailyRollup.points
    : []
  if (daily.length > 0) {
    const byDay = new Map()
    for (const point of daily) {
      const day = String(point.day || point.bucketDate || point.date || point.label || '')
      if (!day) continue
      const current = byDay.get(day) || { label: day, uploadedBytes: 0, downloadedBytes: 0, totalBytes: 0 }
      current.uploadedBytes += Number(point.uploadedBytes || point.ingressBytes || 0)
      current.downloadedBytes += Number(point.downloadedBytes || point.egressBytes || 0)
      current.totalBytes += Number(point.totalBytes || point.bytes || 0)
      byDay.set(day, current)
    }
    return [...byDay.values()]
      .sort((a, b) => a.label.localeCompare(b.label))
      .slice(-7)
  }
  const trend = Array.isArray(props.dataFlowMonitoring?.trendPoints)
    ? props.dataFlowMonitoring.trendPoints
    : []
  return [...trend]
    .sort((a, b) => String(a.bucketStartAt || a.label || '').localeCompare(String(b.bucketStartAt || b.label || '')))
    .slice(-7)
    .map((point) => {
      const rawLabel = String(point.label || point.bucket || point.bucketStartAt || '')
      const label = rawLabel.includes('T') ? rawLabel.slice(5, 16).replace('T', ' ') : rawLabel
      const isDownload = String(point.operation || '').toLowerCase() === 'download'
      const bytes = Number(point.totalBytes || point.bytes || point.totalCount || 0)
      return {
        label,
        uploadedBytes: Number(point.uploadedBytes || (isDownload ? 0 : bytes)),
        downloadedBytes: Number(point.downloadedBytes || (isDownload ? bytes : 0)),
        totalBytes: bytes,
      }
    })
})

const svgBars = computed(() => {
  const points = chartPoints.value
  if (points.length === 0) return []
  const maxBytes = Math.max(
    1,
    ...points.map((p) => Math.max(p.totalBytes, p.uploadedBytes + p.downloadedBytes)),
  )
  const slotWidth = 360 / points.length
  const barWidth = Math.min(28, Math.max(12, slotWidth * 0.48))
  const chartHeight = 84
  const baseline = 94
  return points.map((point, index) => {
    const ingressVal = Math.max(0, point.uploadedBytes)
    const egressVal = Math.max(0, point.downloadedBytes)
    const totalVal = Math.max(point.totalBytes, ingressVal + egressVal)
    const totalPx = totalVal > 0 ? Math.max(6, Math.round((totalVal / maxBytes) * chartHeight)) : 2
    const ingressPx = ingressVal + egressVal > 0
      ? Math.round((ingressVal / (ingressVal + egressVal)) * totalPx)
      : totalPx
    const egressPx = Math.max(0, totalPx - ingressPx)
    const x = Math.round(index * slotWidth + (slotWidth - barWidth) / 2)
    const egressY = baseline - totalPx
    const ingressY = egressY + egressPx
    const shortLabel = point.label.length >= 5 ? point.label.slice(-5) : (point.label || `#${index + 1}`)
    return {
      label: point.label,
      shortLabel,
      x,
      width: barWidth,
      ingressY,
      ingressHeight: Math.max(0, ingressPx),
      egressY,
      egressHeight: Math.max(0, egressPx),
    }
  })
})
</script>

<style scoped>
.dashboard-visuals-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.dashboard-visual-card {
  display: grid;
  gap: 14px;
  align-content: start;
}

.capacity-visual-body {
  display: grid;
  grid-template-columns: 112px minmax(0, 1fr);
  gap: 18px;
  align-items: center;
  padding: 0 18px 18px;
}

.capacity-ring-wrap {
  position: relative;
  width: 112px;
  height: 112px;
}

.capacity-ring-svg {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.capacity-ring-track {
  fill: none;
  stroke: var(--chart-track);
  stroke-width: 10;
}

.capacity-ring-fill {
  fill: none;
  stroke-width: 10;
  stroke-linecap: round;
  transition: stroke-dashoffset 0.25s ease;
}

.capacity-ring-center {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  text-align: center;
}

.capacity-ring-center strong {
  color: var(--color-heading);
  font-size: 20px;
  font-weight: 900;
  line-height: 1.1;
}

.capacity-ring-center small {
  color: var(--color-muted);
  font-size: 11px;
  font-weight: 700;
}

.capacity-breakdown {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.capacity-progress-track {
  height: 10px;
  border-radius: 999px;
  background: var(--chart-track);
  overflow: hidden;
}

.capacity-progress-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.25s ease;
}

.capacity-stats-dl,
.dataflow-legend-dl {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin: 0;
}

.dataflow-legend-dl {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.capacity-stats-dl dt,
.dataflow-legend-dl dt {
  display: flex;
  align-items: center;
  gap: 5px;
  color: var(--color-muted);
  font-size: 11px;
  font-weight: 800;
}

.capacity-stats-dl dd,
.dataflow-legend-dl dd {
  margin: 3px 0 0;
  color: var(--color-heading);
  font-size: 14px;
  font-weight: 800;
}

.capacity-meta-note,
.dataflow-empty-note {
  margin: 0;
  color: var(--color-muted);
  font-size: 12px;
}

.dataflow-visual-body {
  display: grid;
  gap: 14px;
  padding: 0 18px 18px;
}

.dataflow-svg-chart {
  height: 112px;
  width: 100%;
}

.dataflow-svg-chart svg {
  width: 100%;
  height: 100%;
  display: block;
}

.dataflow-grid-line {
  stroke: var(--chart-grid);
  stroke-width: 1;
}

.dataflow-bar-ingress {
  fill: var(--accent-cyan);
}

.dataflow-bar-egress {
  fill: var(--accent-green);
}

.dataflow-axis-label {
  fill: var(--text-muted);
  font-size: 10px;
  font-weight: 700;
}

.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.dot.ingress {
  background: var(--accent-cyan);
}

.dot.egress {
  background: var(--accent-green);
}

.dot.internal {
  background: var(--accent-violet);
}

@media (max-width: 980px) {
  .dashboard-visuals-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .capacity-visual-body {
    grid-template-columns: 1fr;
    justify-items: start;
  }

  .capacity-stats-dl,
  .dataflow-legend-dl {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
