<template>
  <aside class="sidebar">
    <div class="brand-block">
      <div class="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="12" cy="5" rx="8" ry="3" />
          <path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
          <path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6" />
        </svg>
      </div>
      <div class="brand-copy">
        <p class="eyebrow">{{ t('common.brandEyebrow') }}</p>
        <h1>OSMU</h1>
        <p class="summary">{{ t('common.brandSummary') }}</p>
      </div>
    </div>

    <span class="sidebar-section-label">Workspace Navigation</span>
    <nav class="side-nav" aria-label="Dashboard sections">
      <RouterLink
        v-for="item in visiblePrimaryNavigationItems"
        :key="item.page"
        :to="item.to"
        :aria-label="item.label"
        :class="{ active: activePage === item.page }"
      >
        <span class="side-nav-icon" aria-hidden="true">
          <svg v-if="item.page === 'dashboard'" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>
          <svg v-else-if="item.page === 'quick-start'" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
          <svg v-else-if="item.page === 'storage'" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.66 3.58 3 8 3s8-1.34 8-3V6"/></svg>
          <svg v-else-if="item.page === 'objects'" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
          <svg v-else-if="item.page === 'developer'" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
          <svg v-else-if="item.page === 'admin'" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          <svg v-else viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
        </span>
        <span class="side-nav-copy">
          <strong>{{ item.label }}</strong>
          <small aria-hidden="true">{{ navHint(item.page) }}</small>
        </span>
      </RouterLink>
    </nav>

    <nav v-if="docsNavigationItem" class="side-nav sidebar-docs-nav" aria-label="Documentation">
      <RouterLink
        :to="docsNavigationItem.to"
        aria-label="Dev-Docs"
        :class="{ active: activePage === docsNavigationItem.page }"
        data-testid="dev-docs-nav-link"
      >
        <span class="side-nav-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
        </span>
        <span class="side-nav-copy">
          <strong>Dev-Docs</strong>
          <small aria-hidden="true">사용 가이드 · SDK 예제</small>
        </span>
      </RouterLink>
    </nav>

    <section id="status-list" class="status-list" data-testid="status-list">
      <div v-for="item in statusItems" :key="item.label" class="status-row">
        <span>{{ item.label }}</span>
        <strong :class="['status-pill', statusClass(item.value)]">{{ item.value }}</strong>
      </div>
    </section>

    <section v-if="sessionUser" class="session-card" data-testid="session-card">
      <span>{{ t('common.signedIn') }}</span>
      <strong>{{ sessionUser.name || sessionUser.loginId }}</strong>
      <small>{{ sessionUser.role }}</small>
    </section>
  </aside>
</template>

<script setup>
import { useI18n } from '../../utils/i18n.js'

const { t } = useI18n()

const NAV_HINTS = {
  dashboard: '전체 현황 · 준비도 · 트래픽',
  'quick-start': '3단계 빠른 버킷/키 시작',
  storage: '버킷 생성 · 용량 · 등급 요청',
  objects: '파일 탐색 · 업로드 · 공유',
  developer: 'Access Key · SDK 연동 코드',
  admin: '승인 · 정책 · 과금 · 사용자',
  audit: '접근 기록 · 보안 감사 로그',
}

function navHint(page) {
  return NAV_HINTS[page] || ''
}

defineProps({
  statusItems: { type: Array, required: true },
  visiblePrimaryNavigationItems: { type: Array, required: true },
  docsNavigationItem: { type: Object, default: null },
  activePage: { type: String, required: true },
  sessionUser: { type: Object, default: null },
  statusClass: { type: Function, required: true },
})
</script>
