<template>
  <section id="storage-workbench" class="content-grid single-page-grid">
    <div class="kpi-strip">
      <div class="kpi-card">
        <span>선택된 버킷</span>
        <strong>{{ selectedBucket || '-' }}</strong>
        <small>Storage 화면에서 버킷 전환 가능</small>
      </div>
      <div class="kpi-card tone-green">
        <span>탐색 모드</span>
        <strong>{{ objectViewMode === 'trash' ? 'Trash (휴지통)' : 'Active (활성 파일)' }}</strong>
        <small>삭제된 파일 복구 / 일반 파일 탐색</small>
      </div>
      <div class="kpi-card tone-amber">
        <span>현재 경로(Prefix)</span>
        <strong>{{ objectPrefix || '/' }}</strong>
        <small>폴더형 탐색 위치</small>
      </div>
      <div class="kpi-card tone-violet">
        <span>표시 파일 수</span>
        <strong>{{ Array.isArray(objects) ? objects.length : 0 }}</strong>
        <small>페이지당 {{ objectListLimit }}개 제한</small>
      </div>
    </div>

    <BucketDirectoryVisualizer
      v-if="selectedBucket && objectViewMode === 'active' && showDirectoryVisualizer"
      mode="objects"
      :bucket-name="selectedBucket"
      :tree="resolvedDirectoryTree"
      :active-prefix="objectPrefix"
      :loading="bucketDirectoryTreeLoading"
      @select-prefix="handleSelectObjectPrefix($event)"
      @refresh="handleRefreshDirectoryTree()"
    />

    <article class="panel object-panel" data-testid="object-panel">
      <div class="panel-head">
        <div>
          <p class="eyebrow">Objects</p>
          <h3>파일 탐색기</h3>
        </div>
        <div class="object-panel-head-actions">
          <button
            v-if="selectedBucket && objectViewMode === 'active'"
            type="button"
            class="ghost"
            data-testid="object-directory-visualizer-toggle"
            @click="showDirectoryVisualizer = !showDirectoryVisualizer"
          >
            {{ showDirectoryVisualizer ? '시각화 숨기기' : '디렉터리 시각화' }}
          </button>
          <strong class="bucket-label">{{ selectedBucket || '버킷 선택' }}</strong>
        </div>
      </div>

      <form class="inline-form object-filter" data-testid="object-filter-form" @submit.prevent="loadObjects()">
        <input
          data-testid="object-prefix-input"
          :value="objectPrefix"
          placeholder="prefix: images/"
          :disabled="!selectedBucket"
          @input="objectWs.objectPrefix.value = $event.target.value"
        />
        <input
          data-testid="object-search-input"
          :value="objectSearch"
          placeholder="검색: report"
          :disabled="!selectedBucket"
          @input="objectWs.objectSearch.value = $event.target.value"
        />
        <input
          data-testid="object-tag-filter-input"
          :value="objectTagFilter"
          placeholder="tag: project=osmu"
          :disabled="!selectedBucket"
          @input="objectWs.objectTagFilter.value = $event.target.value"
        />
        <select
          data-testid="object-list-limit-select"
          :value="objectListLimit"
          :disabled="!selectedBucket"
          @change="objectWs.objectListLimit.value = Number($event.target.value); loadObjects()"
        >
          <option v-for="limit in objectListLimitOptions" :key="limit" :value="limit">{{ limit }}개</option>
        </select>
        <button data-testid="object-search-button" type="submit" :disabled="!selectedBucket">검색</button>
        <button type="button" class="ghost" :disabled="!objectPrefix" @click="handleObjectPrefixUp()">상위</button>
        <button
          type="button"
          class="ghost"
          :disabled="!objectPrefix && !objectSearch && !objectTagFilter"
          @click="handleResetObjectFilter()"
        >
          초기화
        </button>
      </form>

      <div class="segmented-control" role="tablist" aria-label="Object view">
        <button
          type="button"
          :class="{ active: objectViewMode === 'active' }"
          :disabled="!selectedBucket"
          @click="handleObjectViewModeChange('active')"
        >
          Active
        </button>
        <button
          type="button"
          :class="{ active: objectViewMode === 'trash' }"
          :disabled="!selectedBucket"
          @click="handleObjectViewModeChange('trash')"
        >
          Trash
        </button>
      </div>

      <nav class="prefix-breadcrumb" data-testid="object-prefix-breadcrumb" aria-label="Object prefix">
        <button
          v-for="crumb in objectPrefixBreadcrumbs"
          :key="crumb.prefix"
          data-testid="object-prefix-breadcrumb-button"
          type="button"
          class="ghost"
          :disabled="crumb.prefix === objectPrefix"
          @click="handleSelectObjectPrefix(crumb.prefix)"
        >
          {{ crumb.label }}
        </button>
      </nav>

      <section v-if="!selectedBucket" class="empty-state-panel object-empty-state" data-testid="object-empty-state">
        <strong>버킷을 먼저 선택하세요.</strong>
        <small>Storage 페이지에서 버킷을 만들거나 선택하면 파일 업로드, 검색, 공유 링크, 버전 관리가 활성화됩니다.</small>
      </section>

      <form class="inline-form object-form" data-testid="object-upload-form" @submit.prevent="handleUploadObject()">
        <input data-testid="object-key-input" v-model="objectForm.key" placeholder="images/sample.png" :disabled="!selectedBucket" />
        <input data-testid="object-tags-input" v-model="objectForm.tags" placeholder="tags: project=osmu,stage=raw" :disabled="!selectedBucket" />
        <input data-testid="object-file-input" type="file" :disabled="!selectedBucket || uploadState.active" @change="handleFileChange($event)" />
        <button data-testid="object-upload-button" type="submit" :disabled="!canSubmitUpload">
          {{ uploadState.active ? '업로드 중' : '업로드' }}
        </button>
        <button data-testid="object-upload-cancel-button" type="button" class="ghost" :disabled="!uploadState.active" @click="handleCancelUpload()">
          취소
        </button>
        <button data-testid="object-upload-pause-button" type="button" class="ghost" :disabled="!uploadState.active || !uploadState.multipart" @click="$emit('pause-upload')">
          Pause
        </button>
        <button data-testid="object-upload-retry-button" type="button" class="ghost" :disabled="!canRetryUpload" @click="handleRetryUpload()">
          재시도
        </button>
        <button
          data-testid="object-presigned-upload-url-button"
          type="button"
          class="ghost"
          :disabled="!selectedBucket || !objectForm.key"
          @click="handleCreatePresignedUploadUrl()"
        >
          Presigned URL
        </button>
        <button
          data-testid="object-presigned-upload-complete-button"
          type="button"
          class="ghost"
          :disabled="!selectedBucket || !pendingUploadId || !objectForm.key"
          @click="handleCompletePresignedUpload()"
        >
          Complete URL
        </button>
      </form>

      <div
        v-if="uploadState.active || uploadState.retryable"
        class="upload-progress"
        data-testid="object-upload-progress"
        role="status"
        aria-live="polite"
      >
        <div>
          <strong>{{ uploadState.percent }}%</strong>
          <span>{{ formatBytes(uploadState.loadedBytes) }} / {{ formatBytes(uploadState.totalBytes) }}</span>
        </div>
        <progress :value="uploadState.percent" max="100"></progress>
        <p v-if="uploadState.message">{{ uploadState.message }}</p>
      </div>

      <section
        v-if="uploadStorageRemediation"
        class="object-storage-remediation"
        data-testid="object-storage-remediation-panel"
        aria-live="polite"
      >
        <div>
          <p class="eyebrow">Storage remediation</p>
          <strong data-testid="object-storage-remediation-title">{{ uploadStorageRemediation.title }}</strong>
          <small data-testid="object-storage-remediation-code">{{ uploadStorageRemediation.codeLabel }}</small>
        </div>
        <ul data-testid="object-storage-remediation-steps">
          <li v-for="step in uploadStorageRemediation.steps" :key="step">{{ step }}</li>
        </ul>
      </section>

      <section
        v-if="visibleMultipartResumeSessions.length > 0"
        class="resume-panel"
        aria-label="Pending multipart uploads"
        data-testid="object-multipart-resume-panel"
      >
        <div class="resume-panel-head">
          <strong>Pending multipart</strong>
          <span>{{ visibleMultipartResumeSessions.length }}</span>
        </div>
        <ul>
          <li
            v-for="session in visibleMultipartResumeSessions"
            :key="session.storageKey"
            :class="{ expired: session.expired }"
            data-testid="object-multipart-resume-row"
          >
            <span class="list-main">
              <b>{{ session.key }}</b>
              <small>
                {{ session.fileName }} / {{ formatBytes(session.fileSize) }} /
                {{ session.completedParts.length }} of {{ session.partCount || '-' }} parts /
                {{ formatMultipartResumeStatus(session) }}
              </small>
            </span>
            <span class="resume-actions">
              <button
                data-testid="object-multipart-resume-button"
                type="button"
                class="ghost"
                :disabled="session.expired || !isMatchingResumeSession(session)"
                @click="handleResumeMatchingMultipartUpload(session)"
              >
                Resume
              </button>
              <button data-testid="object-multipart-resume-delete-button" type="button" class="danger" @click="handleDiscardMultipartResume(session.storageKey)">Delete</button>
            </span>
          </li>
        </ul>
      </section>

      <form class="inline-form tag-form" data-testid="object-tag-form" @submit.prevent="handleUpdateObjectTags()">
        <input data-testid="object-tag-key-input" v-model="objectTagForm.key" placeholder="tag target key" :disabled="!selectedBucket" />
        <input data-testid="object-tag-value-input" v-model="objectTagForm.tags" placeholder="tags: project=osmu,stage=raw" :disabled="!selectedBucket" />
        <button data-testid="object-tag-save-button" type="submit" :disabled="!selectedBucket || !objectTagForm.key">태그 저장</button>
        <button
          data-testid="object-tag-reset-button"
          type="button"
          class="ghost"
          :disabled="!objectTagForm.key && !objectTagForm.tags"
          @click="handleResetObjectTagForm()"
        >
          취소
        </button>
      </form>

      <p v-if="presignedUrl" class="secret-box" data-testid="object-presigned-url">Presigned URL: {{ presignedUrl }}</p>

      <div class="table-wrap">
        <table data-testid="object-table">
          <thead>
            <tr>
              <th>키</th>
              <th>크기</th>
              <th>타입</th>
              <th>태그</th>
              <th>작업</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="prefix in objectPrefixes" :key="`prefix-${prefix}`" class="folder-row" data-testid="object-prefix-row">
              <td>
                <span class="object-prefix-cell">
                  <svg class="object-prefix-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path d="M2.5 5.5C2.5 4.4 3.4 3.5 4.5 3.5H8L9.8 5.5H15.5C16.6 5.5 17.5 6.4 17.5 7.5V14.5C17.5 15.6 16.6 16.5 15.5 16.5H4.5C3.4 16.5 2.5 15.6 2.5 14.5V5.5Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
                  </svg>
                  <strong>{{ formatPrefixName(prefix) }}</strong>
                  <small v-if="prefixSummary(prefix)?.totalObjects" class="object-prefix-count">{{ prefixSummary(prefix).totalObjects }}개</small>
                </span>
              </td>
              <td>
                <span v-if="prefixSummary(prefix)?.totalBytes" class="object-prefix-size-cell">
                  <span>{{ formatBytes(prefixSummary(prefix).totalBytes) }}</span>
                  <span class="object-prefix-mini-bar" aria-hidden="true">
                    <span :style="{ width: `${Math.max(4, Math.min(100, prefixSummary(prefix).sharePercent || 0))}%` }"></span>
                  </span>
                </span>
                <span v-else>-</span>
              </td>
              <td>prefix</td>
              <td>-</td>
              <td class="actions">
                <button data-testid="object-prefix-open-button" type="button" class="ghost" @click="handleOpenObjectPrefix(prefix)">열기</button>
              </td>
            </tr>
            <tr v-for="object in objects" :key="object.key">
              <td>
                <span
                  v-for="(part, index) in objectKeyParts(object.key)"
                  :key="`${object.key}-${index}`"
                  :data-testid="part.match ? 'object-key-match' : undefined"
                  :class="{ 'key-match': part.match }"
                >
                  {{ part.text }}
                </span>
                <small v-if="objectViewMode === 'trash'" class="object-subtext">
                  Deleted {{ formatDateTime(object.deletedAt) }}
                </small>
              </td>
              <td>{{ formatBytes(object.sizeBytes) }}</td>
              <td>{{ object.contentType || '-' }}</td>
              <td>{{ formatObjectTags(object.tags) }}</td>
              <td class="actions">
                <button data-testid="object-download-button" v-if="objectViewMode === 'active'" type="button" class="ghost" @click="handleDownloadObject(object.key)">다운로드</button>
                <button v-if="objectViewMode === 'active'" type="button" class="ghost" @click="handleCreatePresignedDownloadUrl(object.key)">URL</button>
                <button data-testid="object-tag-edit-button" v-if="objectViewMode === 'active'" type="button" class="ghost" @click="handleStartObjectTagEdit(object)">태그</button>
                <button
                  data-testid="object-detail-button"
                  v-if="objectViewMode === 'active'"
                  type="button"
                  class="ghost"
                  @click="handleLoadObjectMetadata(object.key)"
                >
                  상세
                </button>
                <button
                  data-testid="object-share-link-button"
                  v-if="objectViewMode === 'active'"
                  type="button"
                  class="ghost"
                  @click="handleCreateObjectShareLink(object.key)"
                >
                  공유
                </button>
                <button v-if="objectViewMode === 'active'" type="button" class="ghost" @click="handleLoadObjectVersions(object.key)">Versions</button>
                <button v-if="objectViewMode === 'active'" type="button" class="danger" @click="handleDeleteObject(object.key)">삭제</button>
                <button v-if="objectViewMode === 'trash'" type="button" class="ghost" @click="handleRestoreObject(object.key)">Restore</button>
                <button v-if="objectViewMode === 'trash'" type="button" class="danger" @click="handlePurgeObject(object.key)">Purge</button>
              </td>
            </tr>
            <tr v-if="objects.length === 0 && objectPrefixes.length === 0">
              <td colspan="5" class="empty">선택한 조건에 맞는 파일이 없습니다.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="panel-actions" v-if="objects.length > 0 || objectPrefixes.length > 0">
        <button data-testid="object-next-button" type="button" class="ghost" :disabled="!objectNextCursor" @click="handleLoadNextObjects()">다음 항목</button>
      </div>

      <section v-if="objectMetadata" class="object-detail-panel" data-testid="object-detail-panel">
        <div class="panel-head slim">
          <div>
            <p class="eyebrow">Object Detail</p>
            <h3>{{ objectMetadata.key }}</h3>
          </div>
          <div class="detail-actions">
            <span data-testid="object-metadata-sync-status" :class="['status-pill', metadataStatusClass(objectMetadata.syncStatus)]">
              {{ metadataStatusLabel(objectMetadata.syncStatus) }}
            </span>
            <button type="button" class="ghost" @click="objectWs.objectMetadata.value = null">닫기</button>
          </div>
        </div>
        <dl class="detail-grid">
          <div v-for="row in objectMetadataRows" :key="row.label">
            <dt>
              <span>{{ row.label }}</span>
              <small
                :class="['metadata-row-state', `metadata-row-state-${row.state || 'unknown'}`]"
                data-testid="object-metadata-row-state"
              >
                {{ objectMetadataRowStateLabel(row.state) }}
              </small>
            </dt>
            <dd>{{ row.value }}</dd>
          </div>
        </dl>
      </section>

      <section v-if="objectShareLinks.key" class="object-detail-panel" data-testid="object-share-link-panel">
        <div class="panel-head slim">
          <div>
            <p class="eyebrow">Share Links</p>
            <h3>{{ objectShareLinks.key }}</h3>
          </div>
          <button data-testid="object-share-link-cleanup-button" type="button" class="ghost" :disabled="objectShareLinks.pending" @click="handleCleanupObjectShareLinks()">
            만료 정리
          </button>
        </div>
        <div class="inline-form share-form">
          <input
            data-testid="object-share-link-password-input"
            :value="shareLinkPassword"
            type="password"
            placeholder="optional password"
            @input="objectWs.shareLinkPassword.value = $event.target.value"
          />
          <input
            data-testid="object-share-link-ip-allowlist-input"
            :value="shareLinkAllowedIpCidrs"
            placeholder="10.0.0.0/8,192.168.0.0/16"
            @input="objectWs.shareLinkAllowedIpCidrs.value = $event.target.value"
          />
          <button type="button" :disabled="objectShareLinks.pending" @click="handleCreateObjectShareLink(objectShareLinks.key)">새 링크</button>
        </div>
        <p v-if="shareLinkUrl" class="secret-box" data-testid="object-share-link-url">{{ shareLinkUrl }}</p>
        <ul class="compact-list">
          <li v-for="link in objectShareLinks.items" :key="link.id">
            <span class="list-main">
              <b>{{ link.status || 'ACTIVE' }}</b>
              <small>{{ link.url || link.publicUrl || '-' }}</small>
            </span>
            <span class="key-actions">
              <small>{{ link.downloadCount || 0 }} / {{ link.maxDownloads || '-' }}</small>
              <button type="button" class="danger" @click="handleRevokeObjectShareLink(link.id)">해제</button>
            </span>
          </li>
          <li v-if="objectShareLinks.items.length === 0" class="empty">공유 링크 없음</li>
        </ul>
      </section>

      <section v-if="objectVersions.key" class="object-detail-panel">
        <div class="panel-head slim">
          <div>
            <p class="eyebrow">Object Versions</p>
            <h3>{{ objectVersions.key }}</h3>
          </div>
          <button type="button" class="ghost" @click="resetObjectVersions()">닫기</button>
        </div>
        <ul class="compact-list version-list">
          <li v-for="version in objectVersions.items" :key="version.versionId">
            <span class="list-main">
              <b>{{ formatDateTime(version.createdAt) }}</b>
              <small>{{ version.versionId }} / {{ formatBytes(version.sizeBytes) }} / {{ version.contentType }}</small>
            </span>
            <span class="version-actions">
              <button type="button" class="ghost" :disabled="objectVersions.pending" @click="handleDownloadObjectVersion(version.versionId)">Download</button>
              <button type="button" class="ghost" :disabled="objectVersions.pending" @click="handleRestoreObjectVersion(version.versionId)">Restore</button>
              <button type="button" class="danger" :disabled="objectVersions.pending" @click="handleDeleteObjectVersion(version.versionId)">Delete</button>
            </span>
          </li>
          <li v-if="objectVersions.items.length === 0" class="empty">Version 없음</li>
        </ul>
      </section>
    </article>
  </section>
</template>

<script setup>
import { computed, inject, ref } from 'vue'
import BucketDirectoryVisualizer from '../common/BucketDirectoryVisualizer.vue'
import { OBJECT_WORKSPACE_KEY } from '../../composables/workspaceKeys.js'
import { objectListLimitOptions } from '../../utils/dashboardDefaults.js'
import { formatPrefixName } from '../../utils/objectExplorer.js'
import {
  formatBytes,
  formatDateTime,
  formatMultipartResumeStatus,
  formatObjectTags,
  metadataStatusClass,
  metadataStatusLabel,
} from '../../utils/formatters.js'

const objectWs = inject(OBJECT_WORKSPACE_KEY)
const {
  objectForm, objectTagForm, objectPrefix, objectSearch,
  objectTagFilter, objectViewMode, objectListLimit, objectPrefixes,
  objectNextCursor, objectMetadata, objectVersions, objectShareLinks,
  uploadState, objects, presignedUrl, shareLinkUrl,
  shareLinkPassword, shareLinkAllowedIpCidrs, pendingUploadId, canSubmitUpload,
  canRetryUpload, objectPrefixBreadcrumbs, visibleMultipartResumeSessions, objectMetadataRows,
  loadObjects, handleObjectViewModeChange, handleOpenObjectPrefix, handleSelectObjectPrefix,
  handleObjectPrefixUp, handleResetObjectFilter, handleFileChange, handleUploadObject,
  handleCancelUpload, handleRetryUpload, handleResumeMatchingMultipartUpload, handleDiscardMultipartResume,
  isMatchingResumeSession, handleCreatePresignedDownloadUrl, handleCreatePresignedUploadUrl, handleCompletePresignedUpload,
  handleStartObjectTagEdit, handleUpdateObjectTags, handleResetObjectTagForm, handleLoadObjectMetadata,
  handleLoadObjectVersions, resetObjectVersions, handleCreateObjectShareLink, handleRevokeObjectShareLink,
  handleCleanupObjectShareLinks, handleDownloadObject, handleDeleteObject, handleRestoreObject,
  handlePurgeObject, handleRestoreObjectVersion, handleDownloadObjectVersion, handleDeleteObjectVersion,
  handleLoadNextObjects, objectKeyParts, selectedBucket,
  resolvedDirectoryTree, bucketDirectoryTreeLoading, prefixSummary, handleRefreshDirectoryTree,
} = objectWs

const showDirectoryVisualizer = ref(true)

defineEmits(['pause-upload'])

const uploadStorageRemediation = computed(() => {
  const code = String(uploadState?.errorCode || '').toUpperCase()
  const status = Number(uploadState?.errorStatus || 0)
  if (!uploadState?.retryable || (code !== 'STORAGE_ERROR' && status !== 502)) {
    return null
  }
  const requestId = uploadState?.requestId ? `Request ID: ${uploadState.requestId}` : 'Request ID unavailable'
  return {
    title: 'Object storage is unavailable.',
    codeLabel: code && status ? `${code} / HTTP ${status} / ${requestId}` : `${code || 'STORAGE_ERROR'} / ${requestId}`,
    steps: [
      'Retry the upload after checking bucket selection and object key.',
      'Check storage backend status before trying large or multipart uploads again.',
      'Use the Request ID to correlate backend logs if the storage error repeats.',
    ],
  }
})




function objectMetadataRowStateLabel(state) {
  if (state === 'synced') return 'Synced'
  if (state === 'drift') return 'Drift'
  if (state === 'missing') return 'Missing'
  return 'Unknown'
}
</script>

<style scoped>
.object-panel-head-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.object-prefix-cell {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.object-prefix-icon {
  width: 17px;
  height: 17px;
  color: var(--accent-cyan);
  flex-shrink: 0;
}

.object-prefix-count {
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--accent-cyan-soft);
  color: var(--accent-cyan);
  font-size: 10px;
  font-weight: 700;
}

.object-prefix-size-cell {
  display: grid;
  gap: 3px;
  min-width: 72px;
}

.object-prefix-mini-bar {
  display: block;
  width: 72px;
  height: 4px;
  border-radius: 999px;
  background: var(--chart-track);
  overflow: hidden;
}

.object-prefix-mini-bar > span {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--accent-cyan);
}
</style>
