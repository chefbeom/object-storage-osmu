import { computed, unref } from 'vue'

export function createDashboardReadinessViewModel(readinessSource) {
  const dashboardReadiness = computed(() => unref(readinessSource) || {})

  const readinessSummary = computed(() => dashboardReadiness.value.operationsReadinessSummary || {})
  const readinessPassedCount = computed(() => Number(readinessSummary.value.passedCount || 0))
  const readinessTotalCount = computed(() => Number(readinessSummary.value.totalCount || 0))
  const operationsReadinessItems = computed(() => {
    const items = Array.isArray(dashboardReadiness.value.items) ? dashboardReadiness.value.items : []
    return items.filter((item) => String(item.category || '').toUpperCase() === 'OPERATIONS')
  })
  const operationsReadinessPrimaryMessage = computed(() => (
    operationsReadinessItems.value[0]?.message || 'Operations readiness evidence is ready.'
  ))
  
  const operationsEvidencePlanItem = computed(() => (
    operationsReadinessItems.value.find((item) => item.code === 'OPERATIONS_EVIDENCE_PLAN') || null
  ))
  
  const operationsEvidenceInvocationItem = computed(() => (
    operationsReadinessItems.value.find((item) => item.code === 'OPERATIONS_EVIDENCE_PLAN_INVOCATION') || null
  ))
  
  const operationsInvocationUnblockPlanItem = computed(() => (
    operationsReadinessItems.value.find((item) => item.code === 'OPERATIONS_INVOCATION_UNBLOCK_PLAN') || null
  ))
  
  const operationsDispatchPreflightItem = computed(() => (
    operationsReadinessItems.value.find((item) => item.code === 'OPERATIONS_DISPATCH_PREFLIGHT') || null
  ))
  
  const operationsWorkflowRunIdPlanItem = computed(() => (
    operationsReadinessItems.value.find((item) => item.code === 'OPERATIONS_WORKFLOW_RUN_ID_PLAN') || null
  ))
  
  const operationsArtifactCollectionPlanItem = computed(() => (
    operationsReadinessItems.value.find((item) => item.code === 'OPERATIONS_ARTIFACT_COLLECTION_PLAN') || null
  ))
  
  const operationsReadinessArtifactImportItem = computed(() => (
    operationsReadinessItems.value.find((item) => item.code === 'OPERATIONS_READINESS_ARTIFACT_IMPORT') || null
  ))
  
  const operationsReadinessFinalizeItem = computed(() => (
    operationsReadinessItems.value.find((item) => item.code === 'OPERATIONS_READINESS_FINALIZER') || null
  ))
  
  const operationsEvidenceHandoffItem = computed(() => (
    operationsReadinessItems.value.find((item) => item.code === 'OPERATIONS_EVIDENCE_HANDOFF') || null
  ))
  
  const operationsHandoffPackageItem = computed(() => (
    operationsReadinessItems.value.find((item) => item.code === 'OPERATIONS_HANDOFF_PACKAGE') || null
  ))
  
  const dataFlowStoragePlanItem = computed(() => (
    operationsReadinessItems.value.find((item) => item.code === 'DATA_FLOW_STORAGE_PLAN') || null
  ))
  
  const dataFlowQueryRetentionBudgetItem = computed(() => (
    operationsReadinessItems.value.find((item) => item.code === 'DATA_FLOW_QUERY_RETENTION_BUDGET') || null
  ))
  
  const minioBucketCorsVerificationItem = computed(() => (
    operationsReadinessItems.value.find((item) => item.code === 'MINIO_BUCKET_CORS_VERIFICATION') || null
  ))
  
  const operationsReadinessConvergenceItem = computed(() => (
    operationsReadinessItems.value.find((item) => item.code === 'OPERATIONS_READINESS_CONVERGENCE') || null
  ))
  
  const kubernetesOperationsReportSyncItem = computed(() => (
    operationsReadinessItems.value.find((item) => item.code === 'KUBERNETES_OPERATIONS_REPORT_SYNC') || null
  ))
  
  const operationsEvidencePlanActions = computed(() => {
    const actions = dashboardReadiness.value.operationsEvidencePlan?.actions
    return Array.isArray(actions) ? actions : []
  })
  
  const operationsEvidencePlanSummary = computed(() => (
    dashboardReadiness.value.operationsEvidencePlan?.actionSummary || {}
  ))
  
  const operationsReadinessSummary = computed(() => (
    dashboardReadiness.value.operationsReadinessSummary || {}
  ))
  
  const operationsReadinessSourceSummaryText = computed(() => {
    const summary = operationsReadinessSummary.value || {}
    const passed = Number(summary.passedCount || 0)
    const pending = Number(summary.pendingCount || 0)
    const total = Number(summary.totalCount || 0)
    const checks = Number(summary.checkCount || 0)
    if (passed === 0 && pending === 0 && total === 0 && checks === 0) return ''
    return `passed=${passed} / pending=${pending} / total=${total} / checks=${checks}`
  })
  
  const operationsReadinessPendingCategorySummaryText = computed(() => {
    const summary = operationsReadinessSummary.value || {}
    if (summary.pendingCategorySummary) return summary.pendingCategorySummary
    const counts = Array.isArray(summary.pendingCategoryCounts) ? summary.pendingCategoryCounts : []
    return counts
      .map((item) => `${item.category || ''}=${Number(item.count || 0)}`)
      .filter((item) => !item.startsWith('=') && !item.endsWith('=0'))
      .join(', ')
  })
  
  const operationsReadinessPendingRemediationSummaryText = computed(() => {
    const summary = operationsReadinessSummary.value || {}
    const remediations = Array.isArray(summary.pendingRemediations) ? summary.pendingRemediations : []
    const count = Number(summary.pendingRemediationCount || remediations.length || 0)
    if (count === 0) return ''
    const names = remediations
      .slice(0, 3)
      .map((item) => item.name || item.category || '')
      .filter(Boolean)
    const suffix = names.length > 0 ? `: ${names.join(', ')}${count > names.length ? ', ...' : ''}` : ''
    return `${count}${suffix}`
  })
  
  const operationsEvidencePlanSourceSummaryText = computed(() => {
    const plan = dashboardReadiness.value.operationsEvidencePlan || {}
    const passed = Number(plan.sourcePassedCount || 0)
    const pending = Number(plan.sourcePendingCount || 0)
    const total = Number(plan.sourceTotalCount || 0)
    const checks = Number(plan.sourceCheckCount || 0)
    if (passed === 0 && pending === 0 && total === 0 && checks === 0) return ''
    return `passed=${passed} / pending=${pending} / total=${total} / checks=${checks}`
  })
  
  const operationsEvidencePlanRemediationCoverageText = computed(() => {
    const plan = dashboardReadiness.value.operationsEvidencePlan || {}
    const entries = Number(plan.sourcePendingRemediationEntryCount || 0)
    const actions = Number(plan.sourcePendingRemediationActionCount || 0)
    const missing = Number(plan.sourcePendingRemediationMissingActionCount || 0)
    const sourceCount = Number(plan.sourcePendingRemediationCount || 0)
    const hasCoverage = entries > 0 || actions > 0 || sourceCount > 0
    if (!hasCoverage) return ''
    return `source=${sourceCount} / entries=${entries} / actions=${actions} / missing=${missing} / ready=${plan.sourcePendingRemediationCoverageReady ? 'true' : 'false'}`
  })
  
  const operationsEvidencePlanSummaryText = computed(() => {
    const summary = operationsEvidencePlanSummary.value
    const total = Number(summary.totalActions || 0)
    const hasSummary = total > 0 || Number(summary.unplannedCheckCount || 0) > 0
    if (!hasSummary) return ''
    return `${total} actions / ${Number(summary.kubernetesLiveActions || 0)} Kubernetes live / ${Number(summary.securityCiActions || 0)} security CI / ${Number(summary.operatorRemediationActions || 0)} operator / ${Number(summary.requiresOperatorApprovalCount || 0)} approvals / ${Number(summary.requiresKubeconfigSecretCount || 0)} kubeconfig / ${Number(summary.actionsWithPlaceholdersCount || 0)} placeholders / ${Number(summary.unplannedCheckCount || 0)} unplanned`
  })
  const operationsEvidencePlanPendingCategorySummaryText = computed(() => {
    const plan = dashboardReadiness.value.operationsEvidencePlan || {}
    if (plan.pendingCategorySummary) return plan.pendingCategorySummary
    const counts = Array.isArray(plan.pendingCategoryCounts) ? plan.pendingCategoryCounts : []
    return counts
      .map((item) => `${item.category || ''}=${Number(item.count || 0)}`)
      .filter((item) => !item.startsWith('=') && !item.endsWith('=0'))
      .join(', ')
  })
  
  function formatOperationsSourceCounts(source) {
    const passed = Number(source?.sourcePassedCount || 0)
    const pending = Number(source?.sourcePendingCount || 0)
    const total = Number(source?.sourceTotalCount || 0)
    const checks = Number(source?.sourceCheckCount || 0)
    if (passed === 0 && pending === 0 && total === 0 && checks === 0) return ''
    return `passed=${passed} / pending=${pending} / total=${total} / checks=${checks}`
  }
  
  function formatOperationsReadinessCounts(source) {
    const passed = Number(source?.readinessPassedCount || 0)
    const pending = Number(source?.readinessPendingCount || 0)
    const total = Number(source?.readinessTotalCount || 0)
    const checks = Number(source?.readinessCheckCount || 0)
    if (passed === 0 && pending === 0 && total === 0 && checks === 0) return ''
    return `passed=${passed} / pending=${pending} / total=${total} / checks=${checks}`
  }
  
  const operationsEvidenceInvocation = computed(() => (
    dashboardReadiness.value.operationsEvidenceInvocation || {}
  ))
  
  const operationsEvidenceInvocationSourceSummaryText = computed(() => formatOperationsSourceCounts(operationsEvidenceInvocation.value))
  
  const operationsEvidenceInvocationActionOrderSummary = computed(() => {
    const orders = operationsEvidenceInvocation.value?.selectedActionOrders
    return Array.isArray(orders) && orders.length > 0 ? formatEvidenceHandoffActionOrders(orders) : ''
  })
  
  const operationsEvidenceInvocationActions = computed(() => {
    const actions = operationsEvidenceInvocation.value?.actions
    return Array.isArray(actions) ? actions : []
  })
  
  const operationsInvocationUnblockPlan = computed(() => (
    dashboardReadiness.value.operationsInvocationUnblockPlan || {}
  ))
  
  const operationsInvocationUnblockSourceSummaryText = computed(() => formatOperationsSourceCounts(operationsInvocationUnblockPlan.value))
  
  const operationsInvocationUnblockActions = computed(() => {
    const actions = operationsInvocationUnblockPlan.value?.actions
    return Array.isArray(actions) ? actions : []
  })
  
  const operationsInvocationUnblockConfirmationGroups = computed(() => {
    const groups = operationsInvocationUnblockPlan.value?.confirmationGroups
    return Array.isArray(groups) ? groups : []
  })
  
  const operationsInvocationUnblockRequiredInputGroups = computed(() => {
    const groups = operationsInvocationUnblockPlan.value?.requiredInputGroups
    return Array.isArray(groups) ? groups : []
  })
  
  const operationsInvocationUnblockGroupRows = computed(() => {
    const confirmationRows = operationsInvocationUnblockConfirmationGroups.value.slice(0, 2).map((group) => ({
      key: `confirmation-${group.kind || group.label || 'unknown'}`,
      title: group.label || group.kind || 'Confirmation required',
      meta: formatInvocationUnblockConfirmationGroup(group),
    }))
    const inputRows = operationsInvocationUnblockRequiredInputGroups.value.slice(0, 4).map((group) => ({
      key: `input-${group.parameter || 'placeholder'}-${group.placeholder || 'unknown'}`,
      title: `${group.parameter || 'Placeholder'} ${group.placeholder || ''}`.trim(),
      meta: formatInvocationUnblockRequiredInputGroup(group),
    }))
    return [...confirmationRows, ...inputRows]
  })
  
  const operationsDispatchPreflight = computed(() => (
    dashboardReadiness.value.operationsDispatchPreflight || {}
  ))
  
  const operationsDispatchPreflightChecks = computed(() => {
    const checks = operationsDispatchPreflight.value?.checks
    return Array.isArray(checks) ? checks : []
  })
  
  const operationsDispatchPreflightInputs = computed(() => {
    const inputs = operationsDispatchPreflight.value?.requiredInputs
    return Array.isArray(inputs) ? inputs : []
  })
  
  const operationsDispatchPreflightInputTemplates = computed(() => {
    const templates = operationsDispatchPreflight.value?.inputTemplates
    return Array.isArray(templates) ? templates : []
  })
  
  const operationsDispatchPreflightWorkflowFiles = computed(() => {
    const workflows = operationsDispatchPreflight.value?.workflowFiles
    return Array.isArray(workflows) ? workflows : []
  })
  
  const operationsDispatchPreflightSelectedOrderSummary = computed(() => {
    const orders = operationsDispatchPreflight.value?.selectedActionOrders
    return Array.isArray(orders) && orders.length > 0 ? orders.slice(0, 8).join(', ') : ''
  })
  
  const operationsDispatchPreflightReadyOrderSummary = computed(() => {
    const orders = operationsDispatchPreflight.value?.readyActionOrders
    return Array.isArray(orders) && orders.length > 0 ? orders.slice(0, 8).join(', ') : ''
  })
  
  const operationsDispatchPreflightBlockedOrderSummary = computed(() => {
    const orders = operationsDispatchPreflight.value?.blockedActionOrders
    if (!Array.isArray(orders) || orders.length === 0) {
      return ''
    }
    const suffix = orders.length > 8 ? ', ...' : ''
    return `${orders.slice(0, 8).join(', ')}${suffix}`
  })
  
  const operationsDispatchPreflightSourceSummary = computed(() => {
    const preflight = operationsDispatchPreflight.value || {}
    return [
      preflight.sourceResult && `result=${preflight.sourceResult}`,
      formatOperationsSourceCounts(preflight),
      preflight.sourceUnblockPlan && `plan=${preflight.sourceUnblockPlan}`,
      preflight.requiredInputCount && `inputs=${preflight.requiredInputCount}`,
    ].filter(Boolean).join(' / ')
  })
  
  const operationsDispatchPreflightGitHubCliSummary = computed(() => {
    const preflight = operationsDispatchPreflight.value || {}
    if (!preflight.result) {
      return ''
    }
    const cli = preflight.githubCliPath ? `GitHub CLI: ${preflight.githubCliPath}` : 'GitHub CLI: PATH lookup'
    const repo = preflight.githubRepository ? `repo ${preflight.githubRepository}` : ''
    const ref = preflight.githubRef ? `ref ${preflight.githubRef}` : ''
    return [cli, repo, ref].filter(Boolean).join(' / ')
  })
  
  const operationsDispatchPreflightGitRefSafety = computed(() => (
    operationsDispatchPreflight.value?.gitRefSafety || {}
  ))
  
  const operationsDispatchPreflightGitRefSafetySummary = computed(() => {
    const safety = operationsDispatchPreflightGitRefSafety.value || {}
    if (!safety.checked && !safety.status) {
      return ''
    }
    return [
      safety.status && `ref=${safety.status}`,
      safety.currentBranch && `branch=${safety.currentBranch}`,
      safety.upstreamRef && `upstream=${safety.upstreamRef}`,
      safety.shortCommitSha && `commit=${safety.shortCommitSha}`,
      `ahead=${Number(safety.aheadCount || 0)}`,
      `behind=${Number(safety.behindCount || 0)}`,
      safety.workingTreeDirty ? 'dirty=true' : '',
      safety.suggestedGitHubRef && `suggested=${safety.suggestedGitHubRef}`,
    ].filter(Boolean).join(' / ')
  })
  
  
  const operationsWorkflowRunIdPlan = computed(() => (
    dashboardReadiness.value.operationsWorkflowRunIdPlan || {}
  ))
  
  const operationsWorkflowRunIdPlanWorkflows = computed(() => {
    const workflows = operationsWorkflowRunIdPlan.value?.workflows
    return Array.isArray(workflows) ? workflows : []
  })
  
  const operationsWorkflowRunIdPlanSourceSummary = computed(() => {
    const plan = operationsWorkflowRunIdPlan.value || {}
    const queryWorkflowCount = Number(plan.queryWorkflowCount || 0)
    const queryExecutedCount = Number(plan.queryExecutedCount || 0)
    const querySucceededCount = Number(plan.querySucceededCount || 0)
    const queryErrorCount = Number(plan.queryErrorCount || 0)
    const candidateCount = Number(plan.candidateCount || 0)
    const queryAuth = plan.githubApiUnauthenticated ? 'api=unauthenticated' : (plan.githubApiTokenPresent ? 'api=token' : '')
    return [
      plan.invocationResult && `invocation=${plan.invocationResult}`,
      plan.sourceSummary && `summary=${plan.sourceSummary}`,
      formatOperationsSourceCounts(plan),
      plan.sourceInvocationReport && `source=${plan.sourceInvocationReport}`,
      plan.queryMode && `query=${plan.queryMode}`,
      queryWorkflowCount > 0 && `queryRuns=${plan.queryExecuted ? 'executed' : 'planned'} ${queryExecutedCount}/${queryWorkflowCount}`,
      queryWorkflowCount > 0 && `queryOk=${querySucceededCount}/${queryWorkflowCount}`,
      queryErrorCount > 0 && `queryErrors=${queryErrorCount}`,
      queryWorkflowCount > 0 && `candidates=${candidateCount}`,
      queryAuth,
      plan.limit && `limit=${plan.limit}`,
    ].filter(Boolean).join(' / ')
  })
  
  const operationsWorkflowRunIdPlanTargetSummary = computed(() => {
    const plan = operationsWorkflowRunIdPlan.value || {}
    return [
      plan.branch && `branch=${plan.branch}`,
      plan.githubRepository && `repo=${plan.githubRepository}`,
      plan.imageSigningVersion && `image=${plan.imageSigningVersion}`,
      plan.commitSha && `commit=${plan.commitSha}`,
    ].filter(Boolean).join(' / ')
  })
  
  
  const operationsWorkflowRunIdPlanActionOrderSummary = computed(() => {
    const orders = operationsWorkflowRunIdPlan.value?.selectedActionOrders
    return Array.isArray(orders) && orders.length > 0 ? formatEvidenceHandoffActionOrders(orders) : ''
  })
  
  const operationsWorkflowRunIdPlanJsonDirectorySummary = computed(() => {
    const plan = operationsWorkflowRunIdPlan.value || {}
    return [
      plan.runListJsonDirectory && `directory=${plan.runListJsonDirectory}`,
      plan.runListJsonFilePattern && `files=${plan.runListJsonFilePattern}`,
      plan.runListJsonHandoffNote,
    ].filter(Boolean).join(' / ')
  })
  
  const operationsWorkflowRunIdPlanSecurityFinalizerSummary = computed(() => {
    const plan = operationsWorkflowRunIdPlan.value || {}
    const inputs = Array.isArray(plan.securityEvidenceFinalizerRunIdInputs)
      ? plan.securityEvidenceFinalizerRunIdInputs
      : []
    const missing = Array.isArray(plan.securityEvidenceFinalizerMissingRunIdInputs)
      ? plan.securityEvidenceFinalizerMissingRunIdInputs
      : []
    if (inputs.length === 0 && !plan.securityEvidenceFinalizerCommand && !plan.securityEvidenceFinalizerDependencyNote) {
      return ''
    }
    return [
      `Security finalizer ${plan.securityEvidenceFinalizerReady ? 'ready' : 'waiting'}`,
      `inputs=${inputs.length > 0 ? inputs.join(', ') : 'none'}`,
      `missing=${missing.length > 0 ? missing.join(', ') : 'none'}`,
    ].join(' / ')
  })
  
  const operationsWorkflowRunIdPlanSecurityFinalizerNote = computed(() => (
    operationsWorkflowRunIdPlan.value?.securityEvidenceFinalizerDependencyNote || ''
  ))
  
  const operationsWorkflowRunIdPlanSecurityFinalizerHints = computed(() => {
    const hints = operationsWorkflowRunIdPlan.value?.securityEvidenceFinalizerRunIdInputHints
    return Array.isArray(hints) ? hints : []
  })
  
  function formatSecurityFinalizerRunIdHintSummary(hints) {
    return (Array.isArray(hints) ? hints : [])
      .map((hint) => {
        const name = hint.runIdParameter || hint.workflow || 'RunId'
        const workflow = hint.workflow || 'workflow unknown'
        const source = hint.sourceSelected
          ? 'selected'
          : (hint.supplementalForSecurityFinalizer ? 'supplemental' : 'hint')
        return `${name}=${workflow} (${source})`
      })
      .join(' / ')
  }
  
  const operationsWorkflowRunIdPlanSecurityFinalizerHintSummary = computed(() => (
    formatSecurityFinalizerRunIdHintSummary(operationsWorkflowRunIdPlanSecurityFinalizerHints.value)
  ))
  const operationsArtifactCollectionPlan = computed(() => (
    dashboardReadiness.value.operationsArtifactCollectionPlan || {}
  ))
  
  const operationsArtifactCollectionArtifacts = computed(() => {
    const artifacts = operationsArtifactCollectionPlan.value?.artifacts
    return Array.isArray(artifacts) ? artifacts : []
  })
  
  const operationsArtifactCollectionSecurityInputs = computed(() => {
    const inputs = operationsArtifactCollectionPlan.value?.securityEvidenceFinalizerInputs
    return Array.isArray(inputs) ? inputs : []
  })
  
  const operationsArtifactCollectionPlanSourceSummary = computed(() => {
    const plan = operationsArtifactCollectionPlan.value || {}
    return [
      plan.invocationResult && `invocation=${plan.invocationResult}`,
      plan.sourceSummary && `summary=${plan.sourceSummary}`,
      formatOperationsSourceCounts(plan),
      plan.invocationSummary && `summary=${plan.invocationSummary}`,
      plan.sourceInvocationReport && `source=${plan.sourceInvocationReport}`,
    ].filter(Boolean).join(' / ')
  })
  
  
  const operationsArtifactCollectionPlanActionOrderSummary = computed(() => {
    const orders = operationsArtifactCollectionPlan.value?.selectedActionOrders
    return Array.isArray(orders) && orders.length > 0 ? formatEvidenceHandoffActionOrders(orders) : ''
  })
  const operationsReadinessArtifactImport = computed(() => (
    dashboardReadiness.value.operationsReadinessArtifactImport || {}
  ))
  
  const operationsReadinessArtifactImportEntries = computed(() => {
    const entries = operationsReadinessArtifactImport.value?.entries
    return Array.isArray(entries) ? entries : []
  })
  
  const operationsReadinessFinalize = computed(() => (
    dashboardReadiness.value.operationsReadinessFinalize || {}
  ))
  
  const operationsReadinessFinalizeCommands = computed(() => {
    const commands = operationsReadinessFinalize.value?.commands
    return Array.isArray(commands) ? commands : []
  })
  
  const operationsReadinessFinalizeSteps = computed(() => {
    const steps = operationsReadinessFinalize.value?.steps
    return Array.isArray(steps) ? steps : []
  })
  
  const operationsReadinessFinalizeGaps = computed(() => {
    const gaps = operationsReadinessFinalize.value?.gaps
    return Array.isArray(gaps) ? gaps : []
  })
  
  const operationsReadinessFinalizeContextSummary = computed(() => {
    const finalizer = operationsReadinessFinalize.value || {}
    return [
      finalizer.namespace && `namespace=${finalizer.namespace}`,
      finalizer.sourceNamespace && `source=${finalizer.sourceNamespace}`,
      finalizer.restoreNamespace && `restore=${finalizer.restoreNamespace}`,
      finalizer.backupTimestamp && `backup=${finalizer.backupTimestamp}`,
      finalizer.readinessSummary && `readiness=${finalizer.readinessSummary}`,
    ].filter(Boolean).join(' / ')
  })
  
  const operationsReadinessFinalizeSelectedStepSummary = computed(() => {
    const selected = operationsReadinessFinalize.value?.selectedSteps
    if (!selected || typeof selected !== 'object') {
      return ''
    }
    return Object.entries(selected)
      .filter(([, value]) => typeof value === 'boolean')
      .slice(0, 8)
      .map(([key, value]) => `${key}=${value ? 'yes' : 'no'}`)
      .join(' / ')
  })
  
  const operationsReadinessFinalizePathSummary = computed(() => {
    const paths = operationsReadinessFinalize.value?.paths
    if (!paths || typeof paths !== 'object') {
      return ''
    }
    return Object.entries(paths)
      .filter(([, value]) => value)
      .slice(0, 5)
      .map(([key, value]) => `${key}=${value}`)
      .join(' / ')
  })
  
  const operationsEvidenceHandoff = computed(() => (
    dashboardReadiness.value.operationsEvidenceHandoff || {}
  ))
  
  const operationsEvidenceHandoffNextStep = computed(() => (
    operationsEvidenceHandoff.value?.nextStep || {}
  ))
  
  const operationsEvidenceHandoffCurrentBottleneck = computed(() => (
    operationsEvidenceHandoff.value?.currentBottleneck || operationsEvidenceHandoffNextStep.value || {}
  ))
  
  const operationsEvidenceHandoffNextStepDispatchUrls = computed(() => {
    const urls = operationsEvidenceHandoffNextStep.value?.dispatchUrls
    return Array.isArray(urls) ? urls.filter(Boolean) : []
  })
  
  const operationsEvidenceHandoffStages = computed(() => {
    const stages = operationsEvidenceHandoff.value?.stages
    return Array.isArray(stages) ? stages : []
  })
  
  const operationsEvidenceHandoffPostDispatchCommands = computed(() => {
    const commands = operationsEvidenceHandoff.value?.postDispatchCommands
    return Array.isArray(commands)
      ? commands.filter((command) => command && (command.name || command.command || command.note))
      : []
  })
  
  const operationsEvidenceHandoffDispatchWorkflows = computed(() => {
    const handoff = operationsEvidenceHandoff.value || {}
    const ready = Array.isArray(handoff.readyDispatchWorkflows) ? handoff.readyDispatchWorkflows : []
    const blocked = Array.isArray(handoff.blockedDispatchWorkflows) ? handoff.blockedDispatchWorkflows : []
    return [
      ...ready.map((workflow) => ({ ...workflow, dispatchState: 'ready' })),
      ...blocked.map((workflow) => ({ ...workflow, dispatchState: 'blocked' })),
    ]
  })
  const operationsEvidenceHandoffBrowserDispatchChecklist = computed(() => {
    const checklist = operationsEvidenceHandoff.value?.browserDispatchChecklist
    return Array.isArray(checklist)
      ? checklist.filter((item) => item && (item.dispatchUrl || item.runsUrl || item.runIdParameter || item.manualArtifactCollectionCommand))
      : []
  })
  
  const operationsEvidenceHandoffSecurityFinalizerHints = computed(() => {
    const hints = operationsEvidenceHandoff.value?.securityEvidenceFinalizerRunIdInputHints
    return Array.isArray(hints) ? hints : []
  })
  
  const operationsEvidenceHandoffSecurityFinalizerHintSummary = computed(() => (
    formatSecurityFinalizerRunIdHintSummary(operationsEvidenceHandoffSecurityFinalizerHints.value)
  ))
  
  const operationsEvidenceHandoffReadinessSummary = computed(() => {
    const handoff = operationsEvidenceHandoff.value || {}
    const summary = handoff.readinessSummary || ''
    const counts = formatOperationsReadinessCounts(handoff)
    if (!summary && !counts) return ''
    return `Readiness ${summary || 'summary unavailable'}${counts ? ` / ${counts}` : ''}`
  })
  
  const operationsEvidenceHandoffScopeSummary = computed(() => {
    const handoff = operationsEvidenceHandoff.value || {}
    const invocationOrders = Array.isArray(handoff.invocationSelectedActionOrders) ? handoff.invocationSelectedActionOrders : []
    const dispatchOrders = Array.isArray(handoff.dispatchPreflightSelectedActionOrders) ? handoff.dispatchPreflightSelectedActionOrders : []
    const runIdOrders = Array.isArray(handoff.workflowRunIdPlanActionOrders) ? handoff.workflowRunIdPlanActionOrders : []
    const artifactOrders = Array.isArray(handoff.artifactCollectionActionOrders) ? handoff.artifactCollectionActionOrders : []
    const hasDownstreamFreshness = handoff.workflowRunIdPlanStale || handoff.workflowRunIdPlanScopeMismatch || handoff.artifactCollectionStale || handoff.artifactCollectionScopeMismatch
    if (!handoff.dispatchPreflightScopeMismatch && !hasDownstreamFreshness && invocationOrders.length === 0 && dispatchOrders.length === 0 && runIdOrders.length === 0 && artifactOrders.length === 0) {
      return ''
    }
    const invocation = formatEvidenceHandoffActionOrders(invocationOrders)
    const dispatch = formatEvidenceHandoffActionOrders(dispatchOrders)
    const runIds = formatEvidenceHandoffActionOrders(runIdOrders)
    const artifacts = formatEvidenceHandoffActionOrders(artifactOrders)
    const mismatch = handoff.dispatchPreflightScopeMismatch ? 'yes' : 'no'
    const runIdFreshness = `${handoff.workflowRunIdPlanStale ? 'stale' : 'fresh'}, mismatch ${handoff.workflowRunIdPlanScopeMismatch ? 'yes' : 'no'}`
    const artifactFreshness = `${handoff.artifactCollectionStale ? 'stale' : 'fresh'}, mismatch ${handoff.artifactCollectionScopeMismatch ? 'yes' : 'no'}`
    return `Selected actions invocation ${invocation} / dispatch preflight ${dispatch} / scope mismatch ${mismatch} / run ids ${runIds} (${runIdFreshness}) / artifacts ${artifacts} (${artifactFreshness})`
  })
  
  const operationsEvidenceHandoffRunIdQuerySummary = computed(() => {
    const handoff = operationsEvidenceHandoff.value || {}
    const mode = handoff.workflowRunIdPlanQueryMode || ''
    const executed = Boolean(handoff.workflowRunIdPlanQueryExecuted)
    const executedCount = Number(handoff.workflowRunIdPlanQueryExecutedCount || 0)
    const queried = Number(handoff.workflowRunIdPlanQueryWorkflowCount || 0)
    const succeeded = Number(handoff.workflowRunIdPlanQuerySucceededCount || 0)
    const errors = Number(handoff.workflowRunIdPlanQueryErrorCount || 0)
    const candidates = Number(handoff.workflowRunIdPlanCandidateCount || 0)
    if (!mode && !executed && executedCount === 0 && queried === 0 && succeeded === 0 && errors === 0 && candidates === 0) return ''
    const auth = handoff.workflowRunIdPlanGithubApiUnauthenticated ? 'unauthenticated' : 'authenticated'
    const execution = executed ? `executed ${executedCount} of ${queried}` : 'not executed'
    return `Run-id query ${mode || 'unknown'} / ${execution} / ${succeeded} of ${queried} rows OK / errors ${errors} / candidates ${candidates} / ${auth}`
  })
  
  const operationsEvidenceHandoffRequiredSecretsSummary = computed(() => {
    const handoff = operationsEvidenceHandoff.value || {}
    const secrets = Array.isArray(handoff.requiredGitHubSecrets) ? handoff.requiredGitHubSecrets : []
    const summaries = Array.isArray(handoff.requiredGitHubSecretSummaries) ? handoff.requiredGitHubSecretSummaries : []
    const count = Number(handoff.requiredGitHubSecretCount || secrets.length || 0)
    if (count === 0 && secrets.length === 0 && summaries.length === 0) return ''
    const secretText = secrets.length > 0 ? secrets.join(', ') : 'none'
    const inputFreeSummaries = summaries.filter((summary) => Number(summary?.inputFreeBlockedActionCount || 0) > 0)
    const inputFreeText = inputFreeSummaries.length > 0
      ? inputFreeSummaries.map((summary) => {
        const orders = Array.isArray(summary?.inputFreeBlockedActionOrders) ? summary.inputFreeBlockedActionOrders : []
        const orderText = orders.length > 0 ? orders.join(', ') : 'none'
        return `${summary?.secretName || 'unknown'} actions ${orderText}`
      }).join('; ')
      : 'none'
    return `Required GitHub secrets ${count} (${secretText}) / input-free blockers ${inputFreeText}`
  })
  
  const operationsEvidenceHandoffOperatorInputNonReadyActions = computed(() => {
    const actions = operationsEvidenceHandoff.value?.operatorInputValuesCheckNonReadyActionSummaries
    return Array.isArray(actions) ? actions : []
  })
  
  const operationsEvidenceHandoffOperatorInputProfileSummary = computed(() => {
    const handoff = operationsEvidenceHandoff.value || {}
    const exists = Boolean(handoff.operatorInputValuesProfileExists)
    const result = handoff.operatorInputValuesProfileResult || ''
    const defaultsUsed = Boolean(handoff.operatorInputValuesProfileDefaultsUsed)
    const defaultsSkipped = Boolean(handoff.operatorInputValuesProfileDefaultsSkipped)
    const skipReason = handoff.operatorInputValuesProfileDefaultsSkipReason || ''
    const defaultValueCount = Number(handoff.operatorInputValuesProfileDefaultValueCount || 0)
    const filledValueCount = Number(handoff.operatorInputValuesProfileFilledValueCount || 0)
    const blankValueCount = Number(handoff.operatorInputValuesProfileBlankValueCount || 0)
    if (!exists && !result && !defaultsUsed && !defaultsSkipped && !skipReason && defaultValueCount === 0 && filledValueCount === 0 && blankValueCount === 0) return ''
    const state = exists ? (result || 'available') : (result || 'missing')
    const reasonText = skipReason ? ` / reason ${skipReason}` : ''
    return `Values profile ${state} / defaults used ${defaultsUsed ? 'yes' : 'no'} / defaults skipped ${defaultsSkipped ? 'yes' : 'no'} / default values ${defaultValueCount} / filled ${filledValueCount} / blank ${blankValueCount}${reasonText}`
  })
  const operationsEvidenceHandoffOperatorInputSummary = computed(() => {
    const handoff = operationsEvidenceHandoff.value || {}
    const result = handoff.operatorInputValuesCheckResult || ''
    const valueCount = Number(handoff.operatorInputValuesCheckValueCount || 0)
    const readyValueCount = Number(handoff.operatorInputValuesCheckReadyValueCount || 0)
    const missingValueCount = Number(handoff.operatorInputValuesCheckMissingValueCount || 0)
    const unsafeValueCount = Number(handoff.operatorInputValuesCheckUnsafeValueCount || 0)
    const invalidValueCount = Number(handoff.operatorInputValuesCheckInvalidValueCount || 0)
    const valueReadyActionCount = Number(handoff.operatorInputValuesCheckValueReadyActionCount || 0)
    const nonReadyActionCount = Number(handoff.operatorInputValuesCheckNonReadyActionCount || 0)
    const orders = Array.isArray(handoff.operatorInputValuesCheckNonReadyActionOrders) ? handoff.operatorInputValuesCheckNonReadyActionOrders : []
    if (!result && valueCount === 0 && readyValueCount === 0 && missingValueCount === 0 && unsafeValueCount === 0 && invalidValueCount === 0 && valueReadyActionCount === 0 && nonReadyActionCount === 0 && orders.length === 0) return ''
    const orderText = orders.length > 0 ? orders.join(', ') : 'none'
    return `Operator inputs ${result || 'unknown'} / values ${readyValueCount}/${valueCount} ready / missing ${missingValueCount} / unsafe ${unsafeValueCount} / invalid ${invalidValueCount} / value-ready actions ${valueReadyActionCount} / non-ready actions ${nonReadyActionCount} (${orderText})`
  })
  const operationsEvidenceHandoffInputFreeReviewSummary = computed(() => {
    const handoff = operationsEvidenceHandoff.value || {}
    const exists = Boolean(handoff.inputFreeBlockedReviewReportExists)
    const result = handoff.inputFreeBlockedReviewReportResult || ''
    const selected = Number(handoff.inputFreeBlockedReviewReportSelectedActionCount || 0)
    const blocked = Number(handoff.inputFreeBlockedReviewReportBlockedCount || 0)
    const failed = Number(handoff.inputFreeBlockedReviewReportFailedCount || 0)
    const executed = Number(handoff.inputFreeBlockedReviewReportExecutedCount || 0)
    const orders = Array.isArray(handoff.inputFreeBlockedReviewReportActionOrders) ? handoff.inputFreeBlockedReviewReportActionOrders : []
    if (!exists && !result && selected === 0 && blocked === 0 && failed === 0 && executed === 0 && orders.length === 0) return ''
    const freshness = handoff.inputFreeBlockedReviewReportStale ? 'stale' : 'fresh'
    const scope = handoff.inputFreeBlockedReviewReportScopeMismatch ? 'scope mismatch' : 'scope ok'
    const orderText = orders.length > 0 ? orders.join(', ') : 'none'
    return `Input-free review ${exists ? result || 'available' : 'missing'} / actions ${selected} (${orderText}) / blocked ${blocked} / failed ${failed} / executed ${executed} / ${freshness} / ${scope}`
  })
  const operationsEvidenceHandoffInputFreeBlockedActions = computed(() => {
    const actions = operationsEvidenceHandoff.value?.inputFreeBlockedActions
    return Array.isArray(actions) ? actions : []
  })
  
  function formatEvidenceHandoffInputFreeBlockedActionMeta(action) {
    const reasons = Array.isArray(action?.blockReasons) ? action.blockReasons : []
    const secrets = Array.isArray(action?.requiredSecrets) ? action.requiredSecrets : []
    const reasonText = reasons.length > 0 ? reasons.join('; ') : 'none'
    const secretText = secrets.length > 0 ? secrets.join(', ') : 'none'
    const approval = action?.needsOperatorApprovalConfirmation ? 'approval required' : 'approval not flagged'
    const kube = action?.needsKubeconfigSecretConfirmation ? 'kubeconfig required' : 'kubeconfig not flagged'
    return `status ${action?.status || 'unknown'} / blockers ${Number(action?.blockReasonCount || reasons.length || 0)} (${reasonText}) / inputs ${Number(action?.requiredInputCount || 0)} / secrets ${Number(action?.requiredSecretCount || secrets.length || 0)} (${secretText}) / ${approval} / ${kube}`
  }
  
  const operationsEvidenceHandoffDispatchSummary = computed(() => {
    const handoff = operationsEvidenceHandoff.value || {}
    const readyOrders = Array.isArray(handoff.readyDispatchActionOrders) ? handoff.readyDispatchActionOrders : []
    const blockedOrders = Array.isArray(handoff.blockedDispatchActionOrders) ? handoff.blockedDispatchActionOrders : []
    const readyWorkflows = Array.isArray(handoff.readyDispatchWorkflows) ? handoff.readyDispatchWorkflows : []
    const repository = handoff.dispatchGithubRepository || ''
    if (!handoff.dispatchPreflightResult && readyOrders.length === 0 && blockedOrders.length === 0 && readyWorkflows.length === 0) {
      return ''
    }
    const ready = readyOrders.length > 0 ? readyOrders.join(', ') : 'none'
    const blocked = blockedOrders.length > 0 ? blockedOrders.slice(0, 8).join(', ') : 'none'
    const blockedSuffix = blockedOrders.length > 8 ? ', ...' : ''
    const repositorySummary = repository ? ` / repo ${repository}` : ''
    const workflowSummary = readyWorkflows.length > 0
      ? ` / ready workflows ${readyWorkflows.slice(0, 3).map((workflow) => workflow.workflow || workflow.name).filter(Boolean).join(', ')}`
      : ''
    return `Dispatch preflight ${handoff.dispatchPreflightResult || 'unknown'} / ready actions ${ready} / blocked actions ${blocked}${blockedSuffix}${repositorySummary}${workflowSummary}`
  })
  
  const operationsHandoffPackage = computed(() => (
    dashboardReadiness.value.operationsHandoffPackage || {}
  ))
  
  const operationsHandoffPackageEvidenceRefSummary = computed(() => {
    const refs = operationsHandoffPackage.value?.evidenceRefs
    if (!refs || typeof refs !== 'object') {
      return ''
    }
    return Object.entries(refs)
      .filter(([, value]) => value)
      .slice(0, 5)
      .map(([key, value]) => `${key}=${value}`)
      .join(' / ')
  })
  
  const operationsHandoffPackageReadinessSnapshot = computed(() => (
    operationsHandoffPackage.value?.operationsReadinessSnapshot || {}
  ))
  
  const operationsHandoffPackageConvergenceSnapshot = computed(() => (
    operationsHandoffPackage.value?.operationsConvergenceSnapshot || {}
  ))
  
  const operationsHandoffPackageDataFlowStoragePlanSnapshot = computed(() => (
    operationsHandoffPackage.value?.dataFlowStoragePlanSnapshot || {}
  ))
  
  const operationsHandoffPackageDataFlowStoragePlanCandidateDecision = computed(() => (
    operationsHandoffPackageDataFlowStoragePlanSnapshot.value?.candidateDecision || {}
  ))
  
  const operationsHandoffPackageDataFlowQueryPlanSnapshot = computed(() => (
    operationsHandoffPackageDataFlowStoragePlanSnapshot.value?.queryPlanEvidence || {}
  ))
  
  const operationsHandoffPackageDataFlowQueryRetentionBudgetSnapshot = computed(() => (
    operationsHandoffPackage.value?.dataFlowQueryRetentionBudgetSnapshot || {}
  ))
  
  const operationsHandoffPackageDataFlowStorageTransitionRunbookSnapshot = computed(() => (
    operationsHandoffPackage.value?.dataFlowStorageTransitionRunbookSnapshot || {}
  ))
  
  const operationsHandoffPackageSecretRotationSnapshot = computed(() => (
    operationsHandoffPackage.value?.secretRotationSnapshot || {}
  ))
  
  const operationsHandoffPackageCommercialIntegrationSnapshot = computed(() => (
    operationsHandoffPackage.value?.commercialIntegrationSnapshot || {}
  ))
  
  const operationsHandoffPackageCommercialApprovalSnapshot = computed(() => (
    operationsHandoffPackage.value?.commercialApprovalSnapshot || {}
  ))
  
  const operationsHandoffPackageChargebackCloseoutSnapshot = computed(() => (
    operationsHandoffPackage.value?.chargebackCloseoutSnapshot || {}
  ))
  
  const operationsHandoffPackageEnterpriseAuthSmokeSnapshot = computed(() => (
    operationsHandoffPackage.value?.enterpriseAuthSmokeSnapshot || {}
  ))
  
  const operationsHandoffPackageEnterpriseAuthJitRollbackSnapshot = computed(() => (
    operationsHandoffPackage.value?.enterpriseAuthJitRollbackSnapshot || {}
  ))
  
  const operationsHandoffPackageEnterpriseAuthJitRollbackSmokeSnapshot = computed(() => (
    operationsHandoffPackageEnterpriseAuthJitRollbackSnapshot.value?.enterpriseAuthSmokeSnapshot || {}
  ))
  
  const operationsHandoffPackageEnterpriseAuthJitRollbackConfirmations = computed(() => (
    operationsHandoffPackageEnterpriseAuthJitRollbackSnapshot.value?.confirmations || {}
  ))
  
  const operationsHandoffPackageMonitoringThresholdSnapshot = computed(() => (
    operationsHandoffPackage.value?.monitoringThresholdSnapshot || {}
  ))
  
  const operationsHandoffPackageClusterNetworkAccessReviewSnapshot = computed(() => (
    operationsHandoffPackage.value?.clusterNetworkAccessReviewSnapshot || {}
  ))
  
  const operationsHandoffPackageClusterNetworkAccessReviewStaticSummary = computed(() => (
    summarizeReadinessObject(operationsHandoffPackageClusterNetworkAccessReviewSnapshot.value?.staticSnapshot, 8)
  ))
  
  const operationsHandoffPackageClusterNetworkAccessReviewConfirmationSummary = computed(() => (
    summarizeReadinessObject(operationsHandoffPackageClusterNetworkAccessReviewSnapshot.value?.confirmations, 8, true)
  ))
  
  const operationsHandoffPackageHelmValuesHardeningSnapshot = computed(() => (
    operationsHandoffPackage.value?.helmValuesHardeningSnapshot || {}
  ))
  
  const operationsHandoffPackageHelmValuesHardeningStaticSummary = computed(() => (
    summarizeReadinessObject(operationsHandoffPackageHelmValuesHardeningSnapshot.value?.staticSnapshot, 8)
  ))
  
  const operationsHandoffPackageHelmValuesHardeningConfirmationSummary = computed(() => (
    summarizeReadinessObject(operationsHandoffPackageHelmValuesHardeningSnapshot.value?.confirmations, 8, true)
  ))
  
  const operationsHandoffPackageEnterpriseAuthSmokeScopeOutSummary = computed(() => {
    const scopeOut = operationsHandoffPackageEnterpriseAuthSmokeSnapshot.value?.scopeOut
    if (!scopeOut || typeof scopeOut !== 'object') {
      return ''
    }
    if (scopeOut.accepted === 'true' || scopeOut.accepted === true) {
      return `${scopeOut.reference || 'approval ref missing'} / ${scopeOut.reason || 'reason missing'}`
    }
    return ''
  })
  
  const operationsHandoffPackageChecks = computed(() => {
    const checks = operationsHandoffPackage.value?.checks
    return Array.isArray(checks) ? checks : []
  })
  
  const storageExpansionFinalize = computed(() => (
    dashboardReadiness.value.storageExpansionFinalize || {}
  ))
  
  const storageExpansionFinalizeSteps = computed(() => {
    const steps = storageExpansionFinalize.value?.steps
    return Array.isArray(steps) ? steps : []
  })
  
  const storageExpansionFinalizeGaps = computed(() => {
    const gaps = storageExpansionFinalize.value?.gaps
    return Array.isArray(gaps) ? gaps : []
  })
  
  const storageExpansionFinalizeEvidenceSummary = computed(() => {
    const evidence = storageExpansionFinalize.value?.evidence
    if (!evidence || typeof evidence !== 'object') {
      return ''
    }
    return Object.entries(evidence)
      .filter(([, value]) => value)
      .slice(0, 4)
      .map(([key, value]) => `${key}=${value}`)
      .join(' / ')
  })
  
  const storageExpansionFinalizeWindowSummary = computed(() => {
    const startedAt = storageExpansionFinalize.value?.startedAt || ''
    const completedAt = storageExpansionFinalize.value?.completedAt || ''
    return [startedAt && `start=${startedAt}`, completedAt && `complete=${completedAt}`]
      .filter(Boolean)
      .join(' / ')
  })
  
  const kubernetesHaDrReadiness = computed(() => (
    dashboardReadiness.value.kubernetesHaDrReadiness || {}
  ))
  
  const kubernetesHaDrInputSummary = computed(() => {
    const readiness = kubernetesHaDrReadiness.value || {}
    const parts = []
    if (readiness.kubectlPath) {
      parts.push(`kubectl=${readiness.kubectlPath}`)
    }
    if (readiness.restoreManifestPath) {
      parts.push(`restoreManifest=${readiness.restoreManifestPath}`)
    }
    if (readiness.generatedAt) {
      parts.push(`generated=${readiness.generatedAt}`)
    }
    return parts.join(' / ')
  })
  
  const kubernetesHaDrChecks = computed(() => {
    const checks = kubernetesHaDrReadiness.value?.checks
    return Array.isArray(checks) ? checks : []
  })
  
  const kubernetesDrFinalize = computed(() => (
    dashboardReadiness.value.kubernetesDrFinalize || {}
  ))
  
  const kubernetesDrFinalizeSteps = computed(() => {
    const steps = kubernetesDrFinalize.value?.steps
    return Array.isArray(steps) ? steps : []
  })
  
  const kubernetesDrFinalizeGaps = computed(() => {
    const gaps = kubernetesDrFinalize.value?.gaps
    return Array.isArray(gaps) ? gaps : []
  })
  
  const kubernetesDrFinalizeCommands = computed(() => {
    const commands = kubernetesDrFinalize.value?.commands
    return Array.isArray(commands) ? commands : []
  })
  
  const kubernetesDrFinalizeCommandSummary = computed(() => (
    kubernetesDrFinalizeCommands.value
      .filter((command) => command?.name)
      .slice(0, 3)
      .map((command) => command.name)
      .join(' / ')
  ))
  
  const kubernetesDrFinalizeWindowSummary = computed(() => {
    const startedAt = kubernetesDrFinalize.value?.startedAt || ''
    const completedAt = kubernetesDrFinalize.value?.completedAt || ''
    return [startedAt && `start=${startedAt}`, completedAt && `complete=${completedAt}`]
      .filter(Boolean)
      .join(' / ')
  })
  
  const kubernetesDrFinalizeOptionSummary = computed(() => {
    const finalize = kubernetesDrFinalize.value || {}
    return [
      `serverDryRun=${finalize.serverDryRunOnly ? 'yes' : 'no'}`,
      `backupDrill=${finalize.runBackupDrill ? 'yes' : 'no'}`,
      `restoreSmoke=${finalize.runRestoreSmoke ? 'yes' : 'no'}`,
      `evidenceRequest=${finalize.writeEvidenceRequest ? 'yes' : 'no'}`,
      `submitEvidence=${finalize.submitEvidence ? 'yes' : 'no'}`,
      `s3Smoke=${finalize.runS3ClientSmoke ? 'yes' : 'no'}`,
    ].join(' / ')
  })
  
  const iamRbacEvidence = computed(() => (
    dashboardReadiness.value.iamRbacEvidence || {}
  ))
  
  const iamRbacEvidenceCommands = computed(() => {
    const commands = iamRbacEvidence.value?.commands
    return Array.isArray(commands) ? commands : []
  })
  
  const iamRbacEvidenceSteps = computed(() => {
    const steps = iamRbacEvidence.value?.steps
    return Array.isArray(steps) ? steps : []
  })
  
  const iamRbacEvidenceGaps = computed(() => {
    const gaps = iamRbacEvidence.value?.gaps
    return Array.isArray(gaps) ? gaps : []
  })
  
  const iamRbacEvidenceCommandSummary = computed(() => (
    iamRbacEvidenceCommands.value
      .filter((command) => command?.name)
      .slice(0, 3)
      .map((command) => command.name)
      .join(' / ')
  ))
  
  const iamRbacEvidenceWindowSummary = computed(() => {
    const startedAt = iamRbacEvidence.value?.startedAt || ''
    const completedAt = iamRbacEvidence.value?.completedAt || ''
    return [startedAt && `start=${startedAt}`, completedAt && `complete=${completedAt}`]
      .filter(Boolean)
      .join(' / ')
  })
  
  const iamRbacEvidenceRunCommandSummary = computed(() => {
    const powerShell = iamRbacEvidence.value?.powerShellCommand ? 'PowerShell ready' : ''
    const gradle = iamRbacEvidence.value?.gradleCommand ? 'Gradle ready' : ''
    return [powerShell, gradle].filter(Boolean).join(' / ')
  })
  
  const securityEvidence = computed(() => (
    dashboardReadiness.value.securityEvidence || {}
  ))
  
  const securityEvidenceChecks = computed(() => {
    const checks = securityEvidence.value?.checks
    return Array.isArray(checks) ? checks : []
  })
  
  const securityEvidenceImageSummary = computed(() => {
    const imageSigning = securityEvidence.value?.imageSigning || {}
    const images = securityEvidence.value?.images || {}
    const backend = imageSigning.backendDigest || images.backendDigest || ''
    const frontend = imageSigning.frontendDigest || images.frontendDigest || ''
    const version = imageSigning.version || ''
    const parts = []
    if (version) {
      parts.push(`version ${version}`)
    }
    if (backend) {
      parts.push(`backend ${backend}`)
    }
    if (frontend) {
      parts.push(`frontend ${frontend}`)
    }
    return parts.join(' / ')
  })
  
  const securityEvidenceSignatureSummary = computed(() => {
    const imageSigning = securityEvidence.value?.imageSigning || {}
    if (!imageSigning.result) {
      return ''
    }
    return [
      `backend version=${imageSigning.backendVersionSignatureVerified ? 'yes' : 'no'}`,
      `backend sha=${imageSigning.backendShaSignatureVerified ? 'yes' : 'no'}`,
      `frontend version=${imageSigning.frontendVersionSignatureVerified ? 'yes' : 'no'}`,
      `frontend sha=${imageSigning.frontendShaSignatureVerified ? 'yes' : 'no'}`,
      imageSigning.signingMode && `mode=${imageSigning.signingMode}`,
    ].filter(Boolean).join(' / ')
  })
  
  const securityEvidenceContainerSummary = computed(() => {
    const container = securityEvidence.value?.containerSecurity || {}
    if (!container.result && !container.artifactName && !container.backendImage && !container.frontendImage) {
      return ''
    }
    const backendPackages = container.backendSbomPackageCount || 0
    const frontendPackages = container.frontendSbomPackageCount || 0
    const severity = container.severity || 'CRITICAL,HIGH'
    return [
      `scan ${severity}`,
      `ignore-unfixed ${container.ignoreUnfixed ? 'yes' : 'no'}`,
      `backend scan ${container.backendScanPassed ? 'pass' : 'pending'}`,
      `frontend scan ${container.frontendScanPassed ? 'pass' : 'pending'}`,
      `backend SBOM ${container.backendSbomValid ? 'valid' : 'pending'} (${backendPackages})`,
      `frontend SBOM ${container.frontendSbomValid ? 'valid' : 'pending'} (${frontendPackages})`,
    ].join(' / ')
  })
  
  const securityEvidenceSourceSummary = computed(() => {
    const source = securityEvidence.value?.source
    if (!source || typeof source !== 'object') {
      return ''
    }
    return Object.entries(source)
      .filter(([, value]) => value)
      .slice(0, 5)
      .map(([key, value]) => `${key}=${value}`)
      .join(' / ')
  })
  
  const securityEvidencePromotedSummary = computed(() => {
    const promoted = securityEvidence.value?.promoted
    if (!promoted || typeof promoted !== 'object') {
      return ''
    }
    return Object.entries(promoted)
      .filter(([, value]) => value)
      .slice(0, 5)
      .map(([key, value]) => `${key}=${value}`)
      .join(' / ')
  })
  
  const secretRotationEvidence = computed(() => (
    dashboardReadiness.value.secretRotationEvidence || {}
  ))
  
  const secretRotationEvidenceRefSummary = computed(() => {
    const refs = secretRotationEvidence.value?.evidenceRefs
    if (!refs || typeof refs !== 'object') {
      return ''
    }
    return Object.entries(refs)
      .filter(([, value]) => value)
      .slice(0, 4)
      .map(([key, value]) => `${key}=${value}`)
      .join(' / ')
  })
  
  const secretRotationWindowSummary = computed(() => {
    const window = secretRotationEvidence.value?.rotationWindow
    if (!window || typeof window !== 'object') {
      return ''
    }
    return Object.entries(window)
      .filter(([, value]) => value)
      .slice(0, 5)
      .map(([key, value]) => `${key}=${value}`)
      .join(' / ')
  })
  
  const secretRotationConfirmationSummary = computed(() => {
    const confirmations = secretRotationEvidence.value?.confirmations
    if (!confirmations || typeof confirmations !== 'object') {
      return ''
    }
    return Object.entries(confirmations)
      .filter(([, value]) => typeof value === 'boolean')
      .slice(0, 6)
      .map(([key, value]) => `${key}=${value ? 'yes' : 'no'}`)
      .join(' / ')
  })
  
  const secretRotationEvidenceRotations = computed(() => {
    const rotations = secretRotationEvidence.value?.rotations
    return Array.isArray(rotations) ? rotations : []
  })
  
  const secretRotationEvidenceChecks = computed(() => {
    const checks = secretRotationEvidence.value?.checks
    return Array.isArray(checks) ? checks : []
  })
  
  const commercialIntegrationEvidence = computed(() => (
    dashboardReadiness.value.commercialIntegrationEvidence || {}
  ))
  
  const commercialIntegrationAdapterSummary = computed(() => {
    const evidence = commercialIntegrationEvidence.value || {}
    const reviewed = evidence.paymentProviderAdapterReadinessReviewed ? 'yes' : 'no'
    const webhookCount = evidence.paymentProviderAdapterWebhookReadyProfileCount || 0
    const nativeCount = evidence.paymentProviderAdapterNativeReadyProfileCount || 0
    return `reviewed=${reviewed} / webhook-ready ${webhookCount} / native-ready ${nativeCount}`
  })
  
  const commercialIntegrationEvidenceChecks = computed(() => {
    const checks = commercialIntegrationEvidence.value?.checks
    return Array.isArray(checks) ? checks : []
  })
  
  const commercialApprovalEvidence = computed(() => (
    dashboardReadiness.value.commercialApprovalEvidence || {}
  ))
  
  const commercialApprovalEvidenceRefSummary = computed(() => {
    const refs = commercialApprovalEvidence.value?.evidenceRefs
    if (!refs || typeof refs !== 'object') {
      return ''
    }
    return Object.entries(refs)
      .filter(([, value]) => value)
      .slice(0, 5)
      .map(([key, value]) => `${key}=${value}`)
      .join(' / ')
  })
  
  const commercialApprovalConfirmationSummary = computed(() => {
    const confirmations = commercialApprovalEvidence.value?.confirmations
    if (!confirmations || typeof confirmations !== 'object') {
      return ''
    }
    return Object.entries(confirmations)
      .filter(([, value]) => typeof value === 'boolean')
      .slice(0, 6)
      .map(([key, value]) => `${key}=${value ? 'yes' : 'no'}`)
      .join(' / ')
  })
  
  const commercialApprovalEvidenceChecks = computed(() => {
    const checks = commercialApprovalEvidence.value?.checks
    return Array.isArray(checks) ? checks : []
  })
  
  const enterpriseAuthSmokeEvidence = computed(() => (
    dashboardReadiness.value.enterpriseAuthSmokeEvidence || {}
  ))
  
  const enterpriseAuthSmokeInputSummary = computed(() => {
    const inputs = enterpriseAuthSmokeEvidence.value?.inputs
    if (!inputs || typeof inputs !== 'object') {
      return ''
    }
    return Object.entries(inputs)
      .filter(([, value]) => typeof value === 'boolean')
      .slice(0, 6)
      .map(([key, value]) => `${key}=${value ? 'yes' : 'no'}`)
      .join(' / ')
  })
  
  const enterpriseAuthSmokeScopeOutSummary = computed(() => {
    const scopeOut = enterpriseAuthSmokeEvidence.value?.scopeOut
    if (!scopeOut || typeof scopeOut !== 'object') {
      return ''
    }
    if (scopeOut.accepted === 'true' || scopeOut.accepted === true) {
      return `${scopeOut.reference || 'approval ref missing'} / ${scopeOut.reason || 'reason missing'}`
    }
    return ''
  })
  
  const enterpriseAuthSmokeEvidenceChecks = computed(() => {
    const checks = enterpriseAuthSmokeEvidence.value?.checks
    return Array.isArray(checks) ? checks : []
  })
  
  const enterpriseAuthJitRollbackEvidence = computed(() => (
    dashboardReadiness.value.enterpriseAuthJitRollbackEvidence || {}
  ))
  
  const enterpriseAuthJitRollbackSmoke = computed(() => (
    enterpriseAuthJitRollbackEvidence.value?.enterpriseAuthSmokeSnapshot || {}
  ))
  
  const enterpriseAuthJitRollbackRefSummary = computed(() => {
    const refs = enterpriseAuthJitRollbackEvidence.value?.evidenceRefs
    if (!refs || typeof refs !== 'object') {
      return ''
    }
    return Object.entries(refs)
      .filter(([, value]) => typeof value === 'string' && value.length > 0)
      .slice(0, 6)
      .map(([key, value]) => `${key}=${value}`)
      .join(' / ')
  })
  
  const enterpriseAuthJitRollbackConfirmationSummary = computed(() => {
    const confirmations = enterpriseAuthJitRollbackEvidence.value?.confirmations
    if (!confirmations || typeof confirmations !== 'object') {
      return ''
    }
    return Object.entries(confirmations)
      .filter(([, value]) => typeof value === 'boolean')
      .slice(0, 8)
      .map(([key, value]) => `${key}=${value ? 'yes' : 'no'}`)
      .join(' / ')
  })
  
  const enterpriseAuthJitRollbackChecks = computed(() => {
    const checks = enterpriseAuthJitRollbackEvidence.value?.checks
    return Array.isArray(checks) ? checks : []
  })
  
  const dataFlowStoragePlan = computed(() => (
    dashboardReadiness.value.dataFlowStoragePlan || {}
  ))
  
  const dataFlowStoragePlanCandidateDecision = computed(() => (
    dataFlowStoragePlan.value?.candidateDecision || {}
  ))
  
  const dataFlowQueryPlanEvidence = computed(() => (
    dataFlowStoragePlan.value?.queryPlanEvidence || {}
  ))
  
  const dataFlowQueryPlanFailedChecks = computed(() => {
    const checks = dataFlowQueryPlanEvidence.value?.failedChecks
    return Array.isArray(checks) ? checks : []
  })
  
  const dataFlowStoragePlanChecks = computed(() => {
    const checks = dataFlowStoragePlan.value?.checks
    return Array.isArray(checks) ? checks : []
  })
  
  const dataFlowQueryRetentionBudget = computed(() => (
    dashboardReadiness.value.dataFlowQueryRetentionBudget || {}
  ))
  
  const dataFlowQueryRetentionBudgetObservedMaxSeconds = computed(() => Math.max(
    dataFlowQueryRetentionBudget.value?.detailedRetentionObservedSeconds || 0,
    dataFlowQueryRetentionBudget.value?.dailyRollupRetentionObservedSeconds || 0,
    dataFlowQueryRetentionBudget.value?.monthlyRollupRetentionObservedSeconds || 0,
  ))
  
  const dataFlowQueryRetentionBudgetConfirmationSummary = computed(() => {
    const confirmations = dataFlowQueryRetentionBudget.value?.confirmations
    if (!confirmations || typeof confirmations !== 'object') {
      return ''
    }
    return Object.entries(confirmations)
      .filter(([, value]) => typeof value === 'boolean')
      .slice(0, 8)
      .map(([key, value]) => `${key}=${value ? 'yes' : 'no'}`)
      .join(' / ')
  })
  
  const dataFlowQueryRetentionBudgetChecks = computed(() => {
    const checks = dataFlowQueryRetentionBudget.value?.topFailedChecks
    return Array.isArray(checks) ? checks : []
  })
  
  const dataFlowStorageTransitionRunbook = computed(() => (
    dashboardReadiness.value.dataFlowStorageTransitionRunbook || {}
  ))
  
  const dataFlowStorageTransitionRunbookConfirmationSummary = computed(() => {
    const confirmations = dataFlowStorageTransitionRunbook.value?.confirmations
    if (!confirmations || typeof confirmations !== 'object') {
      return ''
    }
    return Object.entries(confirmations)
      .filter(([, value]) => typeof value === 'boolean')
      .slice(0, 8)
      .map(([key, value]) => `${key}=${value ? 'yes' : 'no'}`)
      .join(' / ')
  })
  
  const dataFlowStorageTransitionRunbookChecks = computed(() => {
    const checks = dataFlowStorageTransitionRunbook.value?.topFailedChecks
    return Array.isArray(checks) ? checks : []
  })
  
  const storageBackendTelemetryEvidence = computed(() => (
    dashboardReadiness.value.storageBackendTelemetryEvidence || {}
  ))
  
  const monitoringThresholdEvidence = computed(() => (
    dashboardReadiness.value.monitoringThresholdEvidence || {}
  ))
  
  const monitoringThresholdEvidenceRefSummary = computed(() => {
    const refs = monitoringThresholdEvidence.value?.evidenceRefs
    if (!refs || typeof refs !== 'object') {
      return ''
    }
    return Object.entries(refs)
      .filter(([, value]) => value)
      .slice(0, 5)
      .map(([key, value]) => `${key}=${value}`)
      .join(' / ')
  })
  
  const monitoringThresholdReviewWindowSummary = computed(() => {
    const reviewWindow = monitoringThresholdEvidence.value?.reviewWindow
    if (!reviewWindow || typeof reviewWindow !== 'object') {
      return ''
    }
    return Object.entries(reviewWindow)
      .filter(([, value]) => value)
      .slice(0, 5)
      .map(([key, value]) => `${key}=${value}`)
      .join(' / ')
  })
  
  const monitoringThresholdRouteSummary = computed(() => {
    const routes = monitoringThresholdEvidence.value?.routes
    return Array.isArray(routes) ? routes.filter(Boolean).slice(0, 5).join(' / ') : ''
  })
  
  const monitoringThresholdMissingAlertSummary = computed(() => {
    const missingAlerts = monitoringThresholdEvidence.value?.missingAlerts
    return Array.isArray(missingAlerts) ? missingAlerts.filter(Boolean).slice(0, 5).join(' / ') : ''
  })
  
  const monitoringThresholdConfirmationSummary = computed(() => {
    const confirmations = monitoringThresholdEvidence.value?.confirmations
    if (!confirmations || typeof confirmations !== 'object') {
      return ''
    }
    return Object.entries(confirmations)
      .filter(([, value]) => typeof value === 'boolean')
      .slice(0, 6)
      .map(([key, value]) => `${key}=${value ? 'yes' : 'no'}`)
      .join(' / ')
  })
  
  const monitoringThresholdEvidenceChecks = computed(() => {
    const checks = monitoringThresholdEvidence.value?.checks
    return Array.isArray(checks) ? checks : []
  })
  
  function summarizeReadinessObject(values, limit = 6, booleanLabels = false) {
    if (!values || typeof values !== 'object') {
      return ''
    }
    return Object.entries(values)
      .filter(([, value]) => value !== null && value !== undefined && value !== '')
      .slice(0, limit)
      .map(([key, value]) => {
        if (booleanLabels && typeof value === 'boolean') {
          return `${key}=${value ? 'yes' : 'no'}`
        }
        return `${key}=${value}`
      })
      .join(' / ')
  }
  
  const clusterNetworkAccessReviewEvidence = computed(() => (
    dashboardReadiness.value.clusterNetworkAccessReviewEvidence || {}
  ))
  
  const clusterNetworkAccessReviewWindowSummary = computed(() => (
    summarizeReadinessObject(clusterNetworkAccessReviewEvidence.value?.reviewWindow, 5)
  ))
  
  const clusterNetworkAccessReviewEvidenceRefSummary = computed(() => (
    summarizeReadinessObject(clusterNetworkAccessReviewEvidence.value?.evidence, 7)
  ))
  
  const clusterNetworkAccessReviewStaticSummary = computed(() => (
    summarizeReadinessObject(clusterNetworkAccessReviewEvidence.value?.staticSnapshot, 8)
  ))
  
  const clusterNetworkAccessReviewConfirmationSummary = computed(() => (
    summarizeReadinessObject(clusterNetworkAccessReviewEvidence.value?.confirmations, 8, true)
  ))
  
  const clusterNetworkAccessReviewChecks = computed(() => {
    const checks = clusterNetworkAccessReviewEvidence.value?.checks
    return Array.isArray(checks) ? checks : []
  })
  
  const helmValuesHardeningEvidence = computed(() => (
    dashboardReadiness.value.helmValuesHardeningEvidence || {}
  ))
  
  const helmValuesHardeningWindowSummary = computed(() => (
    summarizeReadinessObject(helmValuesHardeningEvidence.value?.reviewWindow, 5)
  ))
  
  const helmValuesHardeningEvidenceRefSummary = computed(() => (
    summarizeReadinessObject(helmValuesHardeningEvidence.value?.evidence, 6)
  ))
  
  const helmValuesHardeningStaticSummary = computed(() => (
    summarizeReadinessObject(helmValuesHardeningEvidence.value?.staticSnapshot, 8)
  ))
  
  const helmValuesHardeningConfirmationSummary = computed(() => (
    summarizeReadinessObject(helmValuesHardeningEvidence.value?.confirmations, 8, true)
  ))
  
  const helmValuesHardeningChecks = computed(() => {
    const checks = helmValuesHardeningEvidence.value?.checks
    return Array.isArray(checks) ? checks : []
  })
  const supportEscalationHandoffEvidence = computed(() => (
    dashboardReadiness.value.supportEscalationHandoffEvidence || {}
  ))
  
  const supportEscalationHandoffReviewWindowSummary = computed(() => {
    const reviewWindow = supportEscalationHandoffEvidence.value?.reviewWindow
    if (!reviewWindow || typeof reviewWindow !== 'object') {
      return ''
    }
    return Object.entries(reviewWindow)
      .filter(([, value]) => value)
      .slice(0, 5)
      .map(([key, value]) => `${key}=${value}`)
      .join(' / ')
  })
  
  const supportEscalationHandoffEvidenceRefSummary = computed(() => {
    const refs = supportEscalationHandoffEvidence.value?.evidence
    if (!refs || typeof refs !== 'object') {
      return ''
    }
    return Object.entries(refs)
      .filter(([, value]) => value)
      .slice(0, 6)
      .map(([key, value]) => `${key}=${value}`)
      .join(' / ')
  })
  
  const supportEscalationHandoffDocumentSummary = computed(() => {
    const docs = supportEscalationHandoffEvidence.value?.documentSnapshot
    if (!docs || typeof docs !== 'object') {
      return ''
    }
    return Object.entries(docs)
      .filter(([, value]) => typeof value === 'boolean')
      .slice(0, 7)
      .map(([key, value]) => `${key}=${value ? 'yes' : 'no'}`)
      .join(' / ')
  })
  
  const supportEscalationHandoffConfirmationSummary = computed(() => {
    const confirmations = supportEscalationHandoffEvidence.value?.confirmations
    if (!confirmations || typeof confirmations !== 'object') {
      return ''
    }
    return Object.entries(confirmations)
      .filter(([, value]) => typeof value === 'boolean')
      .slice(0, 8)
      .map(([key, value]) => `${key}=${value ? 'yes' : 'no'}`)
      .join(' / ')
  })
  
  const supportEscalationHandoffChecks = computed(() => {
    const checks = supportEscalationHandoffEvidence.value?.checks
    return Array.isArray(checks) ? checks : []
  })
  
  const minioBucketCorsVerification = computed(() => (
    dashboardReadiness.value.minioBucketCorsVerification || {}
  ))
  
  const minioBucketCorsChecks = computed(() => {
    const checks = minioBucketCorsVerification.value?.checks
    return Array.isArray(checks) ? checks : []
  })
  
  const minioBucketCorsExposeSummary = computed(() => {
    const exposeHeaders = minioBucketCorsVerification.value?.exposeHeaders
    return Array.isArray(exposeHeaders) ? exposeHeaders.slice(0, 6).join(' / ') : ''
  })
  
  const minioBucketCorsAllowedHeadersSummary = computed(() => {
    const allowedHeaders = minioBucketCorsVerification.value?.allowedHeaders
    return Array.isArray(allowedHeaders) ? allowedHeaders.slice(0, 6).join(' / ') : ''
  })
  
  const minioBucketCorsMaxAgeSummary = computed(() => {
    const maxAgeSeconds = minioBucketCorsVerification.value?.maxAgeSeconds
    return Array.isArray(maxAgeSeconds) ? maxAgeSeconds.slice(0, 6).join(' / ') : ''
  })
  
  const minioBucketCorsOperatorCommands = computed(() => {
    const commands = minioBucketCorsVerification.value?.operatorCommands || {}
    return [
      { name: 'collectAndVerify', label: 'Collect Verify', command: commands.collectAndVerify },
      { name: 'collectWithMc', label: 'Collect with mc', command: commands.collectWithMc },
      { name: 'verifyFromFile', label: 'Verify File', command: commands.verifyFromFile },
    ].filter((command) => command.command)
  })
  
  const operationsReadinessConvergence = computed(() => (
    dashboardReadiness.value.operationsReadinessConvergence || {}
  ))
  
  const operationsReadinessConvergenceBottleneck = computed(() => (
    operationsReadinessConvergence.value?.currentBottleneck || {}
  ))
  
  const operationsReadinessConvergenceBottleneckDispatchUrls = computed(() => (
    convergenceCommandDispatchUrls(operationsReadinessConvergenceBottleneck.value)
  ))
  
  const operationsReadinessConvergenceDependencyNotes = computed(() => {
    const notes = Array.isArray(operationsReadinessConvergence.value?.handoffBrowserDispatchDependencyNotes)
      ? operationsReadinessConvergence.value.handoffBrowserDispatchDependencyNotes
      : []
    const bottleneckNote = operationsReadinessConvergenceBottleneck.value?.note || ''
    return notes
      .filter((note) => typeof note === 'string' && note.trim())
      .filter((note) => !bottleneckNote.includes(note))
  })
  
  const operationsReadinessConvergenceSecurityFinalizerHintSummary = computed(() => (
    formatSecurityFinalizerRunIdHintSummary(operationsReadinessConvergence.value?.handoffSecurityEvidenceFinalizerRunIdInputHints)
  ))
  
  const operationsReadinessConvergenceReadinessSummary = computed(() => {
    const convergence = operationsReadinessConvergence.value || {}
    const summary = convergence.readinessSummary || ''
    const counts = formatOperationsReadinessCounts(convergence)
    if (!summary && !counts) return ''
    return `Readiness ${summary || 'summary unavailable'}${counts ? ` / ${counts}` : ''}`
  })
  
  const operationsReadinessConvergenceHandoffFreshness = computed(() => {
    const convergence = operationsReadinessConvergence.value || {}
    if (!convergence.handoffStale && !convergence.handoffTimestamp && !convergence.readinessTimestamp) {
      return ''
    }
    const status = convergence.handoffStale ? 'stale' : 'current'
    const handoff = convergence.handoffTimestamp || 'unknown'
    const readiness = convergence.readinessTimestamp || 'unknown'
    return `Handoff freshness ${status} / handoff ${handoff} / readiness ${readiness}`
  })
  
  const operationsReadinessConvergenceRunIdQuerySummary = computed(() => {
    const convergence = operationsReadinessConvergence.value || {}
    const mode = convergence.handoffWorkflowRunIdPlanQueryMode || ''
    const executed = Boolean(convergence.handoffWorkflowRunIdPlanQueryExecuted)
    const executedCount = Number(convergence.handoffWorkflowRunIdPlanQueryExecutedCount || 0)
    const queried = Number(convergence.handoffWorkflowRunIdPlanQueryWorkflowCount || 0)
    const succeeded = Number(convergence.handoffWorkflowRunIdPlanQuerySucceededCount || 0)
    const errors = Number(convergence.handoffWorkflowRunIdPlanQueryErrorCount || 0)
    const candidates = Number(convergence.handoffWorkflowRunIdPlanCandidateCount || 0)
    if (!mode && !executed && executedCount === 0 && queried === 0 && succeeded === 0 && errors === 0 && candidates === 0) return ''
    const auth = convergence.handoffWorkflowRunIdPlanGithubApiUnauthenticated ? 'unauthenticated' : 'authenticated'
    const execution = executed ? `executed ${executedCount} of ${queried}` : 'not executed'
    return `Run-id query ${mode || 'unknown'} / ${execution} / ${succeeded} of ${queried} rows OK / errors ${errors} / candidates ${candidates} / ${auth}`
  })
  
  const operationsReadinessConvergenceOperatorInputNonReadyActions = computed(() => {
    const actions = operationsReadinessConvergence.value?.handoffOperatorInputValuesCheckNonReadyActionSummaries
    return Array.isArray(actions) ? actions : []
  })
  
  const operationsReadinessConvergenceOperatorInputProfileSummary = computed(() => {
    const convergence = operationsReadinessConvergence.value || {}
    const exists = Boolean(convergence.handoffOperatorInputValuesProfileExists)
    const result = convergence.handoffOperatorInputValuesProfileResult || ''
    const defaultsUsed = Boolean(convergence.handoffOperatorInputValuesProfileDefaultsUsed)
    const defaultsSkipped = Boolean(convergence.handoffOperatorInputValuesProfileDefaultsSkipped)
    const skipReason = convergence.handoffOperatorInputValuesProfileDefaultsSkipReason || ''
    const defaultValueCount = Number(convergence.handoffOperatorInputValuesProfileDefaultValueCount || 0)
    const filledValueCount = Number(convergence.handoffOperatorInputValuesProfileFilledValueCount || 0)
    const blankValueCount = Number(convergence.handoffOperatorInputValuesProfileBlankValueCount || 0)
    if (!exists && !result && !defaultsUsed && !defaultsSkipped && !skipReason && defaultValueCount === 0 && filledValueCount === 0 && blankValueCount === 0) return ''
    const state = exists ? (result || 'available') : (result || 'missing')
    const reasonText = skipReason ? ` / reason ${skipReason}` : ''
    return `Values profile ${state} / defaults used ${defaultsUsed ? 'yes' : 'no'} / defaults skipped ${defaultsSkipped ? 'yes' : 'no'} / default values ${defaultValueCount} / filled ${filledValueCount} / blank ${blankValueCount}${reasonText}`
  })
  const operationsReadinessConvergenceOperatorInputSummary = computed(() => {
    const convergence = operationsReadinessConvergence.value || {}
    const result = convergence.handoffOperatorInputValuesCheckResult || ''
    const valueCount = Number(convergence.handoffOperatorInputValuesCheckValueCount || 0)
    const readyValueCount = Number(convergence.handoffOperatorInputValuesCheckReadyValueCount || 0)
    const missingValueCount = Number(convergence.handoffOperatorInputValuesCheckMissingValueCount || 0)
    const unsafeValueCount = Number(convergence.handoffOperatorInputValuesCheckUnsafeValueCount || 0)
    const invalidValueCount = Number(convergence.handoffOperatorInputValuesCheckInvalidValueCount || 0)
    const valueReadyActionCount = Number(convergence.handoffOperatorInputValuesCheckValueReadyActionCount || 0)
    const nonReadyActionCount = Number(convergence.handoffOperatorInputValuesCheckNonReadyActionCount || 0)
    const orders = Array.isArray(convergence.handoffOperatorInputValuesCheckNonReadyActionOrders) ? convergence.handoffOperatorInputValuesCheckNonReadyActionOrders : []
    if (!result && valueCount === 0 && readyValueCount === 0 && missingValueCount === 0 && unsafeValueCount === 0 && invalidValueCount === 0 && valueReadyActionCount === 0 && nonReadyActionCount === 0 && orders.length === 0) return ''
    const orderText = orders.length > 0 ? orders.join(', ') : 'none'
    return `Operator inputs ${result || 'unknown'} / values ${readyValueCount}/${valueCount} ready / missing ${missingValueCount} / unsafe ${unsafeValueCount} / invalid ${invalidValueCount} / value-ready actions ${valueReadyActionCount} / non-ready actions ${nonReadyActionCount} (${orderText})`
  })
  const operationsReadinessConvergenceRequiredSecretsSummary = computed(() => {
    const convergence = operationsReadinessConvergence.value || {}
    const secrets = Array.isArray(convergence.handoffRequiredGitHubSecrets) ? convergence.handoffRequiredGitHubSecrets : []
    const summaries = Array.isArray(convergence.handoffRequiredGitHubSecretSummaries) ? convergence.handoffRequiredGitHubSecretSummaries : []
    const count = Number(convergence.handoffRequiredGitHubSecretCount || secrets.length || 0)
    if (count === 0 && secrets.length === 0 && summaries.length === 0) return ''
    const secretText = secrets.length > 0 ? secrets.join(', ') : 'none'
    const inputFreeSummaries = summaries.filter((summary) => Number(summary?.inputFreeBlockedActionCount || 0) > 0)
    const inputFreeText = inputFreeSummaries.length > 0
      ? inputFreeSummaries.map((summary) => {
        const orders = Array.isArray(summary?.inputFreeBlockedActionOrders) ? summary.inputFreeBlockedActionOrders : []
        const orderText = orders.length > 0 ? orders.join(', ') : 'none'
        return `${summary?.secretName || 'unknown'} actions ${orderText}`
      }).join('; ')
      : 'none'
    return `Handoff required GitHub secrets ${count} (${secretText}) / input-free blockers ${inputFreeText}`
  })
  
  const operationsReadinessConvergenceInputFreeReviewSummary = computed(() => {
    const convergence = operationsReadinessConvergence.value || {}
    const exists = Boolean(convergence.handoffInputFreeBlockedReviewReportExists)
    const result = convergence.handoffInputFreeBlockedReviewReportResult || ''
    const selected = Number(convergence.handoffInputFreeBlockedReviewReportSelectedActionCount || 0)
    const blocked = Number(convergence.handoffInputFreeBlockedReviewReportBlockedCount || 0)
    const failed = Number(convergence.handoffInputFreeBlockedReviewReportFailedCount || 0)
    const executed = Number(convergence.handoffInputFreeBlockedReviewReportExecutedCount || 0)
    const orders = Array.isArray(convergence.handoffInputFreeBlockedReviewReportActionOrders) ? convergence.handoffInputFreeBlockedReviewReportActionOrders : []
    if (!exists && !result && selected === 0 && blocked === 0 && failed === 0 && executed === 0 && orders.length === 0) return ''
    const freshness = convergence.handoffInputFreeBlockedReviewReportStale ? 'stale' : 'fresh'
    const scope = convergence.handoffInputFreeBlockedReviewReportScopeMismatch ? 'scope mismatch' : 'scope ok'
    const orderText = orders.length > 0 ? orders.join(', ') : 'none'
    return `Input-free review ${exists ? result || 'available' : 'missing'} / actions ${selected} (${orderText}) / blocked ${blocked} / failed ${failed} / executed ${executed} / ${freshness} / ${scope}`
  })
  const operationsReadinessConvergenceCommands = computed(() => {
    const commands = Array.isArray(operationsReadinessConvergence.value?.recommendedCommands)
      ? operationsReadinessConvergence.value.recommendedCommands
      : []
    const postDispatchCommands = Array.isArray(operationsReadinessConvergence.value?.handoffPostDispatchCommands)
      ? operationsReadinessConvergence.value.handoffPostDispatchCommands
      : []
    const baseCount = commands.length
    const normalizedPostDispatchCommands = postDispatchCommands
      .filter((command) => command && (command.name || command.command || command.note))
      .map((command, index) => ({
        order: baseCount + index + 1,
        name: `Post-dispatch: ${command.name || 'Handoff command'}`,
        command: command.command || '',
        reason: 'Continue after browser dispatch and workflow run id collection.',
        note: command.note || '',
        dispatchUrls: [],
      }))
    return [...commands, ...normalizedPostDispatchCommands]
  })
  
  function convergenceCommandDispatchUrls(command) {
    const urls = command?.dispatchUrls
    return Array.isArray(urls)
      ? urls.filter((url) => typeof url === 'string' && url.trim().length > 0)
      : []
  }
  
  const kubernetesOperationsReportSync = computed(() => (
    dashboardReadiness.value.kubernetesOperationsReportSync || {}
  ))
  
  const kubernetesOperationsReportSyncChecks = computed(() => {
    const checks = kubernetesOperationsReportSync.value?.checks
    return Array.isArray(checks) ? checks : []
  })
  
  function hasReadinessRemediation(item) {
    return Boolean(
      item?.remediationCommand
      || item?.remediationWorkflow
      || item?.remediationWorkflowCommand
      || item?.remediationNote
      || item?.evidencePath
    )
  }
  
  function evidencePlanActionCommand(action) {
    return action?.recommendedCommand || action?.workflowCommand || action?.localCommand || action?.command || ''
  }
  
  function formatEvidencePlanActionMeta(action) {
    const inputs = Array.isArray(action?.operatorInputs) && action.operatorInputs.length > 0
      ? `inputs ${action.operatorInputs.join(', ')}`
      : 'inputs none'
    const approval = action?.requiresOperatorApproval ? 'approval required' : 'approval not flagged'
    const kubeconfig = action?.requiresKubeconfigSecret ? 'kubeconfig required' : 'kubeconfig not detected'
    const detail = action?.currentDetail ? ' / ' + action.currentDetail : ''
    return [action?.category || 'operations', inputs, approval, kubeconfig].join(' / ') + detail
  }
  
  function formatEvidenceInvocationActionMeta(action) {
    const unresolved = Array.isArray(action?.unresolvedPlaceholders) && action.unresolvedPlaceholders.length > 0
      ? `unresolved ${action.unresolvedPlaceholders.join(', ')}`
      : 'unresolved none'
    const invalid = Array.isArray(action?.invalidPlaceholders) && action.invalidPlaceholders.length > 0
      ? `invalid ${action.invalidPlaceholders.join(', ')}`
      : 'invalid none'
    const approval = action?.requiresOperatorApproval ? 'approval required' : 'approval not flagged'
    const kubeconfig = action?.requiresKubeconfigSecret ? 'kubeconfig required' : 'kubeconfig not detected'
    return `${action?.category || 'operations'} / ${action?.commandMode || 'command'} / ${unresolved} / ${invalid} / ${approval} / ${kubeconfig}`
  }
  
  function formatInvocationBlockReasons(action) {
    const reasons = Array.isArray(action?.blockReasons) ? action.blockReasons : []
    return reasons.length > 0 ? `Blocked: ${reasons.join(', ')}` : ''
  }
  
  function formatInvocationUnblockConfirmationMeta() {
    const needs = []
    if (operationsInvocationUnblockPlan.value?.needsKubeconfigSecretConfirmation) {
      needs.push('kubeconfig secret confirmation')
    }
    if (operationsInvocationUnblockPlan.value?.needsOperatorApprovalConfirmation) {
      needs.push('operator approval')
    }
    if (operationsInvocationUnblockPlan.value?.decisionRule) {
      needs.push(operationsInvocationUnblockPlan.value.decisionRule)
    }
    return needs.join(' / ')
  }
  
  function formatInvocationUnblockOrderList(orders) {
    if (!Array.isArray(orders) || orders.length === 0) {
      return 'none'
    }
    const suffix = orders.length > 8 ? ', ...' : ''
    return `${orders.slice(0, 8).join(', ')}${suffix}`
  }
  
  function formatInvocationUnblockConfirmationGroup(group) {
    const orders = formatInvocationUnblockOrderList(group?.actionOrders)
    const flag = group?.flag || 'confirmation flag'
    const count = Number(group?.actionCount || 0)
    return `${count} actions / orders ${orders} / ${flag}`
  }
  
  function formatInvocationUnblockRequiredInputGroup(group) {
    const orders = formatInvocationUnblockOrderList(group?.actionOrders)
    const workflows = Array.isArray(group?.workflowInputs) && group.workflowInputs.length > 0
      ? `workflow inputs ${group.workflowInputs.join(', ')}`
      : 'workflow inputs unknown'
    const ambiguous = group?.ambiguousRepeatedPlaceholder ? 'ambiguous repeated placeholder' : 'single value'
    const count = Number(group?.actionCount || 0)
    return `${count} actions / orders ${orders} / ${workflows} / ${ambiguous}`
  }
  
  function formatInvocationUnblockActionMeta(action) {
    const approval = action?.needsOperatorApprovalConfirmation ? 'approval required' : 'approval not flagged'
    const kubeconfig = action?.needsKubeconfigSecretConfirmation ? 'kubeconfig required' : 'kubeconfig not detected'
    const ambiguous = action?.ambiguousRepeatedPlaceholders ? 'ambiguous placeholders' : 'placeholders mapped'
    const invalid = Array.isArray(action?.invalidPlaceholders) && action.invalidPlaceholders.length > 0
      ? `invalid ${action.invalidPlaceholders.join(', ')}`
      : 'invalid none'
    return `${action?.category || 'operations'} / ${approval} / ${kubeconfig} / ${ambiguous} / ${invalid}`
  }
  
  function formatInvocationUnblockInputs(action) {
    const inputs = Array.isArray(action?.requiredInputs) ? action.requiredInputs : []
    if (inputs.length === 0) {
      const reasons = Array.isArray(action?.blockReasons) ? action.blockReasons : []
      return reasons.length > 0 ? `Blocked: ${reasons.join(', ')}` : ''
    }
    return `Inputs: ${inputs.map((input) => `${input.parameter || input.placeholder}=${input.valueTemplate || '<value>'}`).join(', ')}`
  }
  
  function formatDispatchPreflightSecrets() {
    const secrets = Array.isArray(operationsDispatchPreflight.value?.requiredGitHubSecrets)
      ? operationsDispatchPreflight.value.requiredGitHubSecrets
      : []
    return secrets.length > 0 ? `Secrets: ${secrets.join(', ')}` : ''
  }
  
  function formatDispatchPreflightInputMeta(input) {
    const action = input?.actionOrder ? `action ${input.actionOrder}` : 'action unknown'
    const placeholder = input?.placeholder || 'placeholder unknown'
    const preview = input?.valuePreview ? `value ${input.valuePreview}` : 'value required'
    const ambiguous = input?.ambiguousRepeatedPlaceholder ? 'ambiguous repeated placeholder' : 'single placeholder'
    const safety = input?.safeValue === false ? 'unsafe value' : 'safe value'
    const validity = input?.validValue === false ? 'invalid shape' : 'valid shape'
    const workflowInputs = Array.isArray(input?.workflowInputs) && input.workflowInputs.length > 0
      ? `workflow inputs ${input.workflowInputs.join(', ')}`
      : 'workflow inputs unknown'
    return `${action} / ${placeholder} / ${workflowInputs} / ${preview} / ${ambiguous} / ${safety} / ${validity}`
  }
  
  function formatDispatchPreflightTemplateMeta(template) {
    const workflow = template?.workflow || 'local command'
    const ready = template?.readyToDispatch ? 'ready' : 'blocked'
    const missing = Number(template?.missingInputCount || 0)
    const unsafe = Number(template?.unsafeInputCount || 0)
    const invalid = Number(template?.invalidInputCount || 0)
    const ambiguous = Number(template?.ambiguousInputCount || 0)
    const secrets = Array.isArray(template?.requiredSecrets) && template.requiredSecrets.length > 0
      ? `secrets ${template.requiredSecrets.join(', ')}`
      : 'secrets none'
    const checklist = Array.isArray(template?.operatorChecklist) && template.operatorChecklist.length > 0
      ? `${template.operatorChecklist.length} checklist items`
      : 'no checklist items'
    const inputNames = Array.isArray(template?.workflowInputNames) && template.workflowInputNames.length > 0
      ? template.workflowInputNames
      : (Array.isArray(template?.inputs) ? template.inputs : [])
        .flatMap((input) => (Array.isArray(input?.workflowInputs) ? input.workflowInputs : []))
    const uniqueInputNames = Array.from(new Set(inputNames)).slice(0, 8)
    const workflowInputSummary = uniqueInputNames.length > 0
      ? `workflow inputs ${uniqueInputNames.join(', ')}${inputNames.length > uniqueInputNames.length ? ', ...' : ''}`
      : 'workflow inputs unknown'
    const missingParameters = Array.isArray(template?.missingInputParameters) && template.missingInputParameters.length > 0
      ? `missing ${template.missingInputParameters.join(', ')}`
      : 'missing none'
    const dispatch = template?.dispatchUrl ? `dispatch ${template.dispatchUrl}` : 'dispatch URL none'
    return `${workflow} / ${ready} / ${missing} missing inputs / ${unsafe} unsafe / ${invalid} invalid / ${ambiguous} ambiguous / ${missingParameters} / ${workflowInputSummary} / ${secrets} / ${checklist} / ${dispatch}`
  }
  
  function formatDispatchPreflightWorkflowMeta(workflow) {
    const secrets = Array.isArray(workflow?.requiredSecrets) && workflow.requiredSecrets.length > 0
      ? `secrets ${workflow.requiredSecrets.join(', ')}`
      : 'secrets none'
    const action = workflow?.actionOrder ? `action ${workflow.actionOrder}` : 'action unknown'
    const dispatch = workflow?.dispatchUrl ? `dispatch ${workflow.dispatchUrl}` : 'dispatch URL none'
    return `${action} / ${secrets} / ${dispatch}`
  }
  
  function formatWorkflowRunIdMeta(workflow) {
    const recommended = workflow?.recommendedRunId ? `recommended ${workflow.recommendedRunId}` : 'no successful run'
    const candidates = Number(workflow?.candidateCount || 0)
    const branch = operationsWorkflowRunIdPlan.value?.branch || 'branch unknown'
    const actionOrders = Array.isArray(workflow?.actionOrders) && workflow.actionOrders.length > 0
      ? `actions ${workflow.actionOrders.slice(0, 8).join(', ')}${workflow.actionOrders.length > 8 ? ', ...' : ''}`
      : (workflow?.primaryActionOrder ? `action ${workflow.primaryActionOrder}` : 'actions unknown')
    const actionStatus = Array.isArray(workflow?.actionStatuses) && workflow.actionStatuses.length > 0
      ? `statuses ${workflow.actionStatuses.join(', ')}`
      : (workflow?.primaryActionStatus || 'status unknown')
    return `${workflow?.group || 'operations'} / ${actionOrders} / ${actionStatus} / ${branch} / ${candidates} candidates / ${recommended}`
  }
  
  function formatArtifactCollectionMeta(artifact) {
    const group = artifact?.group || ''
    const required = artifact?.requiredForReadiness ? 'required' : (group.endsWith('-source') ? 'source' : 'optional')
    const runId = artifact?.runId ? `run ${artifact.runId}` : 'run id missing'
    const workflow = artifact?.workflow || 'workflow unknown'
    return `${workflow} / ${required} / ${runId}`
  }
  
  function formatArtifactCollectionSecurityInputMeta(input) {
    const workflow = input?.workflow || 'workflow unknown'
    const parameter = input?.runIdParameter ? `input ${input.runIdParameter}` : 'input unknown'
    const runId = input?.runId ? `run ${input.runId}` : 'run id missing'
    const source = input?.sourceArtifactSelected ? 'source selected' : 'source not selected'
    return `${workflow} / ${parameter} / ${runId} / ${source}`
  }
  
  function formatArtifactImportEntryMeta(entry) {
    const file = entry?.fileName || 'file unknown'
    const detail = entry?.detail || 'detail unavailable'
    const destination = entry?.destinationPath ? `dest ${entry.destinationPath}` : 'not promoted'
    return `${file} / ${detail} / ${destination}`
  }
  
  function formatDataFlowQueryPlanFailedCheckMeta(check) {
    const query = check?.queryPath || check?.table || 'query path unknown'
    const expected = check?.expectedIndex ? `expected ${check.expectedIndex}` : 'expected index unknown'
    const usage = check?.usesExpectedIndex ? 'uses expected index' : 'expected index missing'
    return `${query} / ${expected} / ${usage}`
  }
  
  function formatReadinessFinalizeCommandMeta(command) {
    const script = command?.script || 'script unknown'
    const args = Array.isArray(command?.arguments) ? command.arguments.length : 0
    const shell = operationsReadinessFinalize.value?.powerShellCommand || 'shell unknown'
    return `${script} / ${args} args / ${shell}`
  }
  
  function formatReadinessFinalizeStepMeta(step) {
    const exitCode = Number(step?.exitCode || 0)
    const script = step?.script || 'script unknown'
    return `${script} / exit ${exitCode}`
  }
  
  function formatEvidenceHandoffStageState(stage) {
    if (stage?.ready) return 'ready'
    if (stage?.exists) return 'needs action'
    return 'missing'
  }
  
  function formatEvidenceHandoffStageMeta(stage) {
    const summary = stage?.summary || 'summary unavailable'
    const result = stage?.result || 'unknown'
    const note = stage?.note ? ` / ${stage.note}` : ''
    return `${result} / ${summary}${note}`
  }
  
  function formatEvidenceHandoffActionOrders(orders) {
    if (!Array.isArray(orders) || orders.length === 0) {
      return 'none'
    }
    const suffix = orders.length > 8 ? ', ...' : ''
    return `${orders.slice(0, 8).join(', ')}${suffix}`
  }
  
  function formatOperatorInputValueActionMeta(action) {
    const counts = [
      `values ${Number(action?.readyValueCount || 0)}/${Number(action?.valueCount || 0)} ready`,
      `missing ${Number(action?.missingValueCount || 0)}`,
      `unsafe ${Number(action?.unsafeValueCount || 0)}`,
      `invalid ${Number(action?.invalidValueCount || 0)}`,
    ]
    const workflow = action?.workflow ? `workflow ${action.workflow}` : ''
    const keys = Array.isArray(action?.nonReadyValueKeys) && action.nonReadyValueKeys.length > 0
      ? `keys ${action.nonReadyValueKeys.slice(0, 6).join(', ')}${action.nonReadyValueKeys.length > 6 ? ', ...' : ''}`
      : ''
    return [action?.status || 'action-required', ...counts, workflow, keys]
      .filter(Boolean)
      .join(' / ')
  }
  function formatEvidenceHandoffDispatchWorkflowMeta(workflow) {
    const name = workflow?.name || workflow?.category || 'action detail unavailable'
    const inputs = Number(workflow?.missingInputCount || 0)
    const unsafe = Number(workflow?.unsafeInputCount || 0)
    const invalid = Number(workflow?.invalidInputCount || 0)
    const workflowInputs = Array.isArray(workflow?.workflowInputNames) && workflow.workflowInputNames.length > 0
      ? workflow.workflowInputNames.slice(0, 4).join(', ')
      : 'none'
    const dispatchUrl = workflow?.dispatchUrl || 'none'
    const secrets = Array.isArray(workflow?.requiredSecrets) && workflow.requiredSecrets.length > 0
      ? workflow.requiredSecrets.slice(0, 3).join(', ')
      : 'none'
    return `${name} / missing ${inputs} / unsafe ${unsafe} / invalid ${invalid} / inputs ${workflowInputs} / secrets ${secrets} / dispatchUrl ${dispatchUrl}`
  }
  function formatEvidenceHandoffBrowserChecklistMeta(item) {
    const runId = item?.runIdParameter || 'run id parameter unknown'
    const artifact = item?.artifactName || 'artifact name pending'
    const runList = item?.runListJsonPath || 'run-list JSON path pending'
    const steps = Array.isArray(item?.steps) ? item.steps.length : 0
    const inputs = Array.isArray(item?.workflowInputNames) && item.workflowInputNames.length > 0
      ? item.workflowInputNames.slice(0, 4).join(', ')
      : 'none'
    const finalizerMissing = Array.isArray(item?.securityFinalizerMissingRunIdInputs) && item.securityFinalizerMissingRunIdInputs.length > 0
      ? ` / security finalizer missing ${item.securityFinalizerMissingRunIdInputs.slice(0, 4).join(', ')}`
      : ''
    return `${runId} / ${artifact} / ${runList} / inputs ${inputs} / ${steps} steps${finalizerMissing}`
  }
  
  function formatKubernetesReportSyncCheckMeta(check) {
    const summary = check?.summary || 'summary unavailable'
    const exitCode = Number(check?.exitCode || 0)
    return `${summary} / exit ${exitCode}`
  }
  

  return {
    readinessSummary,
    readinessPassedCount,
    readinessTotalCount,
    operationsReadinessItems,
    operationsReadinessPrimaryMessage,
    operationsEvidencePlanItem,
    operationsEvidenceInvocationItem,
    operationsInvocationUnblockPlanItem,
    operationsDispatchPreflightItem,
    operationsWorkflowRunIdPlanItem,
    operationsArtifactCollectionPlanItem,
    operationsReadinessArtifactImportItem,
    operationsReadinessFinalizeItem,
    operationsEvidenceHandoffItem,
    operationsHandoffPackageItem,
    dataFlowStoragePlanItem,
    dataFlowQueryRetentionBudgetItem,
    minioBucketCorsVerificationItem,
    operationsReadinessConvergenceItem,
    kubernetesOperationsReportSyncItem,
    operationsEvidencePlanActions,
    operationsEvidencePlanSummary,
    operationsReadinessSummary,
    operationsReadinessSourceSummaryText,
    operationsReadinessPendingCategorySummaryText,
    operationsReadinessPendingRemediationSummaryText,
    operationsEvidencePlanSourceSummaryText,
    operationsEvidencePlanRemediationCoverageText,
    operationsEvidencePlanSummaryText,
    operationsEvidencePlanPendingCategorySummaryText,
    formatOperationsSourceCounts,
    formatOperationsReadinessCounts,
    operationsEvidenceInvocation,
    operationsEvidenceInvocationSourceSummaryText,
    operationsEvidenceInvocationActionOrderSummary,
    operationsEvidenceInvocationActions,
    operationsInvocationUnblockPlan,
    operationsInvocationUnblockSourceSummaryText,
    operationsInvocationUnblockActions,
    operationsInvocationUnblockConfirmationGroups,
    operationsInvocationUnblockRequiredInputGroups,
    operationsInvocationUnblockGroupRows,
    operationsDispatchPreflight,
    operationsDispatchPreflightChecks,
    operationsDispatchPreflightInputs,
    operationsDispatchPreflightInputTemplates,
    operationsDispatchPreflightWorkflowFiles,
    operationsDispatchPreflightSelectedOrderSummary,
    operationsDispatchPreflightReadyOrderSummary,
    operationsDispatchPreflightBlockedOrderSummary,
    operationsDispatchPreflightSourceSummary,
    operationsDispatchPreflightGitHubCliSummary,
    operationsDispatchPreflightGitRefSafety,
    operationsDispatchPreflightGitRefSafetySummary,
    operationsWorkflowRunIdPlan,
    operationsWorkflowRunIdPlanWorkflows,
    operationsWorkflowRunIdPlanSourceSummary,
    operationsWorkflowRunIdPlanTargetSummary,
    operationsWorkflowRunIdPlanActionOrderSummary,
    operationsWorkflowRunIdPlanJsonDirectorySummary,
    operationsWorkflowRunIdPlanSecurityFinalizerSummary,
    operationsWorkflowRunIdPlanSecurityFinalizerNote,
    operationsWorkflowRunIdPlanSecurityFinalizerHints,
    formatSecurityFinalizerRunIdHintSummary,
    operationsWorkflowRunIdPlanSecurityFinalizerHintSummary,
    operationsArtifactCollectionPlan,
    operationsArtifactCollectionArtifacts,
    operationsArtifactCollectionSecurityInputs,
    operationsArtifactCollectionPlanSourceSummary,
    operationsArtifactCollectionPlanActionOrderSummary,
    operationsReadinessArtifactImport,
    operationsReadinessArtifactImportEntries,
    operationsReadinessFinalize,
    operationsReadinessFinalizeCommands,
    operationsReadinessFinalizeSteps,
    operationsReadinessFinalizeGaps,
    operationsReadinessFinalizeContextSummary,
    operationsReadinessFinalizeSelectedStepSummary,
    operationsReadinessFinalizePathSummary,
    operationsEvidenceHandoff,
    operationsEvidenceHandoffNextStep,
    operationsEvidenceHandoffCurrentBottleneck,
    operationsEvidenceHandoffNextStepDispatchUrls,
    operationsEvidenceHandoffStages,
    operationsEvidenceHandoffPostDispatchCommands,
    operationsEvidenceHandoffDispatchWorkflows,
    operationsEvidenceHandoffBrowserDispatchChecklist,
    operationsEvidenceHandoffSecurityFinalizerHints,
    operationsEvidenceHandoffSecurityFinalizerHintSummary,
    operationsEvidenceHandoffReadinessSummary,
    operationsEvidenceHandoffScopeSummary,
    operationsEvidenceHandoffRunIdQuerySummary,
    operationsEvidenceHandoffRequiredSecretsSummary,
    operationsEvidenceHandoffOperatorInputNonReadyActions,
    operationsEvidenceHandoffOperatorInputProfileSummary,
    operationsEvidenceHandoffOperatorInputSummary,
    operationsEvidenceHandoffInputFreeReviewSummary,
    operationsEvidenceHandoffInputFreeBlockedActions,
    formatEvidenceHandoffInputFreeBlockedActionMeta,
    operationsEvidenceHandoffDispatchSummary,
    operationsHandoffPackage,
    operationsHandoffPackageEvidenceRefSummary,
    operationsHandoffPackageReadinessSnapshot,
    operationsHandoffPackageConvergenceSnapshot,
    operationsHandoffPackageDataFlowStoragePlanSnapshot,
    operationsHandoffPackageDataFlowStoragePlanCandidateDecision,
    operationsHandoffPackageDataFlowQueryPlanSnapshot,
    operationsHandoffPackageDataFlowQueryRetentionBudgetSnapshot,
    operationsHandoffPackageDataFlowStorageTransitionRunbookSnapshot,
    operationsHandoffPackageSecretRotationSnapshot,
    operationsHandoffPackageCommercialIntegrationSnapshot,
    operationsHandoffPackageCommercialApprovalSnapshot,
    operationsHandoffPackageChargebackCloseoutSnapshot,
    operationsHandoffPackageEnterpriseAuthSmokeSnapshot,
    operationsHandoffPackageEnterpriseAuthJitRollbackSnapshot,
    operationsHandoffPackageEnterpriseAuthJitRollbackSmokeSnapshot,
    operationsHandoffPackageEnterpriseAuthJitRollbackConfirmations,
    operationsHandoffPackageMonitoringThresholdSnapshot,
    operationsHandoffPackageClusterNetworkAccessReviewSnapshot,
    operationsHandoffPackageClusterNetworkAccessReviewStaticSummary,
    operationsHandoffPackageClusterNetworkAccessReviewConfirmationSummary,
    operationsHandoffPackageHelmValuesHardeningSnapshot,
    operationsHandoffPackageHelmValuesHardeningStaticSummary,
    operationsHandoffPackageHelmValuesHardeningConfirmationSummary,
    operationsHandoffPackageEnterpriseAuthSmokeScopeOutSummary,
    operationsHandoffPackageChecks,
    storageExpansionFinalize,
    storageExpansionFinalizeSteps,
    storageExpansionFinalizeGaps,
    storageExpansionFinalizeEvidenceSummary,
    storageExpansionFinalizeWindowSummary,
    kubernetesHaDrReadiness,
    kubernetesHaDrInputSummary,
    kubernetesHaDrChecks,
    kubernetesDrFinalize,
    kubernetesDrFinalizeSteps,
    kubernetesDrFinalizeGaps,
    kubernetesDrFinalizeCommands,
    kubernetesDrFinalizeCommandSummary,
    kubernetesDrFinalizeWindowSummary,
    kubernetesDrFinalizeOptionSummary,
    iamRbacEvidence,
    iamRbacEvidenceCommands,
    iamRbacEvidenceSteps,
    iamRbacEvidenceGaps,
    iamRbacEvidenceCommandSummary,
    iamRbacEvidenceWindowSummary,
    iamRbacEvidenceRunCommandSummary,
    securityEvidence,
    securityEvidenceChecks,
    securityEvidenceImageSummary,
    securityEvidenceSignatureSummary,
    securityEvidenceContainerSummary,
    securityEvidenceSourceSummary,
    securityEvidencePromotedSummary,
    secretRotationEvidence,
    secretRotationEvidenceRefSummary,
    secretRotationWindowSummary,
    secretRotationConfirmationSummary,
    secretRotationEvidenceRotations,
    secretRotationEvidenceChecks,
    commercialIntegrationEvidence,
    commercialIntegrationAdapterSummary,
    commercialIntegrationEvidenceChecks,
    commercialApprovalEvidence,
    commercialApprovalEvidenceRefSummary,
    commercialApprovalConfirmationSummary,
    commercialApprovalEvidenceChecks,
    enterpriseAuthSmokeEvidence,
    enterpriseAuthSmokeInputSummary,
    enterpriseAuthSmokeScopeOutSummary,
    enterpriseAuthSmokeEvidenceChecks,
    enterpriseAuthJitRollbackEvidence,
    enterpriseAuthJitRollbackSmoke,
    enterpriseAuthJitRollbackRefSummary,
    enterpriseAuthJitRollbackConfirmationSummary,
    enterpriseAuthJitRollbackChecks,
    dataFlowStoragePlan,
    dataFlowStoragePlanCandidateDecision,
    dataFlowQueryPlanEvidence,
    dataFlowQueryPlanFailedChecks,
    dataFlowStoragePlanChecks,
    dataFlowQueryRetentionBudget,
    dataFlowQueryRetentionBudgetObservedMaxSeconds,
    dataFlowQueryRetentionBudgetConfirmationSummary,
    dataFlowQueryRetentionBudgetChecks,
    dataFlowStorageTransitionRunbook,
    dataFlowStorageTransitionRunbookConfirmationSummary,
    dataFlowStorageTransitionRunbookChecks,
    storageBackendTelemetryEvidence,
    monitoringThresholdEvidence,
    monitoringThresholdEvidenceRefSummary,
    monitoringThresholdReviewWindowSummary,
    monitoringThresholdRouteSummary,
    monitoringThresholdMissingAlertSummary,
    monitoringThresholdConfirmationSummary,
    monitoringThresholdEvidenceChecks,
    summarizeReadinessObject,
    clusterNetworkAccessReviewEvidence,
    clusterNetworkAccessReviewWindowSummary,
    clusterNetworkAccessReviewEvidenceRefSummary,
    clusterNetworkAccessReviewStaticSummary,
    clusterNetworkAccessReviewConfirmationSummary,
    clusterNetworkAccessReviewChecks,
    helmValuesHardeningEvidence,
    helmValuesHardeningWindowSummary,
    helmValuesHardeningEvidenceRefSummary,
    helmValuesHardeningStaticSummary,
    helmValuesHardeningConfirmationSummary,
    helmValuesHardeningChecks,
    supportEscalationHandoffEvidence,
    supportEscalationHandoffReviewWindowSummary,
    supportEscalationHandoffEvidenceRefSummary,
    supportEscalationHandoffDocumentSummary,
    supportEscalationHandoffConfirmationSummary,
    supportEscalationHandoffChecks,
    minioBucketCorsVerification,
    minioBucketCorsChecks,
    minioBucketCorsExposeSummary,
    minioBucketCorsAllowedHeadersSummary,
    minioBucketCorsMaxAgeSummary,
    minioBucketCorsOperatorCommands,
    operationsReadinessConvergence,
    operationsReadinessConvergenceBottleneck,
    operationsReadinessConvergenceBottleneckDispatchUrls,
    operationsReadinessConvergenceDependencyNotes,
    operationsReadinessConvergenceSecurityFinalizerHintSummary,
    operationsReadinessConvergenceReadinessSummary,
    operationsReadinessConvergenceHandoffFreshness,
    operationsReadinessConvergenceRunIdQuerySummary,
    operationsReadinessConvergenceOperatorInputNonReadyActions,
    operationsReadinessConvergenceOperatorInputProfileSummary,
    operationsReadinessConvergenceOperatorInputSummary,
    operationsReadinessConvergenceRequiredSecretsSummary,
    operationsReadinessConvergenceInputFreeReviewSummary,
    operationsReadinessConvergenceCommands,
    convergenceCommandDispatchUrls,
    kubernetesOperationsReportSync,
    kubernetesOperationsReportSyncChecks,
    hasReadinessRemediation,
    evidencePlanActionCommand,
    formatEvidencePlanActionMeta,
    formatEvidenceInvocationActionMeta,
    formatInvocationBlockReasons,
    formatInvocationUnblockConfirmationMeta,
    formatInvocationUnblockOrderList,
    formatInvocationUnblockConfirmationGroup,
    formatInvocationUnblockRequiredInputGroup,
    formatInvocationUnblockActionMeta,
    formatInvocationUnblockInputs,
    formatDispatchPreflightSecrets,
    formatDispatchPreflightInputMeta,
    formatDispatchPreflightTemplateMeta,
    formatDispatchPreflightWorkflowMeta,
    formatWorkflowRunIdMeta,
    formatArtifactCollectionMeta,
    formatArtifactCollectionSecurityInputMeta,
    formatArtifactImportEntryMeta,
    formatDataFlowQueryPlanFailedCheckMeta,
    formatReadinessFinalizeCommandMeta,
    formatReadinessFinalizeStepMeta,
    formatEvidenceHandoffStageState,
    formatEvidenceHandoffStageMeta,
    formatEvidenceHandoffActionOrders,
    formatOperatorInputValueActionMeta,
    formatEvidenceHandoffDispatchWorkflowMeta,
    formatEvidenceHandoffBrowserChecklistMeta,
    formatKubernetesReportSyncCheckMeta,
    copyReadinessRemediationCommand,
  }
}

export async function copyReadinessRemediationCommand(command) {
  if (!command) return
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(command)
      return
    }
    fallbackCopyText(command)
  } catch {
    fallbackCopyText(command)
  }
}

export function fallbackCopyText(text) {
  if (typeof document === 'undefined') return
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', 'readonly')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  try {
    document.execCommand('copy')
  } finally {
    document.body.removeChild(textarea)
  }
}
