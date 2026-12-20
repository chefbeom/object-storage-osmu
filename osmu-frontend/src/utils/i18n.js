import { computed, ref } from 'vue'

const LOCALE_STORAGE_KEY = 'osmu.ui.locale.v1'

const messages = {
  ko: {
    common: {
      brandEyebrow: '프라이빗 오브젝트 스토리지',
      brandSummary: '기업 내부 파일을 S3 호환 API와 포털로 운영하는 스토리지 콘솔',
      signedIn: '로그인 계정',
      refresh: '새로고침',
      signOut: '로그아웃',
      busy: '요청 처리 중...',
      copy: '복사',
      copied: '복사됨',
      localeToggle: 'EN',
      localeLabel: '언어 전환 (한국어 / English)',
      noBucketSelected: '선택된 버킷 없음',
    },
    pages: {
      dashboard: {
        eyebrow: '운영 대시보드',
        title: '필요한 운영 패널만 골라 보는 대시보드입니다.',
        description: '스토리지 사용량, 서비스 상태, 데이터 입출력, 운영 준비도를 한눈에 확인하고 패널을 직접 구성합니다.',
      },
      'quick-start': {
        eyebrow: '빠른 시작',
        title: '저장소를 만들고 Access Key를 발급해 바로 연결하세요.',
        description: '버킷 생성, 인증 키 발급, 클라이언트 연결 예시 복사를 한 화면에서 빠르게 완료합니다.',
      },
      storage: {
        eyebrow: '스토리지',
        title: '버킷을 만들고 용량과 소유 범위를 관리합니다.',
        description: '부서 또는 사용자 단위 버킷을 만들고, 동기화와 삭제 같은 스토리지 관리 작업을 수행합니다.',
      },
      objects: {
        eyebrow: '오브젝트',
        title: '선택한 버킷 안의 파일을 탐색하고 업로드합니다.',
        description: 'prefix, 검색, 태그 필터로 파일을 찾고 업로드, 다운로드, 공유 링크, 버전 작업을 처리합니다.',
      },
      developer: {
        eyebrow: '개발자',
        title: 'Access Key와 S3 호환 접속을 관리합니다.',
        description: '허용된 버킷 범위로 API Key를 발급하고 AWS SDK·CLI로 데이터를 바로 연동합니다.',
      },
      admin: {
        eyebrow: '관리자',
        title: '접근 키, 정책, 조직, 사용자를 관리합니다.',
        description: 'S3 접근 키, 버킷 권한, 라이프사이클, 쿼터, 과금, 공유 정책을 한곳에서 운영합니다.',
      },
      audit: {
        eyebrow: '감사 로그',
        title: '요청과 변경 이력을 추적합니다.',
        description: '이벤트 유형, 행위자, 대상, 결과, 요청 ID 기준으로 감사 로그를 조회하고 CSV로 내보냅니다.',
      },
      docs: {
        eyebrow: '개발 문서',
        title: 'OSMU를 처음부터 안전하게 사용하는 방법',
        description: '역할별 사용 절차, 운영 원칙, API 예제와 자동화 가이드를 한곳에서 확인합니다.',
      },
    },
    dashboard: {
      palettesEyebrow: '대시보드 구성',
      panelLayoutTitle: '대시보드 패널 레이아웃',
      openOperations: '상세 운영 열기',
      hideOperations: '상세 운영 닫기',
      editMode: '편집 모드',
      viewMode: '보기 모드',
      reset: '초기화',
      visiblePanelsUnit: '개 패널 표시 중',
      operationsBannerLabel: '상세 운영',
      operationsBannerDesc: '준비도 점검, 백업/복구, 데이터 플로우, 거버넌스 도구는 필요할 때 펼쳐서 확인합니다.',
      reviewDetails: '상세 보기',
      loadingTitle: '대시보드 불러오는 중',
      loadingDesc: '최신 레이아웃, 버킷, Access Key, 운영 준비도 상태를 불러오고 있습니다.',
      loadFailedTitle: '대시보드 로드 실패',
      retry: '다시 시도',
      selectPanelPlaceholder: '추가할 패널 선택',
      addPanel: '패널 추가',
      noPanelsAvailable: '추가 가능한 패널이 없습니다',
      layoutPresetPlaceholder: '레이아웃 프리셋',
      presetApply: '프리셋 적용',
      presetDelete: '프리셋 삭제',
      presetExport: '프리셋 내보내기',
      bundleExport: '번들 내보내기',
      presetNamePlaceholder: '프리셋 이름',
      presetDescPlaceholder: '설명',
      saveCurrentLayout: '현재 레이아웃 저장',
      updateSelectedPreset: '선택 프리셋 수정',
      importPreset: '프리셋 가져오기',
      bundleImport: '번들 가져오기',
      visible: '표시',
      hidden: '숨김',
      down: '아래',
      up: '위',
      size: '크기',
      section: '섹션',
      show: '표시',
      hide: '숨김',
      remove: '제거',
      emptyTitle: '표시할 대시보드 패널이 없습니다',
      emptyDesc: '편집 모드에서 패널을 다시 표시하거나 프리셋을 적용하세요.',
      sectionHidden: '섹션 숨김',
      sections: {
        overview: '핵심 현황',
        operations: '운영 지표',
        governance: '거버넌스',
      },
      widgets: {
        capacity: '스토리지 사용률',
        remaining: '남은 용량',
        buckets: '버킷 현황',
        objects: '오브젝트 현황',
        health: '서비스 상태',
        runtime: '런타임 엔진',
        readiness: '운영 준비도',
        backup: '백업 준비도',
        io: '데이터 입출력',
        requests: '요청/감사 현황',
        sharing: '공유 링크 현황',
        quota: '쿼터 정책 경보',
        'access-keys': 'Access Key 운영',
        identity: '사용자/조직 현황',
        lifecycle: 'Lifecycle 규칙',
        selected: '선택 워크스페이스',
        retention: '보존 정책',
        'execution-retention': '실행 로그 보존',
        'storage-expansion': '스토리지 확장',
      },
      visuals: {
        capacityTitle: '스토리지 용량 현황',
        capacityEyebrow: '용량 시각화',
        usedLabel: '사용 중',
        remainingLabel: '잔여 용량',
        quotaLabel: '총 할당량',
        dataFlowTitle: '데이터 입출력 추이',
        dataFlowEyebrow: '트래픽 분석',
        ingress: '수신(Ingress)',
        egress: '송신(Egress)',
        internal: '내부(Internal)',
        operationsCount: '총 작업 수',
        noTrendData: '최근 롤업 데이터 대기 중 (실시간 이벤트 발생 시 차트가 갱신됩니다)',
      },
      readinessAllPassed: '필수 점검 통과',
      lastCheck: '최근 점검',
    },
    quickStart: {
      eyebrow: '빠른 시작',
      startTitle: '저장소를 만들고 바로 연결하세요',
      settingsTitle: '빠른 시작 기본 설정',
      startDesc: '버킷 생성, Access Key 발급, 연결 예시 복사를 한 화면에서 끝냅니다.',
      settingsDesc: '다음 발급에 사용할 기본 용량, 권한, 클라이언트 예시를 지정합니다.',
      tabStart: '시작',
      tabSettings: '설정',
      stepStorage: '저장소',
      stepKey: 'Access Key',
      stepConnect: '연결',
      storageEyebrow: '01 · 저장소',
      storageTitle: '저장소 만들기',
      storageDesc: '파일을 보관할 버킷 이름과 할당 용량만 정하면 됩니다.',
      bucketName: '버킷 이름',
      defaultQuota: '기본 용량',
      createBucketBtn: '저장소 만들기',
      bucketHint: '버킷 이름을 입력하면 버튼이 활성화됩니다.',
      activeBucket: '사용 중인 버킷',
      keyEyebrow: '02 · 인증 키',
      keyTitle: 'Access Key 발급',
      keyDesc: '선택된 버킷에만 사용할 수 있는 애플리케이션 키를 만듭니다.',
      keyName: '키 이름',
      permission: '권한',
      permReadWrite: '읽기 및 쓰기',
      permReadOnly: '읽기 전용',
      issueKeyBtn: 'Access Key 발급',
      keyHintNoBucket: '먼저 1단계에서 저장소를 선택하거나 생성하세요.',
      keyHintNoName: '키 이름을 입력하면 발급할 수 있습니다.',
      secretWarning: 'Secret Key (지금 한 번만 표시됩니다)',
      connectEyebrow: '03 · 연결',
      connectTitle: '바로 사용하기',
      connectDesc: '아래 명령을 복사해 터미널에서 실행하거나, 포털 업로드 화면으로 이동하세요.',
      copyExample: '예시 복사',
      uploadFiles: '파일 올리기',
      defaultsEyebrow: '기본값',
      defaultsTitle: '다음 저장소와 키의 기본값',
      defaultsDesc: '설정은 이 브라우저에만 저장됩니다. 실제 버킷과 Access Key는 발급 버튼을 눌렀을 때 생성됩니다.',
      clientExample: '연결 예시',
      saveSettings: '설정 저장',
      savedNotice: '설정을 저장했습니다.',
    },
    developer: {
      eyebrow: '개발자 워크스페이스',
      title: '개발자 연동 워크스페이스',
      subtitle: 'S3 엔드포인트 확인부터 Access Key 발급, SDK 예제 복사까지 순서대로 진행하세요.',
      tabs: {
        start: { label: '연동 시작', hint: '엔드포인트 · 체크리스트' },
        credentials: { label: '인증 키', hint: 'Access Key 관리' },
        examples: { label: '코드 예제', hint: 'CLI · SDK 예시' },
        compatibility: { label: '호환성', hint: '클라이언트 지원 현황' },
      },
      onboardingEyebrow: '온보딩 체크리스트',
      onboardingTitle: '개발자 시작 체크리스트',
      readyBadge: '준비 완료',
      todoBadge: '대기',
      steps: {
        endpoint: 'Endpoint 확인',
        bucket: 'Bucket 선택',
        accessKey: 'Access Key 준비',
        sdkSnippet: 'SDK 예제 선택',
      },
      endpointEyebrow: 'S3 호환 API',
      endpointTitle: 'API 접속 정보',
      endpoint: '엔드포인트',
      region: '리전',
      signature: '서명 방식',
      auth: '인증 방식',
      selectedBucket: '선택 버킷',
      scope: '기본 권한',
      virtualHost: '가상 호스트',
      clientSetupEyebrow: '클라이언트 설정',
      clientSetupTitle: 'S3 클라이언트 예시',
      copySnippet: '코드 복사',
      compatibilityEyebrow: '호환성 매트릭스',
      compatibilityTitle: '지원 S3 클라이언트 및 마운트 도구',
      compatCols: {
        client: '클라이언트',
        status: '상태',
        auth: '인증',
        operations: '지원 작업',
        option: '필수 옵션',
      },
    },
    admin: {
      eyebrow: '관리자 워크스페이스',
      title: '운영 관리 워크스페이스',
      subtitle: '접근 제어, 정책, 스토리지 확장, 과금, 조직 관리 영역을 탭으로 전환해 검토합니다.',
      tabs: {
        overview: { label: '운영 요약', hint: '승인 큐 · 보안 상태' },
        access: { label: '접근 제어', hint: '키 · 버킷 권한' },
        policy: { label: '정책', hint: '수명주기 · 쿼터' },
        storage: { label: '스토리지', hint: '레이아웃 · 확장' },
        billing: { label: '과금', hint: '내부 청구(Chargeback)' },
        identity: { label: '조직 · 사용자', hint: '팀 · 계정 관리' },
      },
      approvalEyebrow: '승인 워크플로우',
      approvalTitle: '운영 승인 큐',
      actionsSuffix: '건 대기',
      noPendingApprovals: '승인 대기 항목 없음',
      securityEyebrow: '보안 및 감사',
      securityTitle: '감사/보안 정책',
      openAudit: '감사 로그 열기',
      keyReview: '키 점검 필요',
      shareControls: '공유 보안 통제',
      auditFailures: '감사 실패 건수',
    },
  },
  en: {
    common: {
      brandEyebrow: 'Private Object Storage',
      brandSummary: 'Enterprise private object storage console with S3-compatible APIs and portal governance',
      signedIn: 'Signed in',
      refresh: 'Refresh',
      signOut: 'Sign out',
      busy: 'Processing request...',
      copy: 'Copy',
      copied: 'Copied',
      localeToggle: 'KO',
      localeLabel: 'Switch language (Korean / English)',
      noBucketSelected: 'No bucket selected',
    },
    pages: {
      dashboard: {
        eyebrow: 'Operations Dashboard',
        title: 'Operations Dashboard',
        description: 'Monitor storage capacity, service health, data flow, and readiness in one configurable workspace.',
      },
      'quick-start': {
        eyebrow: 'Quick Start',
        title: 'Create storage, issue an Access Key, and connect your first client.',
        description: 'A focused path for creating a bucket, issuing credentials, and copying a connection example.',
      },
      storage: {
        eyebrow: 'Storage',
        title: 'Create buckets and manage capacity and ownership.',
        description: 'Provision organization or user buckets and run sync or lifecycle storage operations.',
      },
      objects: {
        eyebrow: 'Objects',
        title: 'Browse and upload objects in the selected bucket.',
        description: 'Filter by prefix, search, or tags and manage uploads, downloads, share links, and versions.',
      },
      developer: {
        eyebrow: 'Developer',
        title: 'Manage Access Keys and S3-compatible integration.',
        description: 'Issue bucket-scoped credentials and copy SDK or CLI setup examples.',
      },
      admin: {
        eyebrow: 'Admin',
        title: 'Manage access keys, policies, organizations, and users.',
        description: 'Centralize S3 credentials, bucket permissions, lifecycle, quotas, billing, and share controls.',
      },
      audit: {
        eyebrow: 'Audit',
        title: 'Track requests and administrative change history.',
        description: 'Filter audit trails by event type, actor, target, result, or request ID and export CSV.',
      },
      docs: {
        eyebrow: 'Dev-Docs',
        title: 'How to operate OSMU safely from day one',
        description: 'Role-based workflows, operational standards, API examples, and automation contracts.',
      },
    },
    dashboard: {
      palettesEyebrow: 'Dashboard Palettes',
      panelLayoutTitle: 'Dashboard Panel Layout',
      openOperations: 'Open operations',
      hideOperations: 'Hide operations',
      editMode: 'Edit mode',
      viewMode: 'View mode',
      reset: 'Reset',
      visiblePanelsUnit: 'visible panels',
      operationsBannerLabel: 'Operations',
      operationsBannerDesc: 'Detailed readiness, recovery, data flow, governance, and audit tools stay out of the overview until needed.',
      reviewDetails: 'Review details',
      loadingTitle: 'Dashboard loading',
      loadingDesc: 'Loading the latest layout, bucket, access key, and readiness state.',
      loadFailedTitle: 'Dashboard load failed',
      retry: 'Retry',
      selectPanelPlaceholder: 'Select panel to add',
      addPanel: 'Add Panel',
      noPanelsAvailable: 'No panels available to add',
      layoutPresetPlaceholder: 'Layout preset',
      presetApply: 'Apply Preset',
      presetDelete: 'Delete Preset',
      presetExport: 'Export Preset',
      bundleExport: 'Bundle Export',
      presetNamePlaceholder: 'Preset name',
      presetDescPlaceholder: 'Description',
      saveCurrentLayout: 'Save Current Layout',
      updateSelectedPreset: 'Update Selected Preset',
      importPreset: 'Import Preset',
      bundleImport: 'Bundle Import',
      visible: 'Visible',
      hidden: 'Hidden',
      down: 'Down',
      up: 'Up',
      size: 'Size',
      section: 'Section',
      show: 'Show',
      hide: 'Hide',
      remove: 'Remove',
      emptyTitle: 'No dashboard panels visible',
      emptyDesc: 'Show panels again in edit mode or apply a layout preset.',
      sectionHidden: 'Section hidden',
      sections: {
        overview: 'Overview',
        operations: 'Operations',
        governance: 'Governance',
      },
      widgets: {
        capacity: 'Storage Usage',
        remaining: 'Remaining Capacity',
        buckets: 'Buckets',
        objects: 'Objects',
        health: 'Service Health',
        runtime: 'Runtime Engine',
        readiness: 'Operations Readiness',
        backup: 'Backup Readiness',
        io: 'Data I/O',
        requests: 'Audit Requests',
        sharing: 'Share Links',
        quota: 'Quota Alerts',
        'access-keys': 'Access Keys',
        identity: 'Users & Orgs',
        lifecycle: 'Lifecycle Rules',
        selected: 'Selected Workspace',
        retention: 'Retention Policy',
        'execution-retention': 'Execution Log Retention',
        'storage-expansion': 'Storage Expansion',
      },
      visuals: {
        capacityTitle: 'Storage Capacity Breakdown',
        capacityEyebrow: 'Capacity Visual',
        usedLabel: 'Used',
        remainingLabel: 'Remaining',
        quotaLabel: 'Total Quota',
        dataFlowTitle: 'Data Flow Trend',
        dataFlowEyebrow: 'Traffic Visual',
        ingress: 'Ingress',
        egress: 'Egress',
        internal: 'Internal',
        operationsCount: 'Operations',
        noTrendData: 'Waiting for daily rollup points (updates automatically as traffic occurs)',
      },
      readinessAllPassed: 'All required checks passed',
      lastCheck: 'Last Check',
    },
    quickStart: {
      eyebrow: 'Quick Start',
      startTitle: 'Create storage and connect immediately',
      settingsTitle: 'Quick Start Settings',
      startDesc: 'Finish bucket creation, Access Key issuance, and client setup in one view.',
      settingsDesc: 'Configure default quota, permission, and client snippet preferences.',
      tabStart: 'Start',
      tabSettings: 'Settings',
      stepStorage: 'Storage',
      stepKey: 'Access Key',
      stepConnect: 'Connect',
      storageEyebrow: '01 · Storage',
      storageTitle: 'Create Bucket',
      storageDesc: 'Choose a bucket name and default capacity quota.',
      bucketName: 'Bucket name',
      defaultQuota: 'Default quota',
      createBucketBtn: 'Create Bucket',
      bucketHint: 'Enter a bucket name to enable creation.',
      activeBucket: 'Active bucket',
      keyEyebrow: '02 · Credentials',
      keyTitle: 'Issue Access Key',
      keyDesc: 'Create a scoped application key restricted to the selected bucket.',
      keyName: 'Key name',
      permission: 'Permission',
      permReadWrite: 'Read & Write',
      permReadOnly: 'Read Only',
      issueKeyBtn: 'Issue Access Key',
      keyHintNoBucket: 'Create or select a bucket in step 1 first.',
      keyHintNoName: 'Enter a key name to issue credentials.',
      secretWarning: 'Secret Key - shown only once now.',
      connectEyebrow: '03 · Connect',
      connectTitle: 'Start Using It',
      connectDesc: 'Copy the command below to run in your terminal, or open the web uploader.',
      copyExample: 'Copy Example',
      uploadFiles: 'Upload Files',
      defaultsEyebrow: 'Defaults',
      defaultsTitle: 'Default settings for new storage and keys',
      defaultsDesc: 'Saved in this browser only. Actual resources are created when you submit.',
      clientExample: 'Client example',
      saveSettings: 'Save Settings',
      savedNotice: 'Settings saved.',
    },
    developer: {
      eyebrow: 'Developer',
      title: 'Developer workspace',
      subtitle: 'Verify your S3 endpoint, issue scoped Access Keys, and copy ready-to-run client snippets.',
      tabs: {
        start: { label: 'Start', hint: 'Endpoint and checklist' },
        credentials: { label: 'Credentials', hint: 'Access keys' },
        examples: { label: 'Examples', hint: 'One client at a time' },
        compatibility: { label: 'Compatibility', hint: 'Client support' },
      },
      onboardingEyebrow: 'Onboarding',
      onboardingTitle: 'Developer onboarding checklist',
      readyBadge: 'Ready',
      todoBadge: 'Todo',
      steps: {
        endpoint: 'Verify Endpoint',
        bucket: 'Select Bucket',
        accessKey: 'Prepare Access Key',
        sdkSnippet: 'Select SDK Example',
      },
      endpointEyebrow: 'S3 Compatible',
      endpointTitle: 'API 접속 정보',
      endpoint: 'Endpoint',
      region: 'Region',
      signature: 'Signature',
      auth: 'Auth',
      selectedBucket: 'Selected Bucket',
      scope: 'Scope',
      virtualHost: 'Virtual Host',
      clientSetupEyebrow: 'Client Setup',
      clientSetupTitle: 'S3 클라이언트 예시',
      copySnippet: 'Copy Snippet',
      compatibilityEyebrow: 'Compatibility',
      compatibilityTitle: 'Real S3 client matrix',
      compatCols: {
        client: 'Client',
        status: 'Status',
        auth: 'Auth',
        operations: 'Operations',
        option: 'Required option',
      },
    },
    admin: {
      eyebrow: 'Administration',
      title: 'Admin workspace',
      subtitle: 'Open one operational area at a time to keep the review surface focused.',
      tabs: {
        overview: { label: 'Overview', hint: 'Approvals and health' },
        access: { label: 'Access', hint: 'Keys and buckets' },
        policy: { label: 'Policies', hint: 'Lifecycle and quota' },
        storage: { label: 'Storage', hint: 'Layouts and expansion' },
        billing: { label: 'Billing', hint: 'Chargeback' },
        identity: { label: 'Identity', hint: 'Teams and users' },
      },
      approvalEyebrow: 'Approval Workflow',
      approvalTitle: 'Operations Approval Queue',
      actionsSuffix: 'actions',
      noPendingApprovals: 'No pending approvals',
      securityEyebrow: 'Security & Audit',
      securityTitle: 'Audit & Security Policy',
      openAudit: 'Audit Logs',
      keyReview: 'Key review',
      shareControls: 'Share controls',
      auditFailures: 'Audit failures',
    },
  },
}

function readStoredLocale() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return 'ko'
  }
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY)
    return saved === 'en' ? 'en' : 'ko'
  } catch {
    return 'ko'
  }
}

const locale = ref(readStoredLocale())

export function setLocale(nextLocale) {
  const normalized = nextLocale === 'en' ? 'en' : 'ko'
  locale.value = normalized
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, normalized)
    } catch {
      // localStorage persistence is optional
    }
  }
  return normalized
}

export function toggleLocale() {
  return setLocale(locale.value === 'ko' ? 'en' : 'ko')
}

function resolveMessage(lang, key) {
  const parts = String(key || '').split('.')
  let current = messages[lang]
  for (const part of parts) {
    if (!current || typeof current !== 'object' || !(part in current)) {
      return undefined
    }
    current = current[part]
  }
  return typeof current === 'string' ? current : undefined
}

export function t(key, fallback = '') {
  const current = resolveMessage(locale.value, key)
  if (current !== undefined) {
    return current
  }
  const koFallback = resolveMessage('ko', key)
  if (koFallback !== undefined) {
    return koFallback
  }
  const enFallback = resolveMessage('en', key)
  if (enFallback !== undefined) {
    return enFallback
  }
  return fallback || key
}

export function useI18n() {
  return {
    locale: computed(() => locale.value),
    setLocale,
    toggleLocale,
    t,
  }
}

export { LOCALE_STORAGE_KEY, messages as i18nMessages }
