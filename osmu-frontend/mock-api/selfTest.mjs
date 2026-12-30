import assert from 'node:assert/strict'
import { BYTES_PER_GIB, DEFAULT_HOST } from './lib/http.mjs'
import { createInitialState } from './fixtures/initialState.mjs'

export function createSelfTestRunner(createMockApiServer) {
  return async function runSelfTest() {
  const server = createMockApiServer()
  await new Promise((resolve) => server.listen(0, DEFAULT_HOST, resolve))
  const port = server.address().port
  const base = `http://${DEFAULT_HOST}:${port}/api`
  try {
    const health = await (await fetch(`${base}/health`)).json()
    if (health.data.status !== 'UP') throw new Error('health self-test failed')
    const login = await (await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginId: 'admin', password: 'password' }),
    })).json()
    if (!login.data.accessToken || login.data.user.role !== 'ADMIN') throw new Error('admin login self-test failed')
    const developerLogin = await (await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginId: 'developer', password: 'password' }),
    })).json()
    if (!developerLogin.data.accessToken || developerLogin.data.user.role !== 'USER') throw new Error('developer login self-test failed')
    const developerProfile = await (await fetch(`${base}/users/me`, {
      headers: { Authorization: `Bearer ${developerLogin.data.accessToken}` },
    })).json()
    if (developerProfile.data.loginId !== 'developer') throw new Error('developer profile self-test failed')
    const readiness = await (await fetch(`${base}/admin/dashboard/readiness`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (readiness.data.operationsReadinessSummary?.pendingCount !== 20 || readiness.data.operationsReadinessSummary?.totalCount !== 102) {
      throw new Error('readiness source summary self-test failed')
    }
    if (readiness.data.operationsReadinessSummary?.pendingRemediationCount !== 20 || !readiness.data.operationsReadinessSummary?.pendingRemediations?.[0]?.workflowCommand?.includes('container-security-ci.yml')) {
      throw new Error('readiness source remediation summary self-test failed')
    }
    if (readiness.data.operationsEvidenceInvocation?.selectedActionOrders?.[0] !== 6) {
      throw new Error('readiness invocation selected-action self-test failed')
    }
    if (readiness.data.operationsEvidencePlan?.actions?.[0]?.currentDetail !== 'report not found') {
      throw new Error('readiness evidence plan current-detail self-test failed')
    }
    if (!readiness.data.operationsEvidencePlan?.actions?.[0]?.recommendedCommand?.includes('container-security-ci.yml')) {
      throw new Error('readiness evidence plan recommended-command self-test failed')
    }
    if (readiness.data.operationsEvidencePlan?.sourcePendingRemediationCoverageReady !== true || readiness.data.operationsEvidencePlan?.sourcePendingRemediationActionCount !== 20) {
      throw new Error('readiness evidence plan remediation coverage self-test failed')
    }
    if (readiness.data.operationsDispatchPreflight?.readyActionOrders?.[0] !== 6) {
      throw new Error('readiness dispatch preflight selected-action self-test failed')
    }
    if (readiness.data.operationsDispatchPreflight?.githubRef !== 'main' || !readiness.data.operationsDispatchPreflight?.readySubsetApiExecuteCommand?.includes('-UseGitHubApi')) {
      throw new Error('readiness dispatch preflight GitHub API dispatch self-test failed')
    }
    if (readiness.data.operationsDispatchPreflight?.gitRefSafety?.status !== 'action-required' || readiness.data.operationsDispatchPreflight?.gitRefSafety?.workingTreeDirty !== true || readiness.data.operationsDispatchPreflight?.gitRefSafety?.suggestedPushCommand) {
      throw new Error('readiness dispatch preflight Git ref safety self-test failed')
    }
    if (!readiness.data.operationsWorkflowRunIdPlan?.runListJsonDirectoryCommand?.includes('-RunListJsonDirectory') || !readiness.data.operationsWorkflowRunIdPlan?.workflows?.[0]?.runListJsonPath?.endsWith('container-security-ci.yml.json')) {
      throw new Error('readiness workflow run-id saved JSON handoff self-test failed')
    }
    if (!readiness.data.operationsWorkflowRunIdPlan?.browserWorkflowRunsUrls?.[0]?.includes('container-security-ci.yml') || !readiness.data.operationsWorkflowRunIdPlan?.browserWorkflowRunsUrls?.some((url) => url.includes('image-publish-sign-ci.yml')) || readiness.data.operationsWorkflowRunIdPlan?.workflowRunIdInputs?.[0]?.runIdParameter !== 'ContainerSecurityRunId' || !readiness.data.operationsWorkflowRunIdPlan?.workflowRunIdInputs?.[0]?.queryCommand?.includes('gh run list') || !readiness.data.operationsWorkflowRunIdPlan?.recommendedCommands?.[0]?.command?.includes('-RunListJsonDirectory') || !readiness.data.operationsWorkflowRunIdPlan?.githubApiRunListCommand?.includes('-UseGitHubApi') || !readiness.data.operationsWorkflowRunIdPlan?.recommendedCommands?.[1]?.command?.includes('-UseGitHubApi')) {
      throw new Error('readiness workflow run-id top-level handoff self-test failed')
    }
    const workflowRunIdHints = readiness.data.operationsWorkflowRunIdPlan?.securityEvidenceFinalizerRunIdInputHints || []
    const imageSigningRunIdHint = workflowRunIdHints.find((hint) => hint.runIdParameter === 'ImageSigningRunId')
    const containerSecurityRunIdHint = workflowRunIdHints.find((hint) => hint.runIdParameter === 'ContainerSecurityRunId')
    if (readiness.data.operationsWorkflowRunIdPlan?.securityEvidenceFinalizerReady !== false || !readiness.data.operationsWorkflowRunIdPlan?.securityEvidenceFinalizerRunIdInputs?.includes('ImageSigningRunId') || !readiness.data.operationsWorkflowRunIdPlan?.securityEvidenceFinalizerRunIdInputs?.includes('ContainerSecurityRunId') || workflowRunIdHints.length !== 2 || imageSigningRunIdHint?.workflow !== 'image-publish-sign-ci.yml' || imageSigningRunIdHint?.sourceSelected !== false || imageSigningRunIdHint?.supplementalForSecurityFinalizer !== true || containerSecurityRunIdHint?.sourceSelected !== true || containerSecurityRunIdHint?.supplementalForSecurityFinalizer !== false || !readiness.data.operationsWorkflowRunIdPlan?.securityEvidenceFinalizerMissingRunIdInputs?.includes('ImageSigningRunId') || !readiness.data.operationsWorkflowRunIdPlan?.securityEvidenceFinalizerMissingRunIdInputs?.includes('ContainerSecurityRunId') || !readiness.data.operationsWorkflowRunIdPlan?.securityEvidenceFinalizerDependencyNote?.includes('ImageSigningRunId') || !readiness.data.operationsWorkflowRunIdPlan?.recommendedCommands?.[3]?.command?.includes('-ImageSigningRunId <ImageSigningRunId>') || !readiness.data.operationsWorkflowRunIdPlan?.recommendedCommands?.[3]?.note?.includes('ImageSigningRunId') || !readiness.data.operationsWorkflowRunIdPlan?.recommendedCommands?.[5]?.note?.includes('Missing run id inputs')) {
      throw new Error('readiness workflow run-id security finalizer self-test failed')
    }
    if (readiness.data.operationsEvidenceHandoff?.currentBottleneck?.code !== 'dispatch-ready-subset-browser') {
      throw new Error('readiness handoff bottleneck self-test failed')
    }
    if (readiness.data.operationsEvidenceHandoff?.requiredGitHubSecretCount !== 2 || !readiness.data.operationsEvidenceHandoff?.requiredGitHubSecrets?.includes('KUBECONFIG_B64') || readiness.data.operationsEvidenceHandoff?.requiredGitHubSecretSummaries?.[0]?.inputFreeBlockedActionOrders?.[0] !== 1) {
      throw new Error('readiness handoff required secret self-test failed')
    }
    if (readiness.data.operationsEvidenceHandoff?.browserDispatchChecklistCount !== 1 || readiness.data.operationsEvidenceHandoff?.browserDispatchChecklist?.[0]?.runIdParameter !== 'ContainerSecurityRunId' || !readiness.data.operationsEvidenceHandoff?.browserDispatchChecklist?.[0]?.dispatchUrl?.includes('container-security-ci.yml') || !readiness.data.operationsEvidenceHandoff?.browserDispatchChecklist?.[0]?.securityFinalizerDependencyNote?.includes('ImageSigningRunId') || !readiness.data.operationsEvidenceHandoff?.browserDispatchChecklist?.[0]?.securityFinalizerMissingRunIdInputs?.includes('ContainerSecurityRunId')) {
      throw new Error('readiness handoff browser dispatch checklist self-test failed')
    }
    const handoffRunIdHints = readiness.data.operationsEvidenceHandoff?.securityEvidenceFinalizerRunIdInputHints || []
    const handoffImageSigningRunIdHint = handoffRunIdHints.find((hint) => hint.runIdParameter === 'ImageSigningRunId')
    const handoffContainerSecurityRunIdHint = handoffRunIdHints.find((hint) => hint.runIdParameter === 'ContainerSecurityRunId')
    if (readiness.data.operationsEvidenceHandoff?.securityEvidenceFinalizerRunIdInputHintCount !== 2 || handoffRunIdHints.length !== 2 || handoffImageSigningRunIdHint?.workflow !== 'image-publish-sign-ci.yml' || handoffImageSigningRunIdHint?.supplementalForSecurityFinalizer !== true || handoffContainerSecurityRunIdHint?.sourceSelected !== true) {
      throw new Error('readiness handoff security finalizer run-id hint self-test failed')
    }
    if (readiness.data.operationsEvidenceHandoff?.postDispatchCommands?.length !== 5 || !readiness.data.operationsEvidenceHandoff.postDispatchCommands[0].command.includes('-RunListJsonDirectory') || !readiness.data.operationsEvidenceHandoff.postDispatchCommands[1].command.includes('-UseGitHubApi') || !readiness.data.operationsEvidenceHandoff.postDispatchCommands[3].command.includes('-ContainerSecurityRunId <ContainerSecurityRunId>') || !readiness.data.operationsEvidenceHandoff.postDispatchCommands[4].command.includes('write-operations-artifact-collection-plan.ps1')) {
      throw new Error('readiness handoff post-dispatch command self-test failed')
    }
    if (readiness.data.operationsEvidenceHandoff?.operatorInputValuesProfileDefaultsSkipped !== true || !readiness.data.operationsEvidenceHandoff?.operatorInputValuesProfileDefaultsSkipReason?.includes('self-test marker') || readiness.data.operationsEvidenceHandoff?.operatorInputValuesProfileBlankValueCount !== 4) {
      throw new Error('readiness handoff operator input values profile self-test failed')
    }
    if (readiness.data.operationsEvidenceHandoff?.operatorInputValuesCheckMissingValueCount !== 4 || readiness.data.operationsEvidenceHandoff?.operatorInputValuesCheckNonReadyActionOrders?.[0] !== 7 || readiness.data.operationsEvidenceHandoff?.operatorInputValuesCheckNonReadyActionSummaries?.[0]?.nonReadyValueKeys?.length !== 4) {
      throw new Error('readiness handoff operator input values self-test failed')
    }
    const securityFinalizerInputs = readiness.data.operationsArtifactCollectionPlan?.securityEvidenceFinalizerInputs || []
    const imageSigningInput = securityFinalizerInputs.find((input) => input.name === 'ImageSigningRunId')
    const containerSecurityInput = securityFinalizerInputs.find((input) => input.name === 'ContainerSecurityRunId')
    if (readiness.data.operationsArtifactCollectionPlan?.result !== 'security-source-action-required' || !readiness.data.operationsArtifactCollectionPlan?.securityEvidenceFinalizerMissingRunIdInputs?.includes('ImageSigningRunId') || !readiness.data.operationsArtifactCollectionPlan?.securityEvidenceFinalizerMissingRunIdInputs?.includes('ContainerSecurityRunId') || securityFinalizerInputs.length !== 2 || imageSigningInput?.runIdParameter !== 'image_signing_run_id' || imageSigningInput?.sourceArtifactSelected !== false || containerSecurityInput?.runIdParameter !== 'container_security_run_id' || containerSecurityInput?.sourceArtifactSelected !== true || containerSecurityInput?.ready !== false) {
      throw new Error('readiness artifact collection security finalizer input self-test failed')
    }
    if (!readiness.data.operationsReadinessConvergence?.recommendedCommands?.[1]?.command?.includes('-UseGitHubApi')) {
      throw new Error('readiness convergence workflow run-id GitHub API command self-test failed')
    }
    if (readiness.data.operationsReadinessConvergence?.currentBottleneck?.code !== 'dispatch-ready-subset-browser' || !readiness.data.operationsReadinessConvergence?.currentBottleneck?.note?.includes('ImageSigningRunId') || !readiness.data.operationsReadinessConvergence?.handoffBrowserDispatchDependencyNotes?.[0]?.includes('security-evidence-finalizer-ci.yml')) {
      throw new Error('readiness convergence self-test failed')
    }
    if (readiness.data.operationsReadinessConvergence?.handoffRequiredGitHubSecretCount !== 2 || !readiness.data.operationsReadinessConvergence?.handoffRequiredGitHubSecrets?.includes('KUBECONFIG_B64') || readiness.data.operationsReadinessConvergence?.handoffRequiredGitHubSecretSummaries?.[0]?.inputFreeBlockedActionOrders?.[0] !== 1) {
      throw new Error('readiness convergence required secret self-test failed')
    }
    const convergenceRunIdHints = readiness.data.operationsReadinessConvergence?.handoffSecurityEvidenceFinalizerRunIdInputHints || []
    const convergenceImageSigningRunIdHint = convergenceRunIdHints.find((hint) => hint.runIdParameter === 'ImageSigningRunId')
    const convergenceContainerSecurityRunIdHint = convergenceRunIdHints.find((hint) => hint.runIdParameter === 'ContainerSecurityRunId')
    if (readiness.data.operationsReadinessConvergence?.handoffSecurityEvidenceFinalizerRunIdInputHintCount !== 2 || convergenceRunIdHints.length !== 2 || convergenceImageSigningRunIdHint?.supplementalForSecurityFinalizer !== true || convergenceContainerSecurityRunIdHint?.sourceSelected !== true) {
      throw new Error('readiness convergence security finalizer run-id hint self-test failed')
    }
    if (!readiness.data.operationsReadinessConvergence?.currentBottleneck?.dispatchUrls?.[0]?.includes('container-security-ci.yml')) {
      throw new Error('readiness convergence bottleneck dispatch URL self-test failed')
    }
    if (readiness.data.operationsReadinessConvergence?.handoffPostDispatchCommands?.length !== 5 || !readiness.data.operationsReadinessConvergence.handoffPostDispatchCommands[0].command.includes('-RunListJsonDirectory') || !readiness.data.operationsReadinessConvergence.handoffPostDispatchCommands[1].command.includes('-UseGitHubApi') || !readiness.data.operationsReadinessConvergence.handoffPostDispatchCommands[3].command.includes('-ContainerSecurityRunId <ContainerSecurityRunId>') || !readiness.data.operationsReadinessConvergence.handoffPostDispatchCommands[4].command.includes('write-operations-artifact-collection-plan.ps1')) {
      throw new Error('readiness convergence post-dispatch command self-test failed')
    }
    if (readiness.data.operationsReadinessConvergence?.handoffOperatorInputValuesProfileDefaultsSkipped !== true || !readiness.data.operationsReadinessConvergence?.handoffOperatorInputValuesProfileDefaultsSkipReason?.includes('self-test marker') || readiness.data.operationsReadinessConvergence?.handoffOperatorInputValuesProfileBlankValueCount !== 4) {
      throw new Error('readiness convergence operator input values profile self-test failed')
    }
    if (readiness.data.operationsReadinessConvergence?.handoffOperatorInputValuesCheckMissingValueCount !== 4 || readiness.data.operationsReadinessConvergence?.handoffOperatorInputValuesCheckNonReadyActionOrders?.[0] !== 7 || readiness.data.operationsReadinessConvergence?.handoffOperatorInputValuesCheckNonReadyActionSummaries?.[0]?.workflow !== 'data-flow-storage-transition-ci.yml') {
      throw new Error('readiness convergence operator input values self-test failed')
    }
    if (!readiness.data.items.some((item) => item.code === 'OPERATIONS_READINESS_CONVERGENCE')) {
      throw new Error('readiness convergence item self-test failed')
    }
    if (!readiness.data.items.some((item) => item.code === 'OPERATIONS_EVIDENCE_HANDOFF')) {
      throw new Error('readiness handoff item self-test failed')
    }
    if (readiness.data.warningCount !== readiness.data.warnings.length) {
      throw new Error('readiness warning count self-test failed')
    }
    if (readiness.data.dataFlowStoragePlan?.result !== 'plan-ready-execute-required') {
      throw new Error('readiness data-flow storage plan self-test failed')
    }
    if (!readiness.data.items.some((item) => item.code === 'DATA_FLOW_STORAGE_PLAN')) {
      throw new Error('readiness data-flow storage plan item self-test failed')
    }
    const storageBackendStatus = await (await fetch(`${base}/admin/storage/backend-status`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (storageBackendStatus.data?.capacitySource !== 'bucket_metadata_usage' || storageBackendStatus.data?.directStorageMetricsStatus !== 'DISABLED') {
      throw new Error('storage backend status self-test failed')
    }
    const createdStorageExpansion = await (await fetch(`${base}/admin/storage-expansion/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.data.accessToken}` },
      body: JSON.stringify({ requestedCapacityBytes: 2 * BYTES_PER_GIB, serverCount: 4, volumesPerServer: 1, reason: 'self-test expansion' }),
    })).json()
    if (createdStorageExpansion.data?.status !== 'PLANNED' || !createdStorageExpansion.data?.poolName) {
      throw new Error('storage expansion create self-test failed')
    }
    const listedStorageExpansion = await (await fetch(`${base}/admin/storage-expansion/requests`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!listedStorageExpansion.items?.some((item) => item.id === createdStorageExpansion.data.id && item.reason === 'self-test expansion')) {
      throw new Error('storage expansion list self-test failed')
    }
    const approvedStorageExpansion = await (await fetch(`${base}/admin/storage-expansion/requests/${createdStorageExpansion.data.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.data.accessToken}` },
      body: JSON.stringify({ status: 'APPROVED' }),
    })).json()
    if (approvedStorageExpansion.data?.status !== 'APPROVED') {
      throw new Error('storage expansion approval self-test failed')
    }
    const storageExpansionPlan = await (await fetch(`${base}/admin/storage-expansion/requests/${createdStorageExpansion.data.id}/execution-plan`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!storageExpansionPlan.data?.suggestedCommands?.[0]?.includes('kubectl') || !storageExpansionPlan.data?.evidenceTemplate?.includes(createdStorageExpansion.data.poolName)) {
      throw new Error('storage expansion execution plan self-test failed')
    }
    const appliedStorageExpansion = await (await fetch(`${base}/admin/storage-expansion/requests/${createdStorageExpansion.data.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.data.accessToken}` },
      body: JSON.stringify({ status: 'APPLIED', appliedEvidence: 'self-test apply evidence' }),
    })).json()
    if (appliedStorageExpansion.data?.status !== 'APPLIED' || appliedStorageExpansion.data?.appliedEvidence !== 'self-test apply evidence') {
      throw new Error('storage expansion apply self-test failed')
    }
    const storageExpansionSummaryResult = await (await fetch(`${base}/admin/storage-expansion/summary`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (storageExpansionSummaryResult.data?.requestCount !== 1 || storageExpansionSummaryResult.data?.appliedRequestCount !== 1 || storageExpansionSummaryResult.data?.openRequestCount !== 0) {
      throw new Error('storage expansion summary self-test failed')
    }    const dataFlowMonthlyRollup = await (await fetch(`${base}/admin/monitoring/data-flow/monthly-rollup?months=12&limit=200`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!dataFlowMonthlyRollup.data || dataFlowMonthlyRollup.data.granularity !== 'UTC_MONTH' || !Array.isArray(dataFlowMonthlyRollup.data.points)) {
      throw new Error('data flow monthly rollup self-test failed')
    }
    const dataFlowMonthlyRollupCsv = await (await fetch(`${base}/admin/monitoring/data-flow/monthly-rollup/export.csv?months=12&limit=200`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).text()
    if (!dataFlowMonthlyRollupCsv.includes('"month","bucketName","source","operation"')) {
      throw new Error('data flow monthly rollup CSV self-test failed')
    }
    const dataFlowDailyMaterialize = await (await fetch(`${base}/admin/monitoring/data-flow/daily-rollup/materialize?days=30&limit=200`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (dataFlowDailyMaterialize.data?.mode !== 'DATA_FLOW_DAILY_ROLLUP_MATERIALIZATION') {
      throw new Error('data flow daily materialization self-test failed')
    }
    const dataFlowMonthlyMaterialize = await (await fetch(`${base}/admin/monitoring/data-flow/monthly-rollup/materialize?months=12&limit=200`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (dataFlowMonthlyMaterialize.data?.mode !== 'DATA_FLOW_MONTHLY_ROLLUP_MATERIALIZATION') {
      throw new Error('data flow monthly materialization self-test failed')
    }
    const dataFlowStoredMonthlyRollup = await (await fetch(`${base}/admin/monitoring/data-flow/monthly-rollup/materialized?months=12&limit=200`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (dataFlowStoredMonthlyRollup.data?.mode !== 'DATA_FLOW_MONTHLY_ROLLUP_STORED' || !Array.isArray(dataFlowStoredMonthlyRollup.data.points)) {
      throw new Error('stored data flow monthly rollup self-test failed')
    }
    const dataFlowStoredMonthlyRollupCsv = await (await fetch(`${base}/admin/monitoring/data-flow/monthly-rollup/materialized/export.csv?months=12&limit=200`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).text()
    if (!dataFlowStoredMonthlyRollupCsv.includes('"month","bucketName","source","operation"')) {
      throw new Error('stored data flow monthly rollup CSV self-test failed')
    }
    const dataFlowRetentionStatus = await (await fetch(`${base}/admin/monitoring/data-flow/retention/status`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (dataFlowRetentionStatus.data?.monthlyRollupRetention?.retentionDays !== 1825) {
      throw new Error('data flow retention status self-test failed')
    }
    const dataFlowStorageStatus = await (await fetch(`${base}/admin/monitoring/data-flow/storage-status`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (dataFlowStorageStatus.data?.mode !== 'DATA_FLOW_STORAGE_STATUS' || dataFlowStorageStatus.data?.partitionedOrTimeSeriesStoreEnabled !== false) {
      throw new Error('data flow storage status self-test failed')
    }
    const dataFlowRetentionRun = await (await fetch(`${base}/admin/monitoring/data-flow/retention/run?includeEvents=true&includeDailyRollups=true&includeMonthlyRollups=true`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (typeof dataFlowRetentionRun.data?.deletedMonthlyRollupCount !== 'number') {
      throw new Error('data flow retention run self-test failed')
    }
    const savedPricingPolicy = await (await fetch(`${base}/admin/billing/pricing-policy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.data.accessToken}` },
      body: JSON.stringify({ currency: 'krw', storageGbMonthRate: 1, warningAmount: 0.000005, criticalAmount: 0.00001, eventScanLimit: 2500 }),
    })).json()
    if (savedPricingPolicy.data.currency !== 'KRW' || savedPricingPolicy.data.eventScanLimit !== 2500 || savedPricingPolicy.data.criticalAmount !== 0.00001) {
      throw new Error('billing pricing policy self-test failed')
    }
    const createdPricingPolicyProposal = await (await fetch(`${base}/admin/billing/pricing-policy-proposals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.data.accessToken}` },
      body: JSON.stringify({ currency: 'krw', storageGbMonthRate: 2, ingressGbRate: 0.02, operationThousandRate: 0.004, warningAmount: 0.000005, criticalAmount: 0.00001, eventScanLimit: 2500, reason: 'self-test' }),
    })).json()
    if (!createdPricingPolicyProposal.data || createdPricingPolicyProposal.data.status !== 'PENDING_APPROVAL' || createdPricingPolicyProposal.data.approvedPriceList !== false) {
      throw new Error('billing pricing policy proposal create self-test failed')
    }
    const listedPricingPolicyProposals = await (await fetch(`${base}/admin/billing/pricing-policy-proposals?status=PENDING_APPROVAL&limit=5`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!listedPricingPolicyProposals.data || listedPricingPolicyProposals.data.proposalCount < 1 || listedPricingPolicyProposals.data.proposals?.[0]?.status !== 'PENDING_APPROVAL') {
      throw new Error('billing pricing policy proposal list self-test failed')
    }
    const approvedPricingPolicyProposal = await (await fetch(`${base}/admin/billing/pricing-policy-proposals/${listedPricingPolicyProposals.data.proposals[0].id}/approve?approvalNote=self-test`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!approvedPricingPolicyProposal.data || approvedPricingPolicyProposal.data.status !== 'APPROVED_APPLIED' || approvedPricingPolicyProposal.data.approvedPriceList !== false || approvedPricingPolicyProposal.data.appliedPolicy?.storageGbMonthRate !== 2) {
      throw new Error('billing pricing policy proposal approval self-test failed')
    }
    const priceListPricingPolicyProposal = await (await fetch(`${base}/admin/billing/pricing-policy-proposals/${listedPricingPolicyProposals.data.proposals[0].id}/commercial-approval?approvalReference=LEGAL-2026-0001&approvalNote=self-test&effectiveFrom=2026-06-20T00:00:00Z`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!priceListPricingPolicyProposal.data || priceListPricingPolicyProposal.data.status !== 'PRICE_LIST_APPROVED' || priceListPricingPolicyProposal.data.approvedPriceList !== true || priceListPricingPolicyProposal.data.proposal?.commercialApprovalReference !== 'LEGAL-2026-0001') {
      throw new Error('billing pricing policy proposal price-list approval self-test failed')
    }
    const listedPriceListPricingPolicyProposals = await (await fetch(`${base}/admin/billing/pricing-policy-proposals?status=PRICE_LIST_APPROVED&limit=5`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!listedPriceListPricingPolicyProposals.data || listedPriceListPricingPolicyProposals.data.proposalCount < 1 || listedPriceListPricingPolicyProposals.data.proposals?.[0]?.approvedPriceList !== true) {
      throw new Error('billing pricing policy proposal price-list list self-test failed')
    }
    const chargeback = await (await fetch(`${base}/admin/billing/chargeback-preview?storageGbMonthRate=0.02&egressGbRate=0.01&operationThousandRate=0.004`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!chargeback.data || chargeback.data.currency !== 'KRW' || chargeback.data.eventScanLimit !== 2500 || chargeback.data.organizationCount < 1 || !chargeback.data.organizations?.length) {
      throw new Error('chargeback preview self-test failed')
    }
    const chargebackDailyRollup = await (await fetch(`${base}/admin/billing/chargeback-daily-rollup?storageGbMonthRate=0.02&egressGbRate=0.01&operationThousandRate=0.004&days=30&limit=200`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!chargebackDailyRollup.data || chargebackDailyRollup.data.mode !== 'CHARGEBACK_DAILY_ROLLUP' || chargebackDailyRollup.data.rollupSource !== 'DATA_FLOW_DAILY_ROLLUP' || chargebackDailyRollup.data.pointCount < 1 || !chargebackDailyRollup.data.points?.length) {
      throw new Error('chargeback daily rollup self-test failed')
    }
    const chargebackDailyRollupCsv = await (await fetch(`${base}/admin/billing/chargeback-daily-rollup/export.csv?storageGbMonthRate=0.02&egressGbRate=0.01&operationThousandRate=0.004&days=30&limit=200`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).text()
    if (!chargebackDailyRollupCsv.includes('DAILY_ORGANIZATION') || !chargebackDailyRollupCsv.includes('Mock Organization')) {
      throw new Error('chargeback daily rollup CSV self-test failed')
    }
    const chargebackAlerts = await (await fetch(`${base}/admin/billing/chargeback-alerts?operationThousandRate=0.004`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!chargebackAlerts.data || chargebackAlerts.data.currency !== 'KRW' || chargebackAlerts.data.criticalCount < 1 || chargebackAlerts.data.organizations?.[0]?.severity !== 'CRITICAL') {
      throw new Error('chargeback threshold alerts self-test failed')
    }
    const chargebackAlertNotifications = await (await fetch(`${base}/admin/billing/chargeback-alert-notifications/preview?notificationChannel=slack&notificationTarget=ops-webhook&operationThousandRate=0.004`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!chargebackAlertNotifications.data || chargebackAlertNotifications.data.mode !== 'PREVIEW' || chargebackAlertNotifications.data.channel !== 'SLACK' || chargebackAlertNotifications.data.externalDeliveryEnabled !== false || chargebackAlertNotifications.data.notifications?.[0]?.payload?.eventType !== 'chargeback.threshold') {
      throw new Error('chargeback alert notification preview self-test failed')
    }
    const queuedChargebackNotifications = await (await fetch(`${base}/admin/billing/chargeback-alert-notifications/outbox?notificationChannel=slack&notificationTarget=ops-webhook&operationThousandRate=0.004&reason=self-test`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!queuedChargebackNotifications.data || queuedChargebackNotifications.data.mode !== 'OUTBOX' || queuedChargebackNotifications.data.status !== 'PENDING_DELIVERY_ADAPTER' || queuedChargebackNotifications.data.queuedCount < 1) {
      throw new Error('chargeback alert notification outbox queue self-test failed')
    }
    const chargebackNotificationOutbox = await (await fetch(`${base}/admin/billing/chargeback-alert-notifications/outbox?limit=5`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!chargebackNotificationOutbox.data || chargebackNotificationOutbox.data.deliveryCount < 1 || chargebackNotificationOutbox.data.deliveries?.[0]?.payloadJson?.includes('chargeback.threshold') !== true) {
      throw new Error('chargeback alert notification outbox list self-test failed')
    }
    const notificationAdapterResult = await (await fetch(`${base}/admin/billing/chargeback-alert-notifications/outbox/${chargebackNotificationOutbox.data.deliveries[0].id}/adapter-result?result=RETRY&retryDelayMinutes=30&lastError=adapter-not-ready`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!notificationAdapterResult.data || notificationAdapterResult.data.status !== 'DELIVERY_ADAPTER_RETRY_SCHEDULED' || notificationAdapterResult.data.delivery?.attemptCount !== 1 || !notificationAdapterResult.data.delivery?.nextAttemptAt) {
      throw new Error('chargeback alert notification adapter result self-test failed')
    }
    const notificationAdapterSend = await (await fetch(`${base}/admin/billing/chargeback-alert-notifications/outbox/${chargebackNotificationOutbox.data.deliveries[0].id}/adapter-send?retryDelayMinutes=30`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!notificationAdapterSend.data || notificationAdapterSend.data.status !== 'DELIVERY_ADAPTER_SUCCEEDED' || notificationAdapterSend.data.delivery?.attemptCount !== 2 || notificationAdapterSend.data.externalDeliveryEnabled !== true) {
      throw new Error('chargeback alert notification adapter send self-test failed')
    }
    const chargebackCsv = await (await fetch(`${base}/admin/billing/chargeback-preview/export.csv?operationThousandRate=0.004`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).text()
    if (!chargebackCsv.includes('"TOTAL","KRW"') || !chargebackCsv.includes('"ORGANIZATION","KRW"')) {
      throw new Error('chargeback CSV export self-test failed')
    }
    const chargebackInvoiceDraftExport = await (await fetch(`${base}/admin/billing/chargeback-invoice-draft/export.csv?operationThousandRate=0.004`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).text()
    if (!chargebackInvoiceDraftExport.includes('"DRAFT_INVOICE"') || !chargebackInvoiceDraftExport.includes('"OSMU-DRAFT-') || !chargebackInvoiceDraftExport.includes('not a final invoice')) {
      throw new Error('chargeback invoice draft CSV export self-test failed')
    }
    const createdInvoiceDrafts = await (await fetch(`${base}/admin/billing/chargeback-invoice-drafts?operationThousandRate=0.004&reason=self-test`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!createdInvoiceDrafts.data || createdInvoiceDrafts.data.status !== 'DRAFT_REVIEW' || createdInvoiceDrafts.data.persistedCount < 1 || createdInvoiceDrafts.data.finalInvoice !== false) {
      throw new Error('chargeback invoice draft persistence self-test failed')
    }
    const listedInvoiceDrafts = await (await fetch(`${base}/admin/billing/chargeback-invoice-drafts?status=DRAFT_REVIEW&limit=5`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!listedInvoiceDrafts.data || listedInvoiceDrafts.data.invoiceCount < 1 || listedInvoiceDrafts.data.invoices?.[0]?.status !== 'DRAFT_REVIEW') {
      throw new Error('chargeback invoice draft list self-test failed')
    }
    const approvedInvoiceDraft = await (await fetch(`${base}/admin/billing/chargeback-invoice-drafts/${listedInvoiceDrafts.data.invoices[0].id}/approve?approvalNote=self-test`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!approvedInvoiceDraft.data || approvedInvoiceDraft.data.status !== 'APPROVED_INTERNAL' || approvedInvoiceDraft.data.paymentRequest !== false) {
      throw new Error('chargeback invoice draft approval self-test failed')
    }
    const finalizedInvoice = await (await fetch(`${base}/admin/billing/chargeback-invoice-drafts/${listedInvoiceDrafts.data.invoices[0].id}/finalize?finalizationNote=self-test`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!finalizedInvoice.data || finalizedInvoice.data.status !== 'FINALIZED' || finalizedInvoice.data.paymentStatus !== 'NOT_REQUESTED' || finalizedInvoice.data.finalInvoice !== true) {
      throw new Error('chargeback final invoice finalize self-test failed')
    }
    const listedFinalInvoices = await (await fetch(`${base}/admin/billing/chargeback-invoices?status=FINALIZED&limit=5`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!listedFinalInvoices.data || listedFinalInvoices.data.invoiceCount < 1 || listedFinalInvoices.data.invoices?.[0]?.status !== 'FINALIZED') {
      throw new Error('chargeback final invoice list self-test failed')
    }
    const requestedPayment = await (await fetch(`${base}/admin/billing/chargeback-invoices/${listedFinalInvoices.data.invoices[0].id}/payment-request?paymentRequestNote=self-test`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!requestedPayment.data || requestedPayment.data.status !== 'PAYMENT_REQUESTED' || requestedPayment.data.paymentStatus !== 'REQUESTED') {
      throw new Error('chargeback final invoice payment request self-test failed')
    }
    const handoffPreview = await (await fetch(`${base}/admin/billing/chargeback-invoices/${listedFinalInvoices.data.invoices[0].id}/payment-provider-handoff/preview?paymentProvider=manual_ap&paymentTargetAccount=finance-ap`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!handoffPreview.data || handoffPreview.data.mode !== 'PREVIEW' || handoffPreview.data.externalPaymentEnabled !== false || handoffPreview.data.payload?.eventType !== 'chargeback.payment_provider.handoff') {
      throw new Error('chargeback payment provider handoff preview self-test failed')
    }
    const queuedHandoff = await (await fetch(`${base}/admin/billing/chargeback-invoices/${listedFinalInvoices.data.invoices[0].id}/payment-provider-handoff?paymentProvider=manual_ap&paymentTargetAccount=finance-ap&reason=self-test`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!queuedHandoff.data || queuedHandoff.data.status !== 'PENDING_PAYMENT_PROVIDER_ADAPTER' || queuedHandoff.data.externalPaymentEnabled !== false) {
      throw new Error('chargeback payment provider handoff queue self-test failed')
    }
    const handoffList = await (await fetch(`${base}/admin/billing/chargeback-payment-provider-handoffs?limit=5`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!handoffList.data || handoffList.data.handoffCount < 1 || handoffList.data.handoffs?.[0]?.payloadJson?.includes('chargeback.payment_provider.handoff') !== true) {
      throw new Error('chargeback payment provider handoff list self-test failed')
    }
    const retryWorkerStatus = await (await fetch(`${base}/admin/billing/chargeback-adapter-retry-worker/status?limit=5`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!retryWorkerStatus.data || retryWorkerStatus.data.mode !== 'ADAPTER_RETRY_WORKER' || retryWorkerStatus.data.dryRun !== true || retryWorkerStatus.data.paymentCandidateCount < 1) {
      throw new Error('chargeback adapter retry worker status self-test failed')
    }
    const retryWorkerRun = await (await fetch(`${base}/admin/billing/chargeback-adapter-retry-worker/run?dryRun=false&limit=5`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!retryWorkerRun.data || retryWorkerRun.data.mode !== 'ADAPTER_RETRY_WORKER' || retryWorkerRun.data.dryRun !== false || retryWorkerRun.data.updatedCount < 1 || retryWorkerRun.data.items?.[0]?.toStatus !== 'PAYMENT_PROVIDER_ADAPTER_BLOCKED_CREDENTIAL') {
      throw new Error('chargeback adapter retry worker run self-test failed')
    }
    const handoffAdapterResult = await (await fetch(`${base}/admin/billing/chargeback-payment-provider-handoffs/${handoffList.data.handoffs[0].id}/adapter-result?result=BLOCKED_CREDENTIAL`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!handoffAdapterResult.data || handoffAdapterResult.data.status !== 'PAYMENT_PROVIDER_ADAPTER_BLOCKED_CREDENTIAL' || handoffAdapterResult.data.handoff?.attemptCount < 2) {
      throw new Error('chargeback payment provider adapter result self-test failed')
    }
    const handoffAdapterSend = await (await fetch(`${base}/admin/billing/chargeback-payment-provider-handoffs/${handoffList.data.handoffs[0].id}/adapter-send?retryDelayMinutes=30`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!handoffAdapterSend.data || handoffAdapterSend.data.status !== 'PAYMENT_PROVIDER_ADAPTER_SUCCEEDED' || handoffAdapterSend.data.handoff?.attemptCount < 3 || handoffAdapterSend.data.externalPaymentEnabled !== true) {
      throw new Error('chargeback payment provider adapter send self-test failed')
    }
    const recordedPayment = await (await fetch(`${base}/admin/billing/chargeback-invoices/${listedFinalInvoices.data.invoices[0].id}/payment-record?paymentReference=PAY-SELF-TEST&paymentNote=self-test`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!recordedPayment.data || recordedPayment.data.status !== 'PAID' || recordedPayment.data.invoice?.paymentReference !== 'PAY-SELF-TEST') {
      throw new Error('chargeback final invoice payment record self-test failed')
    }
    const layoutCapabilities = await (await fetch(`${base}/admin/storage-layouts/capabilities`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!layoutCapabilities.data?.some((layout) => layout.code === 'RAID0')) {
      throw new Error('storage layout capabilities self-test failed')
    }
    const layoutCreated = await (await fetch(`${base}/admin/storage-layouts/plans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.data.accessToken}` },
      body: JSON.stringify({
        layoutCode: 'RAID0',
        storageClassName: 'osmu-storage',
        serverCount: 2,
        volumesPerServer: 1,
        volumeSizeGiB: 100,
      }),
    })).json()
    if (layoutCreated.data?.preflight?.checks?.find((check) => check.code === 'STORAGE_CLASS')?.result !== 'UNVERIFIED') {
      throw new Error('storage layout preflight self-test failed')
    }
    const earlyApprovalResponse = await fetch(`${base}/admin/storage-layouts/plans/${layoutCreated.data.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.data.accessToken}` },
      body: JSON.stringify({ status: 'APPROVED' }),
    })
    if (earlyApprovalResponse.status !== 400) {
      throw new Error('storage layout simulation gate self-test failed')
    }
    const layoutSimulation = await (await fetch(`${base}/admin/storage-layouts/plans/${layoutCreated.data.id}/simulate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (!layoutSimulation.data?.manifestPreview?.includes('clusterMutation: disabled')) {
      throw new Error('storage layout simulation self-test failed')
    }
    const layoutApproved = await (await fetch(`${base}/admin/storage-layouts/plans/${layoutCreated.data.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.data.accessToken}` },
      body: JSON.stringify({ status: 'APPROVED' }),
    })).json()
    if (layoutApproved.data?.status !== 'APPROVED' || !layoutApproved.data?.simulatedAt) {
      throw new Error('storage layout approval self-test failed')
    }

    const bucket = await (await fetch(`${base}/buckets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.data.accessToken}` },
      body: JSON.stringify({ name: 'self-test', quotaBytes: BYTES_PER_GIB }),
    })).json()
    if (bucket.data.name !== 'self-test') throw new Error('bucket self-test failed')
    const directoryTree = await (await fetch(`${base}/buckets/osmu-demo-media/directory-tree`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
    })).json()
    if (directoryTree.data?.directoryCount !== 3 || directoryTree.data?.directories?.[0]?.prefix !== 'videos/') {
      throw new Error('bucket directory tree self-test failed')
    }
    const reset = await (await fetch(`${base}/mock/reset`, { method: 'POST' })).json()
    if (!reset.data.reset || reset.data.bucketCount !== 2 || reset.data.objectCount !== 3) throw new Error('mock reset self-test failed')
    const bucketsAfterReset = await (await fetch(`${base}/buckets`)).json()
    if (bucketsAfterReset.items.some((item) => item.name === 'self-test')) throw new Error('mock reset did not remove self-test bucket')
    console.log('OSMU frontend mock API self-test passed.')
  } finally {
    server.close()
  }
}

}
