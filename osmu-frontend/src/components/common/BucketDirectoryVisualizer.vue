<template>
  <article class="panel directory-viz-panel" data-testid="bucket-directory-visualizer">
    <div class="panel-head directory-viz-head">
      <div>
        <p class="eyebrow">Directory Storage Visualization</p>
        <h3>디렉터리별 저장소 시각화</h3>
      </div>
      <div class="directory-viz-head-actions">
        <div class="segmented-control directory-viz-modes" role="tablist" aria-label="Directory visualization mode">
          <button
            type="button"
            role="tab"
            :aria-selected="viewMode === 'tree'"
            :class="{ active: viewMode === 'tree' }"
            data-testid="directory-viz-mode-tree"
            @click="viewMode = 'tree'"
          >
            트리 탐색
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="viewMode === 'treemap'"
            :class="{ active: viewMode === 'treemap' }"
            data-testid="directory-viz-mode-treemap"
            @click="viewMode = 'treemap'"
          >
            용량 블록 맵
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="viewMode === 'distribution'"
            :class="{ active: viewMode === 'distribution' }"
            data-testid="directory-viz-mode-distribution"
            @click="viewMode = 'distribution'"
          >
            유형 · 폴더 분포
          </button>
        </div>
        <button
          type="button"
          class="ghost"
          :disabled="loading"
          data-testid="directory-tree-refresh-button"
          @click="$emit('refresh')"
        >
          {{ loading ? '갱신 중...' : '새로고침' }}
        </button>
      </div>
    </div>

    <div class="directory-summary-strip">
      <div class="dir-summary-chip">
        <span>선택 버킷</span>
        <strong>{{ bucketName || '-' }}</strong>
      </div>
      <div class="dir-summary-chip">
        <span>집계 용량</span>
        <strong>{{ formatBytes(normalizedTree.totalBytes) }}</strong>
        <small v-if="quotaPercentLabel">{{ quotaPercentLabel }}</small>
      </div>
      <div class="dir-summary-chip">
        <span>디렉터리 수</span>
        <strong>{{ normalizedTree.directoryCount }}</strong>
        <small>최대 깊이 {{ normalizedTree.maxDepth }}</small>
      </div>
      <div class="dir-summary-chip">
        <span>전체 파일 수</span>
        <strong>{{ normalizedTree.totalObjects }}</strong>
        <small>루트 직접 파일 {{ normalizedTree.rootFilesCount }}개</small>
      </div>
    </div>

    <p v-if="normalizedTree.truncated" class="dir-truncated-note">
      대용량 버킷 성능 보호를 위해 상위 10,000개 오브젝트 기준으로 디렉터리 분포를 집계했습니다.
    </p>

    <div v-if="isEmpty" class="dir-empty-state">
      <strong>아직 저장된 디렉터리나 파일이 없습니다.</strong>
      <small>Objects 페이지에서 <code>videos/raw/sample.mp4</code>처럼 슬래시(<code>/</code>)가 포함된 키로 업로드하면 디렉터리 계층이 자동 시각화됩니다.</small>
    </div>

    <!-- MODE 1: HIERARCHICAL TREE + INSPECTOR -->
    <div v-else-if="viewMode === 'tree'" class="dir-tree-layout">
      <div class="dir-tree-column">
        <div class="dir-tree-toolbar">
          <input
            v-model="filterText"
            type="search"
            class="dir-filter-input"
            placeholder="디렉터리 · 파일명 검색..."
            data-testid="directory-tree-filter-input"
          />
          <button type="button" class="ghost" data-testid="directory-tree-expand-all" @click="expandAll">모두 펼치기</button>
          <button type="button" class="ghost" data-testid="directory-tree-collapse-all" @click="collapseAll">접기</button>
        </div>

        <ul class="dir-tree-list" data-testid="directory-tree-list" role="tree">
          <li
            class="dir-tree-item dir-tree-root"
            :class="{ selected: inspectedPrefix === '' }"
            role="treeitem"
            :aria-selected="inspectedPrefix === ''"
            data-testid="directory-tree-root"
            @click="selectDirectory('')"
          >
            <span class="dir-chevron placeholder"></span>
            <svg class="dir-icon root" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M3 6.5C3 5.4 3.9 4.5 5 4.5H15C16.1 4.5 17 5.4 17 6.5V13.5C17 14.6 16.1 15.5 15 15.5H5C3.9 15.5 3 14.6 3 13.5V6.5Z" stroke="currentColor" stroke-width="1.6"/>
              <path d="M3 8.5H17" stroke="currentColor" stroke-width="1.4"/>
            </svg>
            <span class="dir-node-name">
              <strong>/ (루트)</strong>
              <small>직접 파일 {{ normalizedTree.rootFilesCount }}개 · 하위 폴더 {{ normalizedTree.directories.length }}개</small>
            </span>
            <span class="dir-node-metrics">
              <span class="dir-node-size">{{ formatBytes(normalizedTree.totalBytes) }}</span>
              <span class="dir-node-pct">100%</span>
            </span>
          </li>

          <li
            v-for="row in flattenedRows"
            :key="row.prefix"
            class="dir-tree-item"
            :class="{ selected: inspectedPrefix === row.prefix, matched: row.matched }"
            :style="{ '--depth': row.depth }"
            role="treeitem"
            :aria-expanded="row.hasChildren ? row.isExpanded : undefined"
            :aria-selected="inspectedPrefix === row.prefix"
            :data-prefix="row.prefix"
            data-testid="directory-tree-node"
            @click="selectDirectory(row.prefix)"
          >
            <button
              v-if="row.hasChildren"
              type="button"
              class="dir-chevron"
              :aria-label="row.isExpanded ? `${row.name} 접기` : `${row.name} 펼치기`"
              @click.stop="toggleExpand(row.prefix)"
            >
              <svg viewBox="0 0 16 16" fill="none" :class="{ rotated: row.isExpanded }">
                <path d="M6 4L10 8L6 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </button>
            <span v-else class="dir-chevron placeholder"></span>

            <svg class="dir-icon folder" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M2.5 5.5C2.5 4.4 3.4 3.5 4.5 3.5H8L9.8 5.5H15.5C16.6 5.5 17.5 6.4 17.5 7.5V14.5C17.5 15.6 16.6 16.5 15.5 16.5H4.5C3.4 16.5 2.5 15.6 2.5 14.5V5.5Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
            </svg>

            <span class="dir-node-name">
              <strong>{{ row.name }}/</strong>
              <small>{{ row.totalObjects }}개 파일<template v-if="row.hasChildren"> · 하위 {{ row.children.length }}</template></small>
            </span>

            <span class="dir-share-bar-wrap" aria-hidden="true">
              <span class="dir-share-bar">
                <span class="dir-share-fill" :class="toneClassForDepth(row.depth)" :style="{ width: `${barWidth(row.sharePercent)}%` }"></span>
              </span>
            </span>

            <span class="dir-node-metrics">
              <span class="dir-node-size">{{ formatBytes(row.totalBytes) }}</span>
              <span class="dir-node-pct">{{ formatPercent(row.sharePercent) }}</span>
            </span>
          </li>

          <li v-if="flattenedRows.length === 0 && filterText.trim()" class="dir-tree-no-match">
            '{{ filterText }}'에 해당하는 디렉터리나 파일이 없습니다.
          </li>
        </ul>
      </div>

      <aside class="dir-inspector" data-testid="directory-inspector-panel">
        <div class="dir-inspector-head">
          <div>
            <p class="eyebrow">Directory Inspector</p>
            <h4 class="dir-inspector-path">{{ inspectedPrefix || '/ (버킷 루트)' }}</h4>
          </div>
          <span class="dir-inspector-badge">{{ formatPercent(inspectedSummary.sharePercent) }}</span>
        </div>

        <div class="dir-inspector-metrics">
          <div>
            <span>누적 용량</span>
            <strong>{{ formatBytes(inspectedSummary.totalBytes) }}</strong>
          </div>
          <div>
            <span>전체 파일</span>
            <strong>{{ inspectedSummary.totalObjects }}개</strong>
          </div>
          <div>
            <span>직접 파일</span>
            <strong>{{ inspectedSummary.directObjects }}개</strong>
          </div>
        </div>

        <div v-if="inspectedSummary.children.length > 0" class="dir-inspector-section">
          <p class="dir-inspector-label">하위 디렉터리 ({{ inspectedSummary.children.length }})</p>
          <div class="dir-subfolders-grid">
            <button
              v-for="child in inspectedSummary.children"
              :key="child.prefix"
              type="button"
              class="dir-subfolder-chip"
              @click="selectDirectory(child.prefix, true)"
            >
              <strong>{{ child.name }}/</strong>
              <small>{{ formatBytes(child.totalBytes) }} · {{ child.totalObjects }}개</small>
            </button>
          </div>
        </div>

        <div class="dir-inspector-section">
          <p class="dir-inspector-label">현재 위치 파일 미리보기 (용량순 최대 10개)</p>
          <ul v-if="inspectedSummary.directFiles.length > 0" class="dir-file-preview-list">
            <li v-for="file in inspectedSummary.directFiles" :key="file.key">
              <span class="dir-file-name" :title="file.key">{{ file.name }}</span>
              <span class="dir-file-size">{{ formatBytes(file.sizeBytes) }}</span>
            </li>
          </ul>
          <p v-else class="dir-file-empty">직접 저장된 파일이 없습니다 (하위 디렉터리에 파일 보관 중).</p>
        </div>

        <div class="dir-inspector-actions">
          <button
            v-if="mode === 'storage'"
            type="button"
            data-testid="directory-open-objects-button"
            @click="$emit('open-in-objects', inspectedPrefix)"
          >
            파일 탐색기(Objects)에서 열기
          </button>
          <button
            v-else
            type="button"
            class="ghost"
            :disabled="inspectedPrefix === activePrefix"
            @click="$emit('select-prefix', inspectedPrefix)"
          >
            이 경로로 테이블 필터 적용
          </button>
        </div>
      </aside>
    </div>

    <!-- MODE 2: PROPORTIONAL CAPACITY TREEMAP -->
    <div v-else-if="viewMode === 'treemap'" class="dir-treemap-section">
      <div class="dir-treemap-toolbar">
        <div class="dir-treemap-crumbs">
          <button type="button" class="ghost" :disabled="treemapPrefix === ''" @click="treemapPrefix = ''">/</button>
          <template v-for="crumb in treemapBreadcrumbs" :key="crumb.prefix">
            <span class="dir-crumb-sep">/</span>
            <button
              type="button"
              class="ghost"
              :disabled="crumb.prefix === treemapPrefix"
              @click="treemapPrefix = crumb.prefix"
            >
              {{ crumb.label }}
            </button>
          </template>
        </div>
        <button
          v-if="mode === 'storage'"
          type="button"
          class="ghost"
          @click="$emit('open-in-objects', treemapPrefix)"
        >
          현재 위치 Objects에서 열기
        </button>
      </div>

      <div class="dir-treemap-grid" data-testid="directory-treemap-grid">
        <button
          v-for="(tile, index) in treemapTiles"
          :key="tile.prefix"
          type="button"
          class="dir-treemap-tile"
          :class="tileToneClass(index)"
          :style="{ flexGrow: tile.weight, flexBasis: `${tile.basisPercent}%` }"
          :data-prefix="tile.prefix"
          data-testid="directory-treemap-tile"
          @click="handleTreemapTileClick(tile)"
        >
          <div class="dir-tile-top">
            <strong class="dir-tile-name">{{ tile.name }}/</strong>
            <span class="dir-tile-pct">{{ formatPercent(tile.localSharePercent) }}</span>
          </div>
          <div class="dir-tile-bottom">
            <span class="dir-tile-bytes">{{ formatBytes(tile.totalBytes) }}</span>
            <small>{{ tile.totalObjects }}개 파일<template v-if="tile.children?.length"> · 클릭해 진입</template></small>
          </div>
        </button>

        <div
          v-if="treemapDirectFilesBytes > 0"
          class="dir-treemap-tile tone-slate is-static"
          :style="{ flexGrow: Math.max(1, treemapDirectFilesShare), flexBasis: `${Math.max(16, Math.min(45, treemapDirectFilesShare))}%` }"
        >
          <div class="dir-tile-top">
            <strong class="dir-tile-name">직접 파일</strong>
            <span class="dir-tile-pct">{{ formatPercent(treemapDirectFilesShare) }}</span>
          </div>
          <div class="dir-tile-bottom">
            <span class="dir-tile-bytes">{{ formatBytes(treemapDirectFilesBytes) }}</span>
            <small>{{ treemapDirectFilesCount }}개 파일</small>
          </div>
        </div>

        <div v-if="treemapTiles.length === 0 && treemapDirectFilesBytes === 0" class="dir-empty-state">
          <strong>이 디렉터리에 표시할 하위 항목이 없습니다.</strong>
        </div>
      </div>
    </div>

    <!-- MODE 3: FILE-TYPE & TOP-DIRECTORY DISTRIBUTION -->
    <div v-else class="dir-distribution-grid" data-testid="directory-distribution-panel">
      <section class="dir-dist-card">
        <div class="dir-dist-head">
          <h4>파일 유형별 용량 분포</h4>
          <small>{{ normalizedTree.categories.length }}개 유형</small>
        </div>

        <div class="dir-stacked-bar" role="img" aria-label="File category capacity distribution">
          <span
            v-for="cat in normalizedTree.categories"
            :key="cat.code"
            class="dir-stacked-seg"
            :class="`cat-${cat.code.toLowerCase()}`"
            :style="{ width: `${Math.max(cat.sharePercent, 2)}%` }"
            :title="`${cat.label}: ${formatBytes(cat.sizeBytes)} (${cat.sharePercent}%)`"
          ></span>
        </div>

        <ul class="dir-category-legend">
          <li v-for="cat in normalizedTree.categories" :key="cat.code">
            <span class="dir-cat-dot" :class="`cat-${cat.code.toLowerCase()}`"></span>
            <span class="dir-cat-label">
              <strong>{{ cat.label }}</strong>
              <small>{{ cat.objectCount }}개 파일</small>
            </span>
            <span class="dir-cat-values">
              <strong>{{ formatBytes(cat.sizeBytes) }}</strong>
              <small>{{ formatPercent(cat.sharePercent) }}</small>
            </span>
          </li>
        </ul>
      </section>

      <section class="dir-dist-card">
        <div class="dir-dist-head">
          <h4>용량 상위 디렉터리 (Top 8)</h4>
          <small>전체 버킷 누적 기준</small>
        </div>

        <ul class="dir-top-list">
          <li v-for="(dir, index) in topDirectories" :key="dir.prefix">
            <button type="button" class="dir-top-btn" @click="jumpToDirectory(dir.prefix)">
              <div class="dir-top-row">
                <span class="dir-top-rank">{{ String(index + 1).padStart(2, '0') }}</span>
                <strong class="dir-top-path">{{ dir.prefix }}</strong>
                <span class="dir-top-size">{{ formatBytes(dir.totalBytes) }}</span>
                <span class="dir-top-pct">{{ formatPercent(dir.sharePercent) }}</span>
              </div>
              <div class="dir-share-bar">
                <span
                  class="dir-share-fill"
                  :class="tileToneClass(index)"
                  :style="{ width: `${barWidth(dir.sharePercent)}%` }"
                ></span>
              </div>
            </button>
          </li>
          <li v-if="topDirectories.length === 0" class="dir-file-empty">디렉터리 없음 (루트 파일만 존재)</li>
        </ul>
      </section>
    </div>
  </article>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import {
  buildBucketDirectoryTree,
  collectAllDirectoryPrefixes,
  findDirectoryNode,
  flattenDirectoryNodes,
  flattenDirectoryTree,
  normalizeBucketDirectoryTree,
} from '@/utils/directoryTree'
import { formatBytes } from '@/utils/formatters'

const props = defineProps({
  bucketName: { type: String, default: '' },
  tree: { type: Object, default: null },
  loading: { type: Boolean, default: false },
  mode: { type: String, default: 'storage' },
  activePrefix: { type: String, default: '' },
})

const emit = defineEmits(['select-prefix', 'open-in-objects', 'refresh'])

const viewMode = ref('tree')
const filterText = ref('')
const expandedPrefixes = ref(new Set())
const inspectedPrefix = ref(props.activePrefix || '')
const treemapPrefix = ref('')

const normalizedTree = computed(() => {
  if (props.tree) {
    return normalizeBucketDirectoryTree(props.tree, { bucketName: props.bucketName })
  }
  return buildBucketDirectoryTree({ bucketName: props.bucketName })
})

const isEmpty = computed(() => (
  normalizedTree.value.totalObjects === 0
  && normalizedTree.value.directoryCount === 0
  && normalizedTree.value.rootFilesCount === 0
))

const quotaPercentLabel = computed(() => {
  const quota = normalizedTree.value.quotaBytes
  if (!quota || quota <= 0) return ''
  const pct = (normalizedTree.value.totalBytes * 100) / quota
  return `할당 ${formatBytes(quota)} 중 ${pct >= 1 ? pct.toFixed(1) : pct.toFixed(2)}%`
})

const flattenedRows = computed(() => flattenDirectoryTree(normalizedTree.value.directories, {
  expandedPrefixes: expandedPrefixes.value,
  filterText: filterText.value,
}))

const inspectedSummary = computed(() => {
  if (inspectedPrefix.value) {
    const node = findDirectoryNode(normalizedTree.value.directories, inspectedPrefix.value)
    if (node) {
      return {
        prefix: node.prefix,
        totalBytes: node.totalBytes,
        totalObjects: node.totalObjects,
        directBytes: node.directBytes,
        directObjects: node.directObjects,
        sharePercent: node.sharePercent,
        children: node.children || [],
        directFiles: node.directFiles || [],
      }
    }
  }
  return {
    prefix: '',
    totalBytes: normalizedTree.value.totalBytes,
    totalObjects: normalizedTree.value.totalObjects,
    directBytes: normalizedTree.value.rootFilesBytes,
    directObjects: normalizedTree.value.rootFilesCount,
    sharePercent: normalizedTree.value.totalBytes > 0 ? 100 : 0,
    children: normalizedTree.value.directories || [],
    directFiles: normalizedTree.value.rootFiles || [],
  }
})

const treemapNode = computed(() => (
  treemapPrefix.value
    ? findDirectoryNode(normalizedTree.value.directories, treemapPrefix.value)
    : null
))

const treemapBreadcrumbs = computed(() => {
  const parts = String(treemapPrefix.value || '').split('/').filter(Boolean)
  const crumbs = []
  let acc = ''
  for (const part of parts) {
    acc += `${part}/`
    crumbs.push({ label: part, prefix: acc })
  }
  return crumbs
})

const treemapScopeBytes = computed(() => (
  treemapNode.value ? treemapNode.value.totalBytes : normalizedTree.value.totalBytes
))

const treemapDirectFilesBytes = computed(() => (
  treemapNode.value ? treemapNode.value.directBytes : normalizedTree.value.rootFilesBytes
))

const treemapDirectFilesCount = computed(() => (
  treemapNode.value ? treemapNode.value.directObjects : normalizedTree.value.rootFilesCount
))

const treemapDirectFilesShare = computed(() => {
  if (treemapScopeBytes.value <= 0) return 0
  return Math.round((treemapDirectFilesBytes.value * 1000) / treemapScopeBytes.value) / 10
})

const treemapTiles = computed(() => {
  const list = treemapNode.value ? (treemapNode.value.children || []) : (normalizedTree.value.directories || [])
  const scopeTotal = treemapScopeBytes.value
  return list.map((node) => {
    const localSharePercent = scopeTotal > 0
      ? Math.round((node.totalBytes * 1000) / scopeTotal) / 10
      : 0
    return {
      ...node,
      localSharePercent,
      weight: Math.max(1, Math.round(localSharePercent || 10)),
      basisPercent: Math.max(18, Math.min(60, Math.round(localSharePercent || 22))),
    }
  })
})

const topDirectories = computed(() => (
  flattenDirectoryNodes(normalizedTree.value.directories)
    .sort((a, b) => b.totalBytes - a.totalBytes || b.totalObjects - a.totalObjects)
    .slice(0, 8)
))

function initDefaultExpansion(directories) {
  const next = new Set()
  const walk = (nodes) => {
    for (const node of nodes || []) {
      if (node.depth <= 2) {
        next.add(node.prefix)
        walk(node.children)
      }
    }
  }
  walk(directories)
  expandedPrefixes.value = next
}

watch(
  () => [props.bucketName, normalizedTree.value.directoryCount],
  () => {
    initDefaultExpansion(normalizedTree.value.directories)
    if (inspectedPrefix.value && !findDirectoryNode(normalizedTree.value.directories, inspectedPrefix.value)) {
      inspectedPrefix.value = ''
    }
    if (treemapPrefix.value && !findDirectoryNode(normalizedTree.value.directories, treemapPrefix.value)) {
      treemapPrefix.value = ''
    }
  },
  { immediate: true },
)

watch(
  () => props.activePrefix,
  (nextPrefix) => {
    if (props.mode === 'objects') {
      inspectedPrefix.value = nextPrefix || ''
      if (nextPrefix) {
        const nextExpanded = new Set(expandedPrefixes.value)
        const parts = nextPrefix.split('/').filter(Boolean)
        let acc = ''
        for (const part of parts) {
          acc += `${part}/`
          nextExpanded.add(acc)
        }
        expandedPrefixes.value = nextExpanded
      }
    }
  },
)

function toggleExpand(prefix) {
  const next = new Set(expandedPrefixes.value)
  if (next.has(prefix)) {
    next.delete(prefix)
  } else {
    next.add(prefix)
  }
  expandedPrefixes.value = next
}

function expandAll() {
  expandedPrefixes.value = new Set(collectAllDirectoryPrefixes(normalizedTree.value.directories))
}

function collapseAll() {
  expandedPrefixes.value = new Set()
}

function selectDirectory(prefix, ensureExpanded = false) {
  inspectedPrefix.value = prefix
  if (ensureExpanded && prefix) {
    const next = new Set(expandedPrefixes.value)
    next.add(prefix)
    expandedPrefixes.value = next
  }
  emit('select-prefix', prefix)
}

function handleTreemapTileClick(tile) {
  inspectedPrefix.value = tile.prefix
  if (tile.children && tile.children.length > 0) {
    treemapPrefix.value = tile.prefix
  }
  emit('select-prefix', tile.prefix)
}

function jumpToDirectory(prefix) {
  selectDirectory(prefix, true)
  viewMode.value = 'tree'
}

function formatPercent(value) {
  const num = Number(value || 0)
  if (num <= 0) return '0%'
  return num >= 10 ? `${num.toFixed(1)}%` : `${num.toFixed(1)}%`
}

function barWidth(percent) {
  const num = Number(percent || 0)
  if (num <= 0) return 0
  return Math.max(4, Math.min(100, num))
}

function toneClassForDepth(depth) {
  if (depth === 1) return 'tone-cyan'
  if (depth === 2) return 'tone-green'
  if (depth === 3) return 'tone-violet'
  return 'tone-amber'
}

function tileToneClass(index) {
  const tones = ['tone-cyan', 'tone-green', 'tone-violet', 'tone-amber']
  return tones[index % tones.length]
}
</script>

<style scoped>
.directory-viz-panel {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.directory-viz-head {
  flex-wrap: wrap;
  gap: 12px;
}

.directory-viz-head-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.directory-summary-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.dir-summary-chip {
  display: grid;
  gap: 3px;
  padding: 12px 14px;
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  background: var(--bg-panel-elevated);
  min-width: 0;
}

.dir-summary-chip span {
  font-size: 11px;
  font-weight: 700;
  color: var(--text-muted);
}

.dir-summary-chip strong {
  font-size: 15px;
  color: var(--text-heading);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dir-summary-chip small {
  font-size: 11px;
  color: var(--text-subtle);
}

.dir-truncated-note {
  margin: 0;
  padding: 9px 12px;
  border-left: 3px solid var(--accent-amber);
  border-radius: 0 6px 6px 0;
  background: var(--accent-amber-soft);
  color: var(--text-body);
  font-size: 12px;
}

.dir-empty-state {
  display: grid;
  gap: 6px;
  padding: 28px 20px;
  border: 1px dashed var(--border-strong);
  border-radius: 8px;
  background: var(--bg-inset);
  color: var(--text-body);
  text-align: center;
}

.dir-empty-state strong {
  color: var(--text-heading);
}

.dir-empty-state small {
  color: var(--text-muted);
}

.dir-tree-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(260px, 0.85fr);
  gap: 14px;
  min-width: 0;
}

.dir-tree-column {
  display: grid;
  align-content: start;
  gap: 10px;
  min-width: 0;
}

.dir-tree-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.dir-filter-input {
  flex: 1 1 180px;
  min-width: 0;
}

.dir-tree-list {
  list-style: none;
  margin: 0;
  padding: 6px;
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  background: var(--bg-inset);
  display: grid;
  gap: 4px;
  max-height: 410px;
  overflow-y: auto;
}

.dir-tree-item {
  --depth: 0;
  display: grid;
  grid-template-columns: 20px 20px minmax(0, 1fr) minmax(60px, 110px) auto;
  align-items: center;
  gap: 8px;
  padding: 8px 10px 8px calc(10px + var(--depth) * 18px);
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--text-body);
  cursor: pointer;
  min-width: 0;
  transition: background 0.14s ease, border-color 0.14s ease;
}

.dir-tree-item.dir-tree-root {
  grid-template-columns: 20px 20px minmax(0, 1fr) auto;
  border-bottom: 1px solid var(--border-subtle);
  border-radius: 6px 6px 0 0;
  margin-bottom: 2px;
}

.dir-tree-item:hover {
  background: var(--bg-hover);
}

.dir-tree-item.selected {
  background: var(--accent-cyan-soft);
  border-color: var(--accent-cyan-border);
  color: var(--text-heading);
}

.dir-tree-item.matched strong {
  color: var(--accent-cyan);
}

.dir-chevron {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
}

.dir-chevron:hover {
  background: var(--bg-hover);
  color: var(--text-heading);
}

.dir-chevron svg {
  width: 14px;
  height: 14px;
  transition: transform 0.15s ease;
}

.dir-chevron svg.rotated {
  transform: rotate(90deg);
}

.dir-chevron.placeholder {
  pointer-events: none;
}

.dir-icon {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

.dir-icon.root {
  color: var(--accent-green);
}

.dir-icon.folder {
  color: var(--accent-cyan);
}

.dir-node-name {
  display: grid;
  gap: 1px;
  min-width: 0;
}

.dir-node-name strong {
  font-size: 13px;
  color: var(--text-heading);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dir-node-name small {
  font-size: 11px;
  color: var(--text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dir-share-bar-wrap {
  display: block;
  min-width: 0;
}

.dir-share-bar {
  display: block;
  width: 100%;
  height: 6px;
  border-radius: 999px;
  background: var(--chart-track);
  overflow: hidden;
}

.dir-share-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
}

.dir-share-fill.tone-cyan { background: var(--accent-cyan); }
.dir-share-fill.tone-green { background: var(--accent-green); }
.dir-share-fill.tone-violet { background: var(--accent-violet); }
.dir-share-fill.tone-amber { background: var(--accent-amber); }

.dir-node-metrics {
  display: grid;
  justify-items: end;
  gap: 1px;
  white-space: nowrap;
}

.dir-node-size {
  font-size: 12px;
  font-weight: 700;
  color: var(--text-heading);
}

.dir-node-pct {
  font-size: 10px;
  font-weight: 700;
  color: var(--text-muted);
}

.dir-tree-no-match {
  padding: 18px;
  text-align: center;
  color: var(--text-muted);
  font-size: 12px;
}

.dir-inspector {
  display: grid;
  align-content: start;
  gap: 14px;
  padding: 14px;
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  background: var(--bg-panel-elevated);
  min-width: 0;
}

.dir-inspector-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
}

.dir-inspector-path {
  margin: 4px 0 0;
  font-size: 15px;
  color: var(--text-heading);
  word-break: break-all;
}

.dir-inspector-badge {
  flex-shrink: 0;
  padding: 4px 9px;
  border-radius: 999px;
  border: 1px solid var(--accent-cyan-border);
  background: var(--accent-cyan-soft);
  color: var(--accent-cyan);
  font-size: 11px;
  font-weight: 800;
}

.dir-inspector-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.dir-inspector-metrics > div {
  display: grid;
  gap: 2px;
  padding: 8px 10px;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  background: var(--bg-inset);
}

.dir-inspector-metrics span {
  font-size: 10px;
  color: var(--text-muted);
  font-weight: 700;
}

.dir-inspector-metrics strong {
  font-size: 13px;
  color: var(--text-heading);
}

.dir-inspector-section {
  display: grid;
  gap: 7px;
}

.dir-inspector-label {
  margin: 0;
  font-size: 11px;
  font-weight: 800;
  color: var(--text-muted);
}

.dir-subfolders-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.dir-subfolder-chip {
  display: grid;
  gap: 2px;
  text-align: left;
  padding: 6px 10px;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  background: var(--bg-inset);
  color: var(--text-heading);
  cursor: pointer;
}

.dir-subfolder-chip:hover {
  border-color: var(--accent-cyan-border);
  background: var(--accent-cyan-soft);
}

.dir-subfolder-chip strong {
  font-size: 12px;
}

.dir-subfolder-chip small {
  font-size: 10px;
  color: var(--text-muted);
}

.dir-file-preview-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 4px;
  max-height: 180px;
  overflow-y: auto;
}

.dir-file-preview-list li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 6px 9px;
  border: 1px solid var(--border-subtle);
  border-radius: 5px;
  background: var(--bg-inset);
  font-size: 12px;
}

.dir-file-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-body);
}

.dir-file-size {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 700;
  color: var(--text-heading);
}

.dir-file-empty {
  margin: 0;
  font-size: 12px;
  color: var(--text-muted);
}

.dir-inspector-actions {
  display: flex;
  gap: 8px;
}

.dir-inspector-actions button {
  width: 100%;
}

/* Treemap */
.dir-treemap-section {
  display: grid;
  gap: 12px;
}

.dir-treemap-toolbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.dir-treemap-crumbs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}

.dir-crumb-sep {
  color: var(--text-subtle);
  font-size: 12px;
}

.dir-treemap-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  min-height: 180px;
}

.dir-treemap-tile {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
  min-height: 112px;
  padding: 14px 16px;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  text-align: left;
  cursor: pointer;
  color: var(--text-heading);
  transition: transform 0.14s ease, border-color 0.14s ease;
}

.dir-treemap-tile:hover:not(.is-static) {
  transform: translateY(-2px);
}

.dir-treemap-tile.is-static {
  cursor: default;
}

.dir-treemap-tile.tone-cyan {
  background: linear-gradient(145deg, rgba(56, 189, 248, 0.22), var(--bg-panel-elevated));
  border-color: rgba(56, 189, 248, 0.5);
}

.dir-treemap-tile.tone-green {
  background: linear-gradient(145deg, rgba(34, 197, 94, 0.2), var(--bg-panel-elevated));
  border-color: rgba(34, 197, 94, 0.45);
}

.dir-treemap-tile.tone-violet {
  background: linear-gradient(145deg, rgba(167, 139, 250, 0.22), var(--bg-panel-elevated));
  border-color: rgba(167, 139, 250, 0.45);
}

.dir-treemap-tile.tone-amber {
  background: linear-gradient(145deg, rgba(245, 158, 11, 0.2), var(--bg-panel-elevated));
  border-color: rgba(245, 158, 11, 0.45);
}

.dir-treemap-tile.tone-slate {
  background: var(--bg-inset);
  border-style: dashed;
}

.dir-tile-top,
.dir-tile-bottom {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
}

.dir-tile-name {
  font-size: 15px;
  color: var(--text-heading);
  word-break: break-all;
}

.dir-tile-pct {
  font-size: 13px;
  font-weight: 800;
  color: var(--text-heading);
}

.dir-tile-bytes {
  font-size: 16px;
  font-weight: 800;
  color: var(--text-heading);
}

.dir-tile-bottom small {
  font-size: 11px;
  color: var(--text-muted);
}

/* Distribution */
.dir-distribution-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.dir-dist-card {
  display: grid;
  align-content: start;
  gap: 14px;
  padding: 14px;
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  background: var(--bg-panel-elevated);
  min-width: 0;
}

.dir-dist-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
}

.dir-dist-head h4 {
  margin: 0;
  font-size: 14px;
  color: var(--text-heading);
}

.dir-dist-head small {
  font-size: 11px;
  color: var(--text-muted);
}

.dir-stacked-bar {
  display: flex;
  height: 16px;
  border-radius: 999px;
  overflow: hidden;
  gap: 2px;
  background: var(--chart-track);
}

.dir-stacked-seg {
  display: block;
  height: 100%;
}

.cat-media { background: var(--accent-cyan); }
.cat-image { background: var(--accent-green); }
.cat-data { background: var(--accent-violet); }
.cat-document { background: var(--accent-amber); }
.cat-archive { background: var(--accent-red); }
.cat-other { background: var(--text-subtle); }

.dir-category-legend {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 7px;
}

.dir-category-legend li {
  display: grid;
  grid-template-columns: 12px minmax(0, 1fr) auto;
  align-items: center;
  gap: 9px;
  padding: 7px 10px;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  background: var(--bg-inset);
}

.dir-cat-dot {
  width: 10px;
  height: 10px;
  border-radius: 3px;
}

.dir-cat-label,
.dir-cat-values {
  display: grid;
  gap: 1px;
}

.dir-cat-values {
  justify-items: end;
}

.dir-cat-label strong,
.dir-cat-values strong {
  font-size: 12px;
  color: var(--text-heading);
}

.dir-cat-label small,
.dir-cat-values small {
  font-size: 10px;
  color: var(--text-muted);
}

.dir-top-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 8px;
}

.dir-top-btn {
  display: grid;
  gap: 6px;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  background: var(--bg-inset);
  color: var(--text-heading);
  text-align: left;
  cursor: pointer;
}

.dir-top-btn:hover {
  border-color: var(--accent-cyan-border);
  background: var(--accent-cyan-soft);
}

.dir-top-row {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 8px;
}

.dir-top-rank {
  font-size: 11px;
  font-weight: 800;
  color: var(--accent-cyan);
}

.dir-top-path {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
}

.dir-top-size {
  font-size: 12px;
  font-weight: 700;
}

.dir-top-pct {
  font-size: 11px;
  color: var(--text-muted);
  min-width: 38px;
  text-align: right;
}

@media (max-width: 960px) {
  .directory-summary-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .dir-tree-layout,
  .dir-distribution-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 560px) {
  .dir-tree-item {
    grid-template-columns: 18px 18px minmax(0, 1fr) auto;
  }

  .dir-share-bar-wrap {
    display: none;
  }

  .dir-inspector-metrics {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
