import { randomUUID } from 'node:crypto'
import { BYTES_PER_GIB } from '../lib/http.mjs'

export function defaultWidgetCatalog() {
  return [
    'capacity', 'remaining', 'buckets', 'objects', 'health', 'runtime', 'readiness', 'backup', 'io',
    'requests', 'sharing', 'quota', 'access-keys', 'identity', 'lifecycle', 'selected', 'retention',
    'execution-retention', 'storage-expansion',
  ].map((id) => ({
    id,
    title: id,
    description: `Mock ${id} widget`,
    category: id === 'requests' ? 'AUDIT' : 'OPERATIONS',
    adminOnly: ['requests', 'sharing', 'quota', 'identity', 'lifecycle', 'retention', 'execution-retention', 'storage-expansion'].includes(id),
    configOptions: [{ key: 'tone', label: 'Tone', type: 'select', values: ['default', 'focus', 'muted'], defaultValue: 'default' }],
  }))
}


export function defaultLayout() {
  return {
    schemaVersion: 'osmu.dashboard-layout.v1',
    source: 'DEFAULT',
    widgets: [
      { id: 'capacity', enabled: true, size: 'normal', section: 'overview' },
      { id: 'health', enabled: true, size: 'normal', section: 'overview' },
      { id: 'runtime', enabled: true, size: 'normal', section: 'overview' },
      { id: 'readiness', enabled: true, size: 'normal', section: 'overview' },
      { id: 'storage-expansion', enabled: true, size: 'normal', section: 'operations' },
      { id: 'selected', enabled: true, size: 'normal', section: 'overview' },
    ],
    sections: [
      { id: 'overview', collapsed: false },
      { id: 'operations', collapsed: false },
      { id: 'governance', collapsed: false },
    ],
  }
}


export function defaultBillingPricingPolicy() {
  return {
    currency: 'USD',
    storageGbMonthRate: 0,
    ingressGbRate: 0,
    egressGbRate: 0,
    internalGbRate: 0,
    operationThousandRate: 0,
    warningAmount: 0,
    criticalAmount: 0,
    eventScanLimit: 10000,
    updatedAt: null,
  }
}


export function defaultPresets() {
  return [
    { id: 'mock-ops', name: 'Mock Operations', description: 'Mock demo preset', custom: false, ...defaultLayout() },
  ]
}


export function storageProfiles() {
  return [
    {
      code: 'PERFORMANCE',
      name: 'Performance',
      alias: 'RAID0-like',
      strategy: 'Speed first, shard across performance pool',
      riskLevel: 'HIGH',
      minioStorageClassHint: 'PERFORMANCE',
      parityHint: 'Lowest allowed parity or dedicated low-parity pool',
      poolSelector: 'osmu.storage-profile=performance',
      description: 'Large sequential writes and temporary media processing.',
      useCase: 'Video ingest, render cache, temporary processing',
    },
    {
      code: 'STANDARD',
      name: 'Standard',
      alias: 'Erasure Coding',
      strategy: 'Balanced throughput and durability',
      riskLevel: 'MEDIUM',
      minioStorageClassHint: 'STANDARD',
      parityHint: 'Default erasure coding parity',
      poolSelector: 'osmu.storage-profile=standard',
      description: 'General object storage profile.',
      useCase: 'Team files, service assets, normal app data',
    },
    {
      code: 'DURABLE',
      name: 'Durable',
      alias: 'High Parity',
      strategy: 'Durability first, higher parity and stricter pool',
      riskLevel: 'LOW',
      minioStorageClassHint: 'DURABLE',
      parityHint: 'Higher parity or dedicated high-durability pool',
      poolSelector: 'osmu.storage-profile=durable',
      description: 'Important originals and backup objects.',
      useCase: 'Backups, source media, legal/archive data',
    },
  ]
}


export const BROWSER_READY_SUBSET_NOTE = 'Run the ready subset plan command first without -Execute, then use the web dispatch URL(s) after operator review. GITHUB_CLI_AVAILABLE: GitHub CLI was not found on PATH. Web dispatch URL(s) for ready templates: action 6: https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml. Review failed preflight checks and operator approvals before using browser dispatch.'

export const SECURITY_FINALIZER_DEPENDENCY_NOTE = 'Security finalizer dependency: this dispatch can supply ContainerSecurityRunId; also collect ImageSigningRunId before running security-evidence-finalizer-ci.yml.'

export const BROWSER_READY_SUBSET_CONVERGENCE_NOTE = `${BROWSER_READY_SUBSET_NOTE} ${SECURITY_FINALIZER_DEPENDENCY_NOTE}`

export const SECURITY_FINALIZER_RUN_ID_HINTS = [
  {
    workflow: 'image-publish-sign-ci.yml',
    group: 'image-signing-source',
    actionOrders: [],
    runIdParameter: 'ImageSigningRunId',
    recommendedRunId: '',
    artifactName: 'osmu-image-signing-v0.1.0-rc.1-a0730b64636a22c38639b5f5c647f2e13792fc68',
    requiredForReadiness: false,
    readyForArtifactDownload: false,
    runsUrl: 'https://github.com/chefbeom/object-storage-osmu/actions/workflows/image-publish-sign-ci.yml',
    runListJsonPath: '.\\.osmu-run\\workflow-run-lists\\image-publish-sign-ci.yml.json',
    queryCommand: 'gh run list --workflow image-publish-sign-ci.yml --branch main --limit 20 --json databaseId,workflowName,status,conclusion,createdAt,headSha,url,displayTitle',
    gitHubApiQueryUrl: 'https://api.github.com/repos/chefbeom/object-storage-osmu/actions/workflows/image-publish-sign-ci.yml/runs?branch=main&event=workflow_dispatch&per_page=20',
    sourceSelected: false,
    supplementalForSecurityFinalizer: true,
  },
  {
    workflow: 'container-security-ci.yml',
    group: 'container-security-source',
    actionOrders: [6],
    runIdParameter: 'ContainerSecurityRunId',
    recommendedRunId: '',
    artifactName: 'osmu-container-security-a0730b64636a22c38639b5f5c647f2e13792fc68',
    requiredForReadiness: false,
    readyForArtifactDownload: false,
    runsUrl: 'https://github.com/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml',
    runListJsonPath: '.\\.osmu-run\\workflow-run-lists\\container-security-ci.yml.json',
    queryCommand: 'gh run list --workflow container-security-ci.yml --branch main --limit 20 --json databaseId,workflowName,status,conclusion,createdAt,headSha,url,displayTitle',
    gitHubApiQueryUrl: 'https://api.github.com/repos/chefbeom/object-storage-osmu/actions/workflows/container-security-ci.yml/runs?branch=main&event=workflow_dispatch&per_page=20',
    sourceSelected: true,
    supplementalForSecurityFinalizer: false,
  },
]

export const OPERATOR_INPUT_NON_READY_ACTIONS = [
  {
    actionOrder: 7,
    actionName: 'Data-flow storage transition target evidence',
    category: 'data-flow',
    workflow: 'data-flow-storage-transition-ci.yml',
    inputFree: false,
    status: 'action-required',
    valueCount: 4,
    readyValueCount: 0,
    missingValueCount: 4,
    unsafeValueCount: 0,
    invalidValueCount: 0,
    nonReadyValueKeys: [
      'action_7_environment_name',
      'action_7_target_cluster',
      'action_7_operator_name',
      'action_7_storage_plan_evidence_ref',
    ],
  },
]


export function bucketRecord(name, quotaBytes = BYTES_PER_GIB) {
  return {
    name,
    quotaBytes,
    usedBytes: 0,
    objectCount: 0,
    ownerType: 'USER',
    ownerId: 1,
    lifecycleXml: '',
    lifecycleRuleCount: 0,
    tags: {},
    createdAt: new Date().toISOString(),
  }
}


export function objectRecord(key, content = '', tags = {}, sizeBytesOverride = null) {
  return {
    key,
    sizeBytes: sizeBytesOverride !== null ? Number(sizeBytesOverride) : Buffer.byteLength(content),
    contentType: 'text/plain',
    tags,
    checksums: {},
    status: 'SYNCED',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}


export function auditLog(eventType, targetType, targetId, result = 'SUCCESS', actorId = 'admin') {
  return {
    id: randomUUID(),
    eventType,
    actorId,
    targetType,
    targetId,
    result,
    requestId: randomUUID(),
    createdAt: new Date().toISOString(),
  }
}


export function dataFlowEvent(eventType, operation, direction, bucketName, objectKey, actorId, status, sizeBytes, message, source) {
  return {
    eventType,
    operation,
    direction,
    bucketName,
    objectKey,
    actorId,
    status,
    sizeBytes: Math.max(0, Number(sizeBytes || 0)),
    message,
    source,
    createdAt: new Date().toISOString(),
  }
}


export function recordDataFlow(eventType, operation, direction, bucketName, objectKey, actorId, status, sizeBytes, message, source) {
  state.dataFlowEvents.unshift(dataFlowEvent(eventType, operation, direction, bucketName, objectKey, actorId, status, sizeBytes, message, source))
  state.dataFlowEvents = state.dataFlowEvents.slice(0, 50)
}


export function createInitialState() {
  const initialState = {
    sessions: new Map(),
    buckets: [
      bucketRecord('osmu-demo-media', 10 * BYTES_PER_GIB),
      bucketRecord('osmu-demo-ai', 5 * BYTES_PER_GIB),
    ],
    objects: new Map(),
    accessKeys: [
      {
        id: 'mock-sdk-key',
        name: 'mock-sdk-key',
        accessKey: 'OSMUDEMOACCESS',
        status: 'ACTIVE',
        allowedBuckets: ['osmu-demo-media', 'osmu-demo-ai'],
        permissions: ['READ', 'WRITE'],
        bucketScopes: [
          { bucketName: 'osmu-demo-media', permissions: ['READ', 'WRITE'] },
          { bucketName: 'osmu-demo-ai', permissions: ['READ'] },
        ],
        createdAt: new Date().toISOString(),
        expiresAt: null,
        lastUsedAt: null,
      },
    ],
    auditLogs: [
      auditLog('LOGIN_SUCCESS', 'AUTH', 'admin', 'SUCCESS'),
      auditLog('DEMO_BOOTSTRAP', 'SYSTEM', 'mock-api', 'SUCCESS'),
    ],
    dataFlowEvents: [],
    dataFlowDailyRollups: [],
    dataFlowMonthlyRollups: [],
    dataFlowRetentionMetrics: {
      eventsDeleted: 0,
      dailyRollupsDeleted: 0,
      monthlyRollupsDeleted: 0,
      eventFailures: 0,
      dailyRollupFailures: 0,
      monthlyRollupFailures: 0,
    },
    teams: [
      {
        id: 1,
        organizationId: 1,
        name: 'Mock Data Team',
        description: 'Mock team-based bucket permission group',
        memberIds: [2],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
    users: [
      { id: 1, loginId: 'admin', email: 'admin@osmu.local', name: 'OSMU Admin', role: 'ADMIN', organizationId: 1, status: 'ACTIVE' },
      { id: 2, loginId: 'developer', email: 'developer@osmu.local', name: 'OSMU Developer', role: 'USER', organizationId: 1, status: 'ACTIVE' },
    ],
    userSequence: 3,
    teamSequence: 2,
    storageProfileAssignments: new Map(),
    storageProfileRequests: [],
    storageProfileRequestSequence: 1,
    storageLayoutPlans: [],
    storageLayoutPlanSequence: 1,
    storageExpansionRequests: [],
    storageExpansionExecutions: [],
    storageExpansionRequestSequence: 1,
    storageExpansionExecutionSequence: 1,
    billingPricingPolicy: defaultBillingPricingPolicy(),
    billingPricingPolicyProposals: [],
    billingPricingPolicyProposalSequence: 1,
    chargebackNotificationDeliveries: [],
    chargebackNotificationDeliverySequence: 1,
    chargebackInvoiceDrafts: [],
    chargebackInvoiceDraftSequence: 1,
    chargebackFinalInvoices: [],
    chargebackFinalInvoiceSequence: 1,
    chargebackPaymentProviderHandoffs: [],
    chargebackPaymentProviderHandoffSequence: 1,
  }

  initialState.objects.set('osmu-demo-media', [
    objectRecord('videos/raw/sample-video-manifest.txt', 'sampleId=video-001', { project: 'osmu', workload: 'streaming' }, 2400 * 1024 * 1024),
    objectRecord('videos/encoded/sample-rendition.txt', 'rendition=1080p', { project: 'osmu', stage: 'encoded' }, 1120 * 1024 * 1024),
  ])
  initialState.objects.set('osmu-demo-ai', [
    objectRecord('datasets/images/sample-dataset.json', '{"name":"sample-images"}', { project: 'osmu', workload: 'ai' }, 720 * 1024 * 1024),
  ])
  const seedDailyTraffic = [
    { daysAgo: 5, bucket: 'osmu-demo-media', key: 'videos/raw/day1.mp4', uploadMb: 420, downloadMb: 180 },
    { daysAgo: 4, bucket: 'osmu-demo-ai', key: 'datasets/batch-01.parquet', uploadMb: 580, downloadMb: 260 },
    { daysAgo: 3, bucket: 'osmu-demo-media', key: 'videos/encoded/day3.mp4', uploadMb: 340, downloadMb: 490 },
    { daysAgo: 2, bucket: 'osmu-demo-ai', key: 'datasets/batch-02.parquet', uploadMb: 710, downloadMb: 310 },
    { daysAgo: 1, bucket: 'osmu-demo-media', key: 'videos/raw/day5.mp4', uploadMb: 520, downloadMb: 410 },
  ]
  for (const item of seedDailyTraffic) {
    const timestamp = new Date(Date.now() - item.daysAgo * 24 * 60 * 60 * 1000).toISOString()
    initialState.dataFlowEvents.unshift({
      ...dataFlowEvent('UPLOAD', 'upload', 'INGRESS', item.bucket, item.key, 'media-pipeline', 'SUCCESS', item.uploadMb * 1024 * 1024, 'Seed ingress traffic', 'S3'),
      createdAt: timestamp,
    })
    initialState.dataFlowEvents.unshift({
      ...dataFlowEvent('DOWNLOAD', 'download', 'EGRESS', item.bucket, item.key, 'cdn-edge', 'SUCCESS', item.downloadMb * 1024 * 1024, 'Seed egress traffic', 'S3'),
      createdAt: timestamp,
    })
  }
  for (const [bucketName, objects] of initialState.objects.entries()) {
    for (const object of objects) {
      initialState.dataFlowEvents.unshift(dataFlowEvent(
        'UPLOAD',
        'upload',
        'INGRESS',
        bucketName,
        object.key,
        'mock-api',
        'SUCCESS',
        object.sizeBytes,
        'Seed object loaded',
        'MOCK'
      ))
    }
  }

  return initialState
}


export const state = createInitialState()

export function resetMockState(onReset) {
  const fresh = createInitialState()
  for (const key of Object.keys(state)) delete state[key]
  Object.assign(state, fresh)
  onReset?.()
  return {
    reset: true,
    bucketCount: state.buckets.length,
    objectCount: Array.from(state.objects.values()).reduce((sum, items) => sum + items.length, 0),
    accessKeyCount: state.accessKeys.length,
  }
}
