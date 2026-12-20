<template>
  <section id="admin-workbench" class="management-grid lower">
  <header class="workspace-page-header admin-workspace-header">
    <div>
      <p class="eyebrow">{{ t('admin.eyebrow') }}</p>
      <h2>{{ t('admin.title') }}</h2>
      <small>{{ t('admin.subtitle') }}</small>
    </div>
    <WorkspaceSectionTabs v-model="activeAdminArea" :items="adminWorkspaceAreas" label="Admin workspace areas" />
  </header>
    <AccessKeyPanel
      v-if="activeAdminArea === 'access'"
      id="admin-access-keys"
      :access-key-form="accessKeyForm"
      :buckets="buckets"
      :is-logged-in="isLoggedIn"
      :new-secret-key="newSecretKey"
      :access-keys="accessKeys"
      :format-key-scope="formatKeyScope"
      @create-access-key="handleCreateAccessKey()"
      @add-access-key-scope="handleAddAccessKeyScope()"
      @remove-access-key-scope="handleRemoveAccessKeyScope($event)"
      @rotate-access-key="handleRotateAccessKey($event)"
      @delete-access-key="handleDeleteAccessKey($event)"
      @bulk-disable-access-keys="handleBulkDisableAccessKeys($event)"
    />

    <article v-if="activeAdminArea === 'access' && isLoggedIn && !selectedBucket" class="panel empty-state-panel" data-testid="admin-bucket-empty-state">
      <div class="panel-head">
        <div>
          <p class="eyebrow">Bucket Context</p>
          <h3>버킷 선택 필요</h3>
        </div>
      </div>
      <div class="empty-state-body">
        <strong>버킷 권한, lifecycle XML, tag 설정은 선택된 버킷 기준으로 동작합니다.</strong>
        <small>Storage 페이지에서 버킷을 선택한 뒤 Admin 페이지로 돌아오세요.</small>
      </div>
    </article>

    <article v-if="activeAdminArea === 'overview' && !isAdmin" class="panel empty-state-panel" data-testid="admin-role-empty-state">
      <div class="panel-head">
        <div>
          <p class="eyebrow">Admin Controls</p>
          <h3>관리자 기능 제한</h3>
        </div>
      </div>
      <div class="empty-state-body">
        <strong>{{ isLoggedIn ? '일부 정책/쿼터/감사 기능은 ADMIN 권한이 필요합니다.' : '로그인 후 사용 가능한 관리 기능이 표시됩니다.' }}</strong>
        <small>일반 사용자는 S3 Access Key와 허용된 버킷 작업만 사용할 수 있습니다.</small>
        <ul class="compact-list role-scope-list" data-testid="admin-role-restricted-panel-list">
          <li>Share policy / analytics</li>
          <li>Quota, lifecycle, retention</li>
          <li>Storage expansion and runner controls</li>
        </ul>
      </div>
    </article>

    <article v-if="activeAdminArea === 'overview' && isAdmin" class="panel approval-workflow-panel" data-testid="admin-approval-workflow-panel">
      <div class="panel-head">
        <div>
          <p class="eyebrow">{{ t('admin.approvalEyebrow') }}</p>
          <h3>{{ t('admin.approvalTitle') }}</h3>
        </div>
        <span class="bucket-label">{{ approvalWorkflowCounts.total }} {{ t('admin.actionsSuffix') }}</span>
      </div>
      <div class="compact-metrics approval-workflow-metrics" data-testid="admin-approval-workflow-metrics">
        <div>
          <span>Profiles</span>
          <b>{{ approvalWorkflowCounts.profilePending }}</b>
        </div>
        <div>
          <span>Expansion planned</span>
          <b>{{ approvalWorkflowCounts.expansionPlanned }}</b>
        </div>
        <div>
          <span>Expansion approved</span>
          <b>{{ approvalWorkflowCounts.expansionApproved }}</b>
        </div>
      </div>
      <ul class="compact-list approval-workflow-list" data-testid="admin-approval-workflow-list">
        <li v-for="item in approvalWorkflowItems" :key="item.key">
          <span class="list-main">
            <b data-testid="admin-approval-workflow-item-title">{{ item.title }}</b>
            <small>{{ item.detail }}</small>
            <small>{{ item.nextStep }}</small>
          </span>
          <strong :class="['status-pill', statusClass(item.status)]">{{ item.status }}</strong>
          <span v-if="item.type === 'storage-profile'" class="key-actions">
            <button
              v-if="item.status === 'PENDING'"
              data-testid="admin-approval-profile-approve-button"
              type="button"
              class="ghost"
              @click="handleUpdateStorageProfileRequestStatus({ request: item.source, status: 'APPROVED' })"
            >
              Approve
            </button>
            <button
              v-if="item.status === 'PENDING'"
              data-testid="admin-approval-profile-reject-button"
              type="button"
              class="danger"
              @click="handleUpdateStorageProfileRequestStatus({ request: item.source, status: 'REJECTED' })"
            >
              Reject
            </button>
            <button
              v-if="item.status === 'APPROVED'"
              data-testid="admin-approval-profile-apply-button"
              type="button"
              :disabled="!selectedStorageLayoutPlanId(item.source)"
              @click="handleApplyStorageProfileRequest({ request: item.source, storageLayoutPlanId: selectedStorageLayoutPlanId(item.source) })"
            >
              Apply
            </button>
          </span>
          <span v-if="item.type === 'storage-expansion'" class="key-actions">
            <button
              v-if="item.status === 'PLANNED'"
              data-testid="admin-approval-expansion-approve-button"
              type="button"
              class="ghost"
              @click="handleUpdateStorageExpansionStatus({ request: item.source, status: 'APPROVED' })"
            >
              Approve
            </button>
            <button
              v-if="item.status === 'APPROVED'"
              data-testid="admin-approval-expansion-plan-button"
              type="button"
              class="ghost"
              @click="handleCreateStorageExpansionExecutionPlan(item.source)"
            >
              Dry Run
            </button>
            <button
              v-if="item.status === 'APPROVED'"
              data-testid="admin-approval-expansion-apply-button"
              type="button"
              :disabled="!storageExpansionApplyEvidence.trim()"
              @click="handleUpdateStorageExpansionStatus({ request: item.source, status: 'APPLIED', appliedEvidence: storageExpansionApplyEvidence })"
            >
              Apply
            </button>
            <button
              data-testid="admin-approval-expansion-reject-button"
              type="button"
              class="danger"
              @click="handleUpdateStorageExpansionStatus({ request: item.source, status: 'REJECTED' })"
            >
              Reject
            </button>
          </span>
        </li>
        <li v-if="approvalWorkflowItems.length === 0" class="empty">{{ t('admin.noPendingApprovals') }}</li>
      </ul>
    </article>

    <article v-if="activeAdminArea === 'overview' && isAdmin" class="panel security-audit-policy-panel" data-testid="admin-security-audit-policy-panel">
      <div class="panel-head">
        <div>
          <p class="eyebrow">{{ t('admin.securityEyebrow') }}</p>
          <h3>{{ t('admin.securityTitle') }}</h3>
        </div>
        <RouterLink data-testid="admin-security-audit-open-audit-link" class="ghost button-link" to="/audit">{{ t('admin.openAudit') }}</RouterLink>
      </div>
      <div class="compact-metrics security-policy-metrics" data-testid="admin-security-policy-metrics">
        <div>
          <span>{{ t('admin.keyReview') }}</span>
          <b>{{ securityPolicyMetrics.accessKeyReviewCount }}</b>
        </div>
        <div>
          <span>{{ t('admin.shareControls') }}</span>
          <b>{{ securityPolicyMetrics.shareControlCount }}/2</b>
        </div>
        <div>
          <span>{{ t('admin.auditFailures') }}</span>
          <b>{{ securityPolicyMetrics.auditFailureCount }}</b>
        </div>
      </div>
      <ul class="compact-list security-policy-list" data-testid="admin-security-policy-list">
        <li v-for="row in securityPolicyRows" :key="row.key" data-testid="admin-security-policy-row">
          <span class="list-main">
            <b data-testid="admin-security-policy-row-title">{{ row.title }}</b>
            <small>{{ row.detail }}</small>
            <small>{{ row.evidence }}</small>
          </span>
          <strong :class="['status-pill', statusClass(row.status)]" data-testid="admin-security-policy-row-status">
            {{ row.status }}
          </strong>
        </li>
      </ul>
    </article>

    <BucketPermissionsPanel
      v-if="activeAdminArea === 'access'"
      id="admin-bucket-permissions"
      :is-logged-in="isLoggedIn"
      :selected-bucket="selectedBucket"
      :can-show-bucket-permissions="canShowBucketPermissions"
      :bucket-permission-form="bucketPermissionForm"
      :users="users"
      :organizations="organizations"
      :teams="teams"
      :bucket-permissions="bucketPermissions"
      @grant-bucket-permissions="handleGrantBucketPermissions()"
      @revoke-bucket-permission="handleRevokeBucketPermission($event)"
    />

    <BucketMetadataPanel
      v-if="activeAdminArea === 'access'"
      id="admin-bucket-metadata"
      :is-logged-in="isLoggedIn"
      :selected-bucket="selectedBucket"
      :can-use-bucket-lifecycle="canUseBucketLifecycle"
      :bucket-lifecycle-xml="bucketLifecycleXml"
      :can-use-bucket-tags="canUseBucketTags"
      :bucket-tags="bucketTags"
      @load-bucket-lifecycle-xml="loadBucketLifecycleXml()"
      @put-bucket-lifecycle-xml="handlePutBucketLifecycleXml()"
      @delete-bucket-lifecycle-xml="handleDeleteBucketLifecycleXml()"
      @load-bucket-tags="loadBucketTags()"
      @put-bucket-tags="handlePutBucketTags()"
      @delete-bucket-tags="handleDeleteBucketTags()"
    />

    <ObjectSharePanel
      v-if="isAdmin"
      id="admin-object-share"
      :is-admin="isAdmin"
      :object-share-policy-form="objectSharePolicyForm"
      :object-share-analytics="objectShareAnalytics"
      :object-share-analytics-filter="objectShareAnalyticsFilter"
      :format-date-time="formatDateTime"
      @save-object-share-policy="handleSaveObjectSharePolicy()"
      @refresh-object-share-analytics="refreshObjectShareAnalytics()"
    />

    <QuotaPolicyPanel
      v-if="isAdmin"
      id="admin-quota-policies"
      :is-admin="isAdmin"
      :quota-policy-form="quotaPolicyForm"
      :quota-policy-target-options="quotaPolicyTargetOptions"
      :quota-policies="quotaPolicies"
      :quota-policies-next-cursor="quotaPoliciesNextCursor"
      :quota-policies-loading="quotaPoliciesLoading"
      :quota-policy-history="quotaPolicyHistory"
      :format-bytes="formatBytes"
      @save-quota-policy="handleSaveQuotaPolicy()"
      @reset-quota-policy-target="resetQuotaPolicyTarget()"
      @reset-quota-policy-form="resetQuotaPolicyForm()"
      @edit-quota-policy="editQuotaPolicy($event)"
      @delete-quota-policy="handleDeleteQuotaPolicy($event)"
      @load-more-quota-policies="handleLoadMoreQuotaPolicies()"
    />

    <BillingChargebackPanel
      v-if="canUseAdminTools"
      id="admin-billing-chargeback"
      :can-use-admin-tools="canUseAdminTools"
      :is-admin="isAdmin"
      :chargeback-options="chargebackOptions"
      :chargeback-preview="chargebackPreview"
      :chargeback-daily-rollup="chargebackDailyRollup"
      :chargeback-alerts="chargebackAlerts"
      :chargeback-alert-notification-preview="chargebackAlertNotificationPreview"
      :chargeback-alert-notification-outbox="chargebackAlertNotificationOutbox"
      :chargeback-invoice-drafts="chargebackInvoiceDrafts"
      :chargeback-final-invoices="chargebackFinalInvoices"
      :chargeback-payment-provider-handoffs="chargebackPaymentProviderHandoffs"
      :chargeback-payment-provider-adapter-readiness="chargebackPaymentProviderAdapterReadiness"
      :chargeback-adapter-retry-worker="chargebackAdapterRetryWorker"
      :billing-pricing-policy="billingPricingPolicy"
      :billing-pricing-policy-proposals="billingPricingPolicyProposals"
      :format-bytes="formatBytes"
      :format-date-time="formatDateTime"
      @update-chargeback-option="updateChargebackOption($event)"
      @refresh-chargeback-preview="loadChargebackPanel()"
      @reset-chargeback-options="handleResetChargebackOptions()"
      @save-billing-pricing-policy="handleSaveBillingPricingPolicy()"
      @create-billing-pricing-policy-proposal="handleCreateBillingPricingPolicyProposal()"
      @approve-billing-pricing-policy-proposal="handleApproveBillingPricingPolicyProposal($event)"
      @approve-billing-pricing-policy-proposal-price-list="handleApproveBillingPricingPolicyProposalPriceList($event)"
      @queue-chargeback-alert-notifications="handleQueueChargebackAlertNotifications()"
      @export-chargeback-csv="handleExportChargebackCsv()"
      @export-chargeback-daily-rollup-csv="handleExportChargebackDailyRollupCsv()"
      @export-chargeback-invoice-draft-csv="handleExportChargebackInvoiceDraftCsv()"
      @create-chargeback-invoice-drafts="handleCreateChargebackInvoiceDrafts()"
      @approve-chargeback-invoice-draft="handleApproveChargebackInvoiceDraft($event)"
      @finalize-chargeback-invoice-draft="handleFinalizeChargebackInvoiceDraft($event)"
      @request-chargeback-invoice-payment="handleRequestChargebackInvoicePayment($event)"
      @queue-chargeback-payment-provider-handoff="handleQueueChargebackPaymentProviderHandoff($event)"
      @send-chargeback-notification-adapter="handleSendChargebackNotificationAdapter($event)"
      @send-chargeback-payment-provider-adapter="handleSendChargebackPaymentProviderAdapter($event)"
      @record-chargeback-notification-adapter-result="handleRecordChargebackNotificationAdapterResult($event)"
      @record-chargeback-payment-provider-adapter-result="handleRecordChargebackPaymentProviderAdapterResult($event)"
      @refresh-chargeback-adapter-retry-worker="loadChargebackAdapterRetryWorker()"
      @run-chargeback-adapter-retry-worker="handleRunChargebackAdapterRetryWorker()"
      @record-chargeback-invoice-payment="handleRecordChargebackInvoicePayment($event)"
    />

    <article v-if="activeAdminArea === 'storage' && isAdmin" id="admin-storage-profiles" class="panel" data-testid="admin-storage-profile-panel">
      <div class="panel-head">
        <div>
          <p class="eyebrow">Storage Profiles</p>
          <h3>Profile approval queue</h3>
        </div>
        <span class="bucket-label">{{ storageProfileRequests.length }}{{ storageProfileNextCursor ? '+' : '' }} requests</span>
      </div>

      <form class="inline-form" @submit.prevent>
        <select
          data-testid="storage-profile-status-filter"
          aria-label="Storage profile request status"
          :value="storageProfileStatusFilter"
          :disabled="storageProfileRequestsLoading"
          @change="handleStorageProfileStatusFilter($event.target.value)"
        >
          <option value="OPEN">Open</option>
          <option value="ALL">All</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="APPLIED">Applied</option>
          <option value="REJECTED">Rejected</option>
        </select>
        <input
          data-testid="storage-profile-admin-note-input"
          :value="storageProfileAdminNote"
          placeholder="Admin note"
          @input="adminWs.storageProfileAdminNote.value = $event.target.value"
        />
        <button
          v-if="storageProfileNextCursor"
          data-testid="storage-profile-load-more-button"
          type="button"
          class="ghost"
          :disabled="storageProfileRequestsLoading"
          @click="handleLoadMoreAdminStorageProfileRequests()"
        >
          {{ storageProfileRequestsLoading ? 'Loading...' : 'Load more' }}
        </button>
      </form>

      <div class="table-wrap">
        <table data-testid="admin-storage-profile-request-table">
          <thead>
            <tr>
              <th>Bucket</th>
              <th>Current</th>
              <th>Requested</th>
              <th>Status</th>
              <th>Actor</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="request in storageProfileRequests"
              :key="request.id"
              data-testid="admin-storage-profile-request-row"
            >
              <td>
                <strong>{{ request.bucketName }}</strong>
                <small>{{ request.reason || '-' }}</small>
              </td>
              <td>{{ request.currentProfile?.name || request.currentProfile?.code }}</td>
              <td>
                <strong>{{ request.requestedProfile?.name || request.requestedProfile?.code }}</strong>
                <small>{{ request.requestedProfile?.alias }} / {{ request.requestedProfile?.riskLevel }}</small>
              </td>
              <td><strong data-testid="admin-storage-profile-request-status" :class="['status-pill', statusClass(request.status)]">{{ request.status }}</strong></td>
              <td>{{ request.requestedBy }}</td>
              <td class="actions">
                <button data-testid="admin-storage-profile-approve-button" type="button" class="ghost" :disabled="request.status !== 'PENDING'" @click="handleUpdateStorageProfileRequestStatus({ request, status: 'APPROVED' })">
                  Approve
                </button>
                <button data-testid="admin-storage-profile-reject-button" type="button" class="danger" :disabled="request.status !== 'PENDING'" @click="handleUpdateStorageProfileRequestStatus({ request, status: 'REJECTED' })">
                  Reject
                </button>
                <select
                  v-if="request.status === 'APPROVED'"
                  data-testid="admin-storage-profile-layout-select"
                  aria-label="Approved storage layout plan"
                  :value="selectedStorageLayoutPlanIds[request.id] || ''"
                  @change="selectedStorageLayoutPlanIds[request.id] = Number($event.target.value || 0)"
                >
                  <option value="">Select layout plan</option>
                  <option v-for="plan in compatibleStorageLayoutPlans(request)" :key="plan.id" :value="plan.id">
                    {{ plan.poolName }} / {{ plan.layout?.code }}
                  </option>
                </select>
                <button data-testid="admin-storage-profile-apply-button" type="button" :disabled="request.status !== 'APPROVED' || !selectedStorageLayoutPlanId(request)" @click="handleApplyStorageProfileRequest({ request, storageLayoutPlanId: selectedStorageLayoutPlanId(request) })">
                  Apply
                </button>
              </td>
            </tr>
            <tr v-if="storageProfileRequests.length === 0">
              <td colspan="6" class="empty">No storage profile requests.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </article>

    <StorageExpansionPanel
      v-if="isAdmin"
      id="admin-storage-expansion"
      :is-admin="isAdmin"
      :storage-expansion-form="storageExpansionForm"
      :storage-expansion-requests="storageExpansionRequests"
      :storage-expansion-status-filter="storageExpansionStatusFilter"
      :storage-expansion-next-cursor="storageExpansionNextCursor"
      :storage-expansion-requests-loading="storageExpansionRequestsLoading"
      :storage-expansion-manifest="storageExpansionManifest"
      :storage-expansion-execution-plan="storageExpansionExecutionPlan"
      :storage-expansion-git-ops-plan="storageExpansionGitOpsPlan"
      :storage-expansion-executions="storageExpansionExecutions"
      :storage-expansion-execution-next-cursor="storageExpansionExecutionNextCursor"
      :storage-expansion-executions-loading="storageExpansionExecutionsLoading"
      :storage-expansion-execution-form="storageExpansionExecutionForm"
      :storage-expansion-apply-evidence="storageExpansionApplyEvidence"
      :storage-expansion-runner-preflight="storageExpansionRunnerPreflight"
      :format-bytes="formatBytes"
      :format-date-time="formatDateTime"
      @create-storage-expansion-request="handleCreateStorageExpansionRequest()"
      @update-storage-expansion-status-filter="handleStorageExpansionStatusFilter($event)"
      @load-more-storage-expansion-requests="handleLoadMoreStorageExpansionRequests()"
      @preview-storage-expansion-manifest="handlePreviewStorageExpansionManifest($event)"
      @download-storage-expansion-manifest="handleDownloadStorageExpansionManifest($event)"
      @download-storage-expansion-gitops-bundle="handleDownloadStorageExpansionGitOpsBundle()"
      @create-storage-expansion-execution-plan="handleCreateStorageExpansionExecutionPlan($event)"
      @record-storage-expansion-dry-run-execution="handleRecordStorageExpansionDryRunExecution()"
      @run-storage-expansion-dry-run-execution="handleRunStorageExpansionDryRunExecution()"
      @run-storage-expansion-apply-execution="handleRunStorageExpansionApplyExecution()"
      @run-storage-expansion-rollback-execution="handleRunStorageExpansionRollbackExecution()"
      @create-storage-expansion-gitops-plan="handleCreateStorageExpansionGitOpsPlan($event)"
      @run-storage-expansion-gitops-pr-execution="handleRunStorageExpansionGitOpsPrExecution()"
      @record-storage-expansion-gitops-pr-execution="handleRecordStorageExpansionGitOpsPrExecution()"
      @load-storage-expansion-executions="handleLoadStorageExpansionExecutions($event)"
      @load-more-storage-expansion-executions="handleLoadMoreStorageExpansionExecutions()"
      @create-storage-expansion-execution-record="handleCreateStorageExpansionExecutionRecord()"
      @apply-storage-expansion-from-execution="handleApplyStorageExpansionFromExecution($event)"
      @update-storage-expansion-apply-evidence="adminWs.storageExpansionApplyEvidence.value = $event"
      @refresh-storage-expansion-runner-preflight="loadStorageExpansionRunnerPreflight()"
      @update-storage-expansion-status="handleUpdateStorageExpansionStatus($event)"
    />

    <StorageLayoutPanel
      v-if="isAdmin"
      id="admin-storage-layouts"
      :is-admin="isAdmin"
      :storage-layout-catalog="storageLayoutCatalog"
      :storage-layout-form="storageLayoutForm"
      :storage-layout-plans="storageLayoutPlans"
      :storage-layout-status-filter="storageLayoutStatusFilter"
      :storage-layout-next-cursor="storageLayoutNextCursor"
      :storage-layout-plans-loading="storageLayoutPlansLoading"
      :storage-layout-simulation="storageLayoutSimulation"
      :format-bytes="formatBytes"
      @update-storage-layout-form="updateStorageLayoutForm($event)"
      @create-storage-layout-plan="handleCreateStorageLayoutPlan()"
      @update-storage-layout-status-filter="handleStorageLayoutStatusFilter($event)"
      @load-more-storage-layout-plans="handleLoadMoreStorageLayoutPlans()"
      @update-storage-layout-plan-status="handleUpdateStorageLayoutPlanStatus($event)"
      @simulate-storage-layout-plan="handleSimulateStorageLayoutPlan($event)"
    />

    <LifecycleRulesPanel
      v-if="isAdmin"
      id="admin-lifecycle-rules"
      :is-admin="isAdmin"
      :lifecycle-rule-form="lifecycleRuleForm"
      :lifecycle-rules="lifecycleRules"
      :lifecycle-rule-status-filter="lifecycleRuleStatusFilter"
      :lifecycle-rule-target-filter="lifecycleRuleTargetFilter"
      :lifecycle-rules-next-cursor="lifecycleRulesNextCursor"
      :lifecycle-rules-loading="lifecycleRulesLoading"
      :lifecycle-rule-preview="lifecycleRulePreview"
      :lifecycle-rule-conflicts="lifecycleRuleConflicts"
      :lifecycle-xml="lifecycleXml"
      :format-bytes="formatBytes"
      @reset-lifecycle-rule-form="resetLifecycleRuleForm()"
      @save-object-lifecycle-rule="handleSaveObjectLifecycleRule()"
      @dry-run-object-lifecycle-rule="handleDryRunObjectLifecycleRule($event)"
      @edit-lifecycle-rule="editLifecycleRule($event)"
      @delete-object-lifecycle-rule="handleDeleteObjectLifecycleRule($event)"
      @update-lifecycle-rule-status-filter="handleLifecycleRuleStatusFilter($event)"
      @update-lifecycle-rule-target-filter="handleLifecycleRuleTargetFilter($event)"
      @load-more-lifecycle-rules="handleLoadMoreLifecycleRules()"
      @refresh-lifecycle-rule-conflicts="refreshLifecycleRuleConflicts()"
      @export-lifecycle-xml="handleExportLifecycleXml()"
      @import-lifecycle-xml="handleImportLifecycleXml()"
    />

    <IdentityAdminPanel
      v-if="canUseAdminTools"
      id="admin-identity"
      :can-use-admin-tools="canUseAdminTools"
      :organization-form="organizationForm"
      :organization-usages="organizationUsages"
      :team-form="teamForm"
      :team-organization-filter="teamOrganizationFilter"
      :teams="teams"
      :teams-next-cursor="teamsNextCursor"
      :teams-loading="teamsLoading"
      :user-form="userForm"
      :users="users"
      :users-next-cursor="usersNextCursor"
      :users-loading="usersLoading"
      :organizations="organizations"
      :is-logged-in="isLoggedIn"
      :is-admin="isAdmin"
      :session="session"
      :format-bytes="formatBytes"
      @create-organization="handleCreateOrganization()"
      @create-team="handleCreateTeam()"
      @delete-team="handleDeleteTeam($event)"
      @update-team-organization-filter="handleTeamOrganizationFilter($event)"
      @load-more-teams="handleLoadMoreTeams()"
      @create-user="handleCreateUser()"
      @toggle-user-status="handleToggleUserStatus($event)"
      @load-more-users="handleLoadMoreUsers()"
    />
  </section>
</template>


<script setup>
import { computed, inject, reactive, ref } from 'vue'
import WorkspaceSectionTabs from '../common/WorkspaceSectionTabs.vue'
import AccessKeyPanel from './AccessKeyPanel.vue'
import BillingChargebackPanel from './BillingChargebackPanel.vue'
import BucketMetadataPanel from './BucketMetadataPanel.vue'
import BucketPermissionsPanel from './BucketPermissionsPanel.vue'
import IdentityAdminPanel from './IdentityAdminPanel.vue'
import LifecycleRulesPanel from './LifecycleRulesPanel.vue'
import ObjectSharePanel from './ObjectSharePanel.vue'
import QuotaPolicyPanel from './QuotaPolicyPanel.vue'
import StorageExpansionPanel from './StorageExpansionPanel.vue'
import StorageLayoutPanel from './StorageLayoutPanel.vue'
import { ADMIN_WORKSPACE_KEY } from '../../composables/workspaceKeys.js'
import { formatBytes, formatDateTime, formatKeyScope, statusClass } from '../../utils/formatters.js'
import { useI18n } from '../../utils/i18n.js'

const { t } = useI18n()

const adminWs = inject(ADMIN_WORKSPACE_KEY)
const {
  objectSharePolicyForm, objectShareAnalytics, objectShareAnalyticsFilter, enterpriseAuthPlan,
  accessKeyForm, userForm, organizationForm, teamForm,
  quotaPolicyForm, storageExpansionForm, storageLayoutForm, storageExpansionExecutionForm,
  lifecycleRuleForm, lifecycleRuleConflicts, lifecycleRulePreview, lifecycleXml,
  accessKeys, users, usersNextCursor, usersLoading,
  organizations, organizationUsages, teams, teamOrganizationFilter,
  teamsNextCursor, teamsLoading, quotaPolicies, quotaPoliciesNextCursor,
  quotaPoliciesLoading, quotaPolicyHistory, storageExpansionRequests, storageExpansionStatusFilter,
  storageExpansionNextCursor, storageExpansionRequestsLoading, storageLayoutCatalog, storageLayoutPlans,
  storageLayoutStatusFilter, storageLayoutNextCursor, storageLayoutPlansLoading, storageLayoutSimulation,
  storageExpansionManifest, storageExpansionExecutionPlan, storageExpansionGitOpsPlan, storageExpansionExecutions,
  storageExpansionExecutionNextCursor, storageExpansionExecutionsLoading, storageExpansionApplyEvidence, storageExpansionRunnerPreflight,
  lifecycleRules, lifecycleRuleStatusFilter, lifecycleRuleTargetFilter, lifecycleRulesNextCursor,
  lifecycleRulesLoading, auditLogs, newSecretKey, quotaPolicyTargetOptions,
  handleCreateAccessKey, handleRotateAccessKey, handleDeleteAccessKey, handleBulkDisableAccessKeys,
  handleAddAccessKeyScope, handleRemoveAccessKeyScope, handleSaveObjectSharePolicy, refreshObjectShareAnalytics,
  handleLoadMoreQuotaPolicies, handleStorageLayoutStatusFilter, handleLoadMoreStorageLayoutPlans, updateStorageLayoutForm,
  handleCreateStorageLayoutPlan, handleUpdateStorageLayoutPlanStatus, handleSimulateStorageLayoutPlan, handleStorageExpansionStatusFilter,
  handleLoadMoreStorageExpansionRequests, loadStorageExpansionRunnerPreflight, handleSaveQuotaPolicy, editQuotaPolicy,
  handleDeleteQuotaPolicy, resetQuotaPolicyTarget, resetQuotaPolicyForm, handleCreateStorageExpansionRequest,
  handlePreviewStorageExpansionManifest, handleDownloadStorageExpansionManifest, handleCreateStorageExpansionExecutionPlan, handleCreateStorageExpansionGitOpsPlan,
  handleRecordStorageExpansionDryRunExecution, handleRunStorageExpansionDryRunExecution, handleRunStorageExpansionApplyExecution, handleRunStorageExpansionRollbackExecution,
  handleRunStorageExpansionGitOpsPrExecution, handleRecordStorageExpansionGitOpsPrExecution, handleDownloadStorageExpansionGitOpsBundle, handleLoadStorageExpansionExecutions,
  handleLoadMoreStorageExpansionExecutions, handleCreateStorageExpansionExecutionRecord, handleApplyStorageExpansionFromExecution, handleUpdateStorageExpansionStatus,
  handleLifecycleRuleStatusFilter, handleLifecycleRuleTargetFilter, handleLoadMoreLifecycleRules, resetLifecycleRuleForm,
  handleSaveObjectLifecycleRule, editLifecycleRule, handleDeleteObjectLifecycleRule, handleDryRunObjectLifecycleRule,
  refreshLifecycleRuleConflicts, handleExportLifecycleXml, handleImportLifecycleXml, handleCreateOrganization,
  handleLoadMoreUsers, handleTeamOrganizationFilter, handleLoadMoreTeams, handleCreateTeam,
  handleDeleteTeam, handleCreateUser, handleToggleUserStatus, chargebackOptions,
  chargebackPreview, chargebackDailyRollup, chargebackAlerts, chargebackAlertNotificationPreview,
  chargebackAlertNotificationOutbox, chargebackInvoiceDrafts, chargebackFinalInvoices, chargebackPaymentProviderHandoffs,
  chargebackPaymentProviderAdapterReadiness, chargebackAdapterRetryWorker, billingPricingPolicy, billingPricingPolicyProposals,
  loadChargebackAdapterRetryWorker, loadChargebackPanel, handleSaveBillingPricingPolicy, handleCreateBillingPricingPolicyProposal,
  handleApproveBillingPricingPolicyProposal, handleApproveBillingPricingPolicyProposalPriceList, handleQueueChargebackAlertNotifications, handleSendChargebackNotificationAdapter,
  handleRecordChargebackNotificationAdapterResult, handleExportChargebackCsv, handleExportChargebackDailyRollupCsv, handleExportChargebackInvoiceDraftCsv,
  handleCreateChargebackInvoiceDrafts, handleApproveChargebackInvoiceDraft, handleFinalizeChargebackInvoiceDraft, handleRequestChargebackInvoicePayment,
  handleQueueChargebackPaymentProviderHandoff, handleSendChargebackPaymentProviderAdapter, handleRecordChargebackPaymentProviderAdapterResult, handleRunChargebackAdapterRetryWorker,
  handleRecordChargebackInvoicePayment, updateChargebackOption, handleResetChargebackOptions, buckets,
  selectedBucket, canShowBucketPermissions, bucketPermissionForm, bucketPermissions,
  storageProfileRequests, canUseBucketLifecycle, bucketLifecycleXml, canUseBucketTags,
  bucketTags, handleGrantBucketPermissions, handleRevokeBucketPermission, loadBucketLifecycleXml,
  handlePutBucketLifecycleXml, handleDeleteBucketLifecycleXml, loadBucketTags, handlePutBucketTags,
  handleDeleteBucketTags, storageProfileStatusFilter, storageProfileNextCursor, storageProfileRequestsLoading,
  storageProfileAdminNote, handleStorageProfileStatusFilter, handleLoadMoreAdminStorageProfileRequests, handleUpdateStorageProfileRequestStatus,
  handleApplyStorageProfileRequest, isLoggedIn, isAdmin, canUseAdminTools,
  session,
} = adminWs

const activeAdminArea = ref('overview')
const adminWorkspaceAreas = computed(() => [
  { id: 'overview', label: t('admin.tabs.overview.label'), hint: t('admin.tabs.overview.hint') },
  { id: 'access', label: t('admin.tabs.access.label'), hint: t('admin.tabs.access.hint') },
  { id: 'policy', label: t('admin.tabs.policy.label'), hint: t('admin.tabs.policy.hint') },
  { id: 'storage', label: t('admin.tabs.storage.label'), hint: t('admin.tabs.storage.hint') },
  { id: 'billing', label: t('admin.tabs.billing.label'), hint: t('admin.tabs.billing.hint') },
  { id: 'identity', label: t('admin.tabs.identity.label'), hint: t('admin.tabs.identity.hint') },
])
const selectedStorageLayoutPlanIds = reactive({})

function compatibleStorageLayoutPlans(request) {
  const compatibility = {
    PERFORMANCE: ['JBOD', 'RAID0'],
    STANDARD: ['RAID5', 'RAID10'],
    DURABLE: ['RAID1', 'RAID6'],
  }
  const requestedProfile = request?.requestedProfile?.code
  const allowedLayouts = compatibility[requestedProfile] || []
  return storageLayoutPlans.value.filter((plan) => (
    plan.status === 'APPROVED'
    && plan.simulatedAt
    && allowedLayouts.includes(plan.layout?.code)
  ))
}

function selectedStorageLayoutPlanId(request) {
  return Number(selectedStorageLayoutPlanIds[request?.id] || 0)
}

const approvalWorkflowProfileItems = computed(() => storageProfileRequests.value
  .filter((request) => ['PENDING', 'APPROVED'].includes(request.status))
  .map((request) => ({
    key: `storage-profile-${request.id}`,
    type: 'storage-profile',
    status: request.status,
    title: `Storage profile / ${request.bucketName}`,
    detail: `${request.currentProfile?.code || '-'} -> ${request.requestedProfile?.code || '-'}`,
    nextStep: request.status === 'PENDING' ? 'Approve or reject requested bucket profile.' : 'Apply approved profile to bucket.',
    source: request,
  })))

const approvalWorkflowExpansionItems = computed(() => storageExpansionRequests.value
  .filter((request) => ['PLANNED', 'APPROVED'].includes(request.status))
  .map((request) => ({
    key: `storage-expansion-${request.id}`,
    type: 'storage-expansion',
    status: request.status,
    title: `Storage expansion / ${request.poolName}`,
    detail: `usable ${formatBytes(request.estimatedUsableCapacityBytes)} / ${request.serverCount} servers x ${request.volumesPerServer} PV`,
    nextStep: request.status === 'PLANNED'
      ? 'Approve before manifest, dry-run, GitOps, or apply work.'
      : 'Run dry-run/GitOps and attach apply evidence before apply.',
    source: request,
  })))

const approvalWorkflowItems = computed(() => [
  ...approvalWorkflowProfileItems.value,
  ...approvalWorkflowExpansionItems.value,
])

const approvalWorkflowCounts = computed(() => {
  const profilePending = storageProfileRequests.value.filter((request) => request.status === 'PENDING').length
  const expansionPlanned = storageExpansionRequests.value.filter((request) => request.status === 'PLANNED').length
  const expansionApproved = storageExpansionRequests.value.filter((request) => request.status === 'APPROVED').length
  return {
    profilePending,
    expansionPlanned,
    expansionApproved,
    total: approvalWorkflowItems.value.length,
  }
})

const accessKeyReviewCount = computed(() => accessKeys.value.filter(accessKeyNeedsReview).length)
const shareControlCount = computed(() => Number(Boolean(objectSharePolicyForm.requirePassword))
  + Number(Boolean(objectSharePolicyForm.requireIpAllowlist)))
const auditFailureCount = computed(() => auditLogs.value.filter((entry) => String(entry.result || '').toUpperCase() !== 'SUCCESS').length)
const securityPolicyMetrics = computed(() => ({
  accessKeyReviewCount: accessKeyReviewCount.value,
  shareControlCount: shareControlCount.value,
  auditFailureCount: auditFailureCount.value,
}))
const securityPolicyRows = computed(() => [
  {
    key: 'access-keys',
    title: 'Access key hygiene',
    status: accessKeyReviewCount.value > 0 ? 'REVIEW' : 'SUCCESS',
    detail: `${activeAccessKeyCount()} active keys / ${accessKeyReviewCount.value} needing cleanup or rotation review`,
    evidence: 'Expires, last-used, rotation grace, usage count, and bulk cleanup preview are visible.',
  },
  {
    key: 'share-policy',
    title: 'Share link protection',
    status: shareControlCount.value === 2 ? 'SUCCESS' : 'REVIEW',
    detail: `password=${policyFlag(objectSharePolicyForm.requirePassword)} / ip=${policyFlag(objectSharePolicyForm.requireIpAllowlist)} / max expiry=${objectSharePolicyForm.maxExpiresSeconds || '-'}`,
    evidence: 'Object share policy and analytics panels enforce password, IP, expiry, and download limits.',
  },
  {
    key: 'quota-policy',
    title: 'Quota policy coverage',
    status: quotaPolicies.value.length > 0 ? 'SUCCESS' : 'REVIEW',
    detail: `${quotaPolicies.value.length} active policies / ${quotaPolicyHistory.value.length} policy history entries`,
    evidence: 'Quota policy panel keeps target search, edit/delete, and change history together.',
  },
  {
    key: 'lifecycle-conflicts',
    title: 'Lifecycle conflict review',
    status: Number(lifecycleRuleConflicts.conflictCount || 0) > 0 ? 'REVIEW' : 'SUCCESS',
    detail: `${lifecycleRuleConflicts.ruleCount || 0} enabled rules checked / ${lifecycleRuleConflicts.conflictCount || 0} overlaps`,
    evidence: 'Lifecycle conflict check is exposed before retention or lifecycle XML changes.',
  },
  {
    key: 'enterprise-auth',
    title: 'Enterprise auth plan',
    status: enterpriseAuthStatus(enterpriseAuthPlan.value),
    detail: enterpriseAuthDetail(enterpriseAuthPlan.value),
    evidence: enterpriseAuthEvidence(enterpriseAuthPlan.value),
  },
  {
    key: 'audit-trail',
    title: 'Audit trail',
    status: auditLogs.value.length === 0 ? 'MISSING' : (auditFailureCount.value > 0 ? 'REVIEW' : 'SUCCESS'),
    detail: `${auditLogs.value.length} recent audit events / ${auditFailureCount.value} non-success results`,
    evidence: 'Audit page supports event, actor, request id, target, result, time, pagination, and CSV export.',
  },
])

function accessKeyNeedsReview(key) {
  if (String(key.status || '').toUpperCase() !== 'ACTIVE') return false
  if (isPast(key.expiresAt)) return true
  return isStaleOrUnused(key.lastUsedAt)
}

function activeAccessKeyCount() {
  return accessKeys.value.filter((key) => String(key.status || '').toUpperCase() === 'ACTIVE').length
}

function isPast(value) {
  if (!value) return false
  return new Date(value).getTime() <= Date.now()
}

function isStaleOrUnused(value) {
  if (!value) return true
  const staleBefore = Date.now() - (30 * 24 * 60 * 60 * 1000)
  return new Date(value).getTime() < staleBefore
}

function policyFlag(value) {
  return value ? 'on' : 'off'
}

function enterpriseAuthStatus(plan) {
  const status = String(plan?.status || '').toUpperCase()
  if (status === 'ACTIVE') return 'SUCCESS'
  if (status === 'PLAN_READY' || status === 'LOCAL_ONLY') return 'REVIEW'
  return 'MISSING'
}

function enterpriseAuthDetail(plan) {
  const active = Array.isArray(plan?.activeLoginModes) && plan.activeLoginModes.length > 0
    ? plan.activeLoginModes.join(', ')
    : (plan?.currentLoginMode || 'LOCAL_PASSWORD')
  const planned = Array.isArray(plan?.plannedExternalModes) && plan.plannedExternalModes.length > 0
    ? plan.plannedExternalModes.join(', ')
    : 'OIDC, LDAP'
  const provider = plan?.externalProviderConfigured ? 'provider configured' : 'provider pending'
  return `${active} active / ${planned} planned / ${provider}`
}

function enterpriseAuthEvidence(plan) {
  const mapping = plan?.claimMapping || {}
  const reviewGates = Array.isArray(plan?.gates)
    ? plan.gates.filter((gate) => String(gate.status || '').toUpperCase() !== 'SUCCESS').length
    : 0
  return `Claims role=${mapping.roleClaim || 'osmu_roles'}, org=${mapping.organizationClaim || 'osmu_org'}, team=${mapping.teamClaim || 'osmu_teams'} / ${reviewGates} review gates`
}
</script>
