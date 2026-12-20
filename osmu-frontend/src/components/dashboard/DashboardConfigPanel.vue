<template>
  <section class="dashboard-config-panel panel" data-testid="dashboard-config-panel">
    <div class="panel-head">
      <div>
        <p class="eyebrow">{{ t('dashboard.palettesEyebrow') }}</p>
        <h3>{{ t('dashboard.panelLayoutTitle') }}</h3>
        <small data-testid="dashboard-layout-sync">{{ dashboardLayoutSyncLabel }}</small>
      </div>
      <span class="panel-head-actions">
        <button data-testid="dashboard-operations-toggle" type="button" class="ghost" @click="$emit('toggle-dashboard-operations')">
          {{ dashboardOperationsOpen ? t('dashboard.hideOperations') : t('dashboard.openOperations') }}
        </button>
        <button data-testid="dashboard-edit-mode-toggle" type="button" class="ghost" :disabled="dashboardLayoutPending" @click="$emit('toggle-dashboard-edit-mode')">
          {{ dashboardEditMode ? t('dashboard.viewMode') : t('dashboard.editMode') }}
        </button>
        <button v-if="dashboardEditMode" data-testid="dashboard-widget-reset-button" type="button" class="ghost" :disabled="dashboardLayoutPending" @click="$emit('reset-dashboard-widgets')">{{ t('dashboard.reset') }}</button>
      </span>
    </div>
    <p v-if="!dashboardEditMode" class="dashboard-view-mode-summary" data-testid="dashboard-view-mode-summary">
      {{ t('dashboard.viewMode') }} / {{ visibleDashboardWidgets.length }} {{ t('dashboard.visiblePanelsUnit') }} / {{ dashboardLayoutSyncLabel }}
    </p>
    <div v-if="!dashboardOperationsOpen && !dashboardEditMode" class="dashboard-operations-summary" data-testid="dashboard-operations-summary">
      <span><b>{{ t('dashboard.operationsBannerLabel') }}</b> {{ t('dashboard.operationsBannerDesc') }}</span>
      <button type="button" class="ghost" @click="$emit('open-dashboard-operations')">{{ t('dashboard.reviewDetails') }}</button>
    </div>
    <div v-if="dashboardLoading" class="dashboard-state-panel dashboard-loading-state" data-testid="dashboard-loading-state" role="status" aria-live="polite">
      <strong>{{ t('dashboard.loadingTitle') }}</strong>
      <small>{{ t('dashboard.loadingDesc') }}</small>
    </div>
    <div v-if="dashboardLoadError" class="dashboard-state-panel dashboard-error-state" data-testid="dashboard-error-state" role="alert">
      <span>
        <strong>{{ t('dashboard.loadFailedTitle') }}</strong>
        <small>{{ dashboardLoadError }}</small>
      </span>
      <button data-testid="dashboard-retry-button" type="button" class="ghost" @click="$emit('retry-dashboard-load')">{{ t('dashboard.retry') }}</button>
    </div>
    <template v-if="dashboardEditMode">
      <div class="inline-form dashboard-add-form">
        <select data-testid="dashboard-widget-select" :value="dashboardWidgetToAdd" @change="$emit('update-widget-to-add', $event.target.value)">
          <option value="">{{ t('dashboard.selectPanelPlaceholder') }}</option>
          <optgroup v-for="group in availableDashboardWidgetGroups" :key="group.category" :label="dashboardWidgetCategoryLabel(group.category)">
            <option v-for="widget in group.widgets" :key="widget.id" :value="widget.id">
              {{ widget.title }}
            </option>
          </optgroup>
        </select>
        <button data-testid="dashboard-widget-add-button" type="button" :disabled="dashboardLayoutPending || !dashboardWidgetToAdd" @click="$emit('add-dashboard-widget')">{{ t('dashboard.addPanel') }}</button>
      </div>
      <div class="dashboard-widget-catalog" data-testid="dashboard-widget-catalog">
        <section
          v-for="group in availableDashboardWidgetGroups"
          :key="group.category"
          class="widget-category"
          :data-testid="`dashboard-widget-category-${categoryTestId(group.category)}`"
        >
          <h4>{{ dashboardWidgetCategoryLabel(group.category) }}</h4>
          <div class="widget-chip-list">
            <button
              v-for="widget in group.widgets"
              :key="widget.id"
              data-testid="dashboard-widget-catalog-button"
              type="button"
              class="widget-chip"
              :title="widget.description"
              :disabled="dashboardLayoutPending"
              @click="$emit('add-dashboard-widget-by-id', widget.id)"
            >
              {{ widget.title }}
            </button>
          </div>
        </section>
        <p v-if="availableDashboardWidgetGroups.length === 0" class="empty">{{ t('dashboard.noPanelsAvailable') }}</p>
      </div>
      <div class="inline-form dashboard-preset-form">
        <select data-testid="dashboard-layout-preset-select" :value="dashboardLayoutPresetToApply" @change="$emit('update-dashboard-layout-preset', $event.target.value)">
          <option value="">{{ t('dashboard.layoutPresetPlaceholder') }}</option>
          <option v-for="preset in dashboardLayoutPresets" :key="preset.id" :value="preset.id">
            {{ preset.name }}
          </option>
        </select>
        <button
          data-testid="dashboard-layout-preset-apply-button"
          type="button"
          class="ghost"
          :disabled="dashboardLayoutPending || !dashboardLayoutPresetToApply"
          @click="$emit('apply-dashboard-layout-preset')"
        >
          {{ t('dashboard.presetApply') }}
        </button>
        <button
          v-if="canDeleteDashboardLayoutPreset"
          data-testid="dashboard-layout-preset-delete-button"
          type="button"
          class="danger"
          :disabled="dashboardLayoutPending"
          @click="$emit('delete-dashboard-layout-preset')"
        >
          {{ t('dashboard.presetDelete') }}
        </button>
        <button
          v-if="canExportDashboardLayoutPreset"
          data-testid="dashboard-layout-preset-export-button"
          type="button"
          class="ghost"
          :disabled="dashboardLayoutPending"
          @click="$emit('export-dashboard-layout-preset')"
        >
          {{ t('dashboard.presetExport') }}
        </button>
        <button
          v-if="canExportDashboardLayoutPresetBundle"
          data-testid="dashboard-layout-preset-bundle-export-button"
          type="button"
          class="ghost"
          :disabled="dashboardLayoutPending"
          @click="$emit('export-dashboard-layout-preset-bundle')"
        >
          {{ t('dashboard.bundleExport') }}
        </button>
      </div>
      <div v-if="canCreateDashboardLayoutPreset" class="inline-form dashboard-preset-save-form">
        <input
          data-testid="dashboard-layout-preset-name-input"
          :value="dashboardLayoutPresetForm.name"
          :placeholder="t('dashboard.presetNamePlaceholder')"
          @input="$emit('update-dashboard-layout-preset-name', $event.target.value)"
        />
        <input
          data-testid="dashboard-layout-preset-description-input"
          :value="dashboardLayoutPresetForm.description"
          :placeholder="t('dashboard.presetDescPlaceholder')"
          @input="$emit('update-dashboard-layout-preset-description', $event.target.value)"
        />
        <button
          data-testid="dashboard-layout-preset-save-button"
          type="button"
          :disabled="dashboardLayoutPending || !dashboardLayoutPresetForm.name.trim()"
          @click="$emit('create-dashboard-layout-preset')"
        >
          {{ t('dashboard.saveCurrentLayout') }}
        </button>
        <button
          v-if="canUpdateDashboardLayoutPreset"
          data-testid="dashboard-layout-preset-update-button"
          type="button"
          class="ghost"
          :disabled="dashboardLayoutPending"
          @click="$emit('update-custom-dashboard-layout-preset')"
        >
          {{ t('dashboard.updateSelectedPreset') }}
        </button>
        <label
          v-if="canImportDashboardLayoutPreset"
          class="file-control ghost"
          data-testid="dashboard-layout-preset-import-label"
        >
          {{ t('dashboard.importPreset') }}
          <input
            data-testid="dashboard-layout-preset-import-input"
            type="file"
            accept="application/json,.json"
            :disabled="dashboardLayoutPending"
            @change="$emit('import-dashboard-layout-preset', $event)"
          />
        </label>
        <label
          v-if="canImportDashboardLayoutPresetBundle"
          class="file-control ghost"
          data-testid="dashboard-layout-preset-bundle-import-label"
        >
          {{ t('dashboard.bundleImport') }}
          <input
            data-testid="dashboard-layout-preset-bundle-import-input"
            type="file"
            accept="application/json,.json"
            :disabled="dashboardLayoutPending"
            @change="$emit('import-dashboard-layout-preset-bundle', $event)"
          />
        </label>
      </div>
      <section v-if="canManageDashboardLayoutDefaults" class="dashboard-default-panel" data-testid="dashboard-layout-default-panel">
        <div class="inline-form dashboard-default-form" data-testid="dashboard-layout-default-form">
          <select
            data-testid="dashboard-layout-default-target-type"
            :value="dashboardLayoutDefaultForm.targetType"
            @change="$emit('update-dashboard-layout-default-target-type', $event.target.value)"
          >
            <option value="ROLE">Role</option>
            <option value="ORGANIZATION">Organization</option>
          </select>
          <select
            data-testid="dashboard-layout-default-target-id"
            :value="dashboardLayoutDefaultForm.targetId"
            @change="$emit('update-dashboard-layout-default-target-id', $event.target.value)"
          >
            <option value="">Target</option>
            <option v-for="target in dashboardLayoutDefaultTargetOptions" :key="target.id" :value="target.id">
              {{ target.label }}
            </option>
          </select>
          <select
            data-testid="dashboard-layout-default-preset-id"
            :value="dashboardLayoutDefaultForm.presetId"
            @change="$emit('update-dashboard-layout-default-preset-id', $event.target.value)"
          >
            <option value="">Default preset</option>
            <option v-for="preset in dashboardLayoutPresets" :key="preset.id" :value="preset.id">
              {{ preset.name }}
            </option>
          </select>
          <button
            data-testid="dashboard-layout-default-save-button"
            type="button"
            :disabled="dashboardLayoutPending || !dashboardLayoutDefaultForm.targetId || !dashboardLayoutDefaultForm.presetId"
            @click="$emit('save-dashboard-layout-default')"
          >
            Save Default Preset
          </button>
        </div>
        <ul class="compact-list dashboard-default-list" data-testid="dashboard-layout-default-list">
          <li v-for="item in dashboardLayoutDefaults" :key="`${item.targetType}-${item.targetId}`">
            <span class="list-main">
              <b>{{ item.targetType }} {{ item.targetId }}</b>
              <small>{{ item.presetName || item.presetId }} / {{ item.presetCustom ? 'custom' : 'built-in' }}</small>
            </span>
            <button
              data-testid="dashboard-layout-default-delete-button"
              type="button"
              class="danger"
              :disabled="dashboardLayoutPending"
              @click="$emit('delete-dashboard-layout-default', item)"
            >
              Delete
            </button>
          </li>
          <li v-if="dashboardLayoutDefaults.length === 0" class="empty">No default presets</li>
        </ul>
      </section>
      <ul class="widget-config-list" data-testid="dashboard-widget-list">
        <li
          v-for="(widget, index) in dashboardWidgets"
          :key="widget.id"
          :data-testid="`dashboard-widget-config-${widget.id}`"
          :class="{
            'is-dragging': dashboardWidgetDragIndex === index,
            'is-drop-target': dashboardWidgetDropIndex === index && dashboardWidgetDragIndex !== index,
          }"
          :draggable="!dashboardLayoutPending"
          :aria-grabbed="dashboardWidgetDragIndex === index ? 'true' : 'false'"
          @dragstart="$emit('start-dashboard-widget-drag', index, $event)"
          @dragenter.prevent="$emit('hover-dashboard-widget-drag', index)"
          @dragover.prevent
          @drop.prevent="$emit('drop-dashboard-widget', index, $event)"
          @dragend="$emit('end-dashboard-widget-drag')"
        >
          <span>
            <span class="drag-grip" data-testid="dashboard-widget-drag-handle" aria-hidden="true">::</span>
            <strong>{{ dashboardWidgetTitle(widget.id) }}</strong>
            <small>{{ widget.enabled ? t('dashboard.visible') : t('dashboard.hidden') }} / {{ dashboardWidgetSizeLabel(widget.size) }} / {{ dashboardWidgetToneLabel(widget) }} / {{ dashboardWidgetRefreshIntervalLabel(widget) }}</small>
            <small data-testid="dashboard-widget-access-mode">{{ dashboardWidgetAccessLabel(widget.id) }}</small>
          </span>
          <span class="widget-actions">
            <button data-testid="dashboard-widget-move-down-button" type="button" class="ghost" :disabled="dashboardLayoutPending || index === dashboardWidgets.length - 1" @click="$emit('move-dashboard-widget', index, 1)">{{ t('dashboard.down') }}</button>
            <button data-testid="dashboard-widget-move-up-button" type="button" class="ghost" :disabled="dashboardLayoutPending || index === 0" @click="$emit('move-dashboard-widget', index, -1)">{{ t('dashboard.up') }}</button>
            <button data-testid="dashboard-widget-size-button" type="button" class="ghost" :disabled="dashboardLayoutPending" @click="$emit('toggle-dashboard-widget-size', widget.id)">
              {{ t('dashboard.size') }}
            </button>
            <label class="widget-option-control" data-testid="dashboard-widget-section-control">
              <span>{{ t('dashboard.section') }}</span>
              <select
                data-testid="dashboard-widget-section-select"
                :value="dashboardWidgetSection(widget)"
                :disabled="dashboardLayoutPending"
                @change="$emit('update-dashboard-widget-section', widget.id, $event.target.value)"
              >
                <option v-for="section in dashboardWidgetSections" :key="section.id" :value="section.id">
                  {{ section.label }}
                </option>
              </select>
            </label>
            <label
              v-for="option in dashboardWidgetConfigOptions(widget.id)"
              :key="`${widget.id}-${option.key}`"
              class="widget-option-control"
              data-testid="dashboard-widget-option-control"
            >
              <span>{{ option.label }}</span>
              <select
                data-testid="dashboard-widget-option-select"
                :value="dashboardWidgetOptionValue(widget, option.key)"
                :disabled="dashboardLayoutPending"
                @change="$emit('update-dashboard-widget-option', widget.id, option.key, $event.target.value)"
              >
                <option v-for="value in option.values" :key="value" :value="value">
                  {{ value }}
                </option>
              </select>
            </label>
            <button data-testid="dashboard-widget-toggle-button" type="button" class="ghost" :disabled="dashboardLayoutPending" @click="$emit('toggle-dashboard-widget', widget.id)">
              {{ widget.enabled ? t('dashboard.hide') : t('dashboard.show') }}
            </button>
            <button data-testid="dashboard-widget-remove-button" type="button" class="danger" :disabled="dashboardLayoutPending" @click="$emit('remove-dashboard-widget', widget.id)">{{ t('dashboard.remove') }}</button>
          </span>
        </li>
      </ul>
    </template>
  </section>
</template>

<script setup>
import { useI18n } from '../../utils/i18n.js'

const { t } = useI18n()

defineProps({
  dashboardOperationsOpen: { type: Boolean, required: true },
  dashboardEditMode: { type: Boolean, required: true },
  dashboardLayoutPending: { type: Boolean, required: true },
  dashboardLayoutSyncLabel: { type: String, required: true },
  visibleDashboardWidgets: { type: Array, required: true },
  dashboardLoading: { type: Boolean, required: true },
  dashboardLoadError: { type: String, required: true },
  dashboardWidgetToAdd: { type: String, required: true },
  availableDashboardWidgetGroups: { type: Array, required: true },
  dashboardWidgetCategoryLabel: { type: Function, required: true },
  categoryTestId: { type: Function, required: true },
  dashboardLayoutPresetToApply: { type: String, required: true },
  dashboardLayoutPresets: { type: Array, required: true },
  canDeleteDashboardLayoutPreset: { type: Boolean, required: true },
  canExportDashboardLayoutPreset: { type: Boolean, required: true },
  canExportDashboardLayoutPresetBundle: { type: Boolean, required: true },
  canCreateDashboardLayoutPreset: { type: Boolean, required: true },
  dashboardLayoutPresetForm: { type: Object, required: true },
  canUpdateDashboardLayoutPreset: { type: Boolean, required: true },
  canImportDashboardLayoutPreset: { type: Boolean, required: true },
  canImportDashboardLayoutPresetBundle: { type: Boolean, required: true },
  canManageDashboardLayoutDefaults: { type: Boolean, required: true },
  dashboardLayoutDefaultForm: { type: Object, required: true },
  dashboardLayoutDefaultTargetOptions: { type: Array, required: true },
  dashboardLayoutDefaults: { type: Array, required: true },
  dashboardWidgets: { type: Array, required: true },
  dashboardWidgetDragIndex: { type: Number, required: true },
  dashboardWidgetDropIndex: { type: Number, required: true },
  dashboardWidgetTitle: { type: Function, required: true },
  dashboardWidgetSizeLabel: { type: Function, required: true },
  dashboardWidgetTone: { type: Function, required: true },
  dashboardWidgetToneLabel: { type: Function, required: true },
  dashboardWidgetRefreshIntervalLabel: { type: Function, required: true },
  dashboardWidgetAccessLabel: { type: Function, required: true },
  dashboardWidgetSection: { type: Function, required: true },
  dashboardWidgetSections: { type: Array, required: true },
  dashboardWidgetConfigOptions: { type: Function, required: true },
  dashboardWidgetOptionValue: { type: Function, required: true },
})

defineEmits([
  'toggle-dashboard-operations',
  'open-dashboard-operations',
  'toggle-dashboard-edit-mode',
  'reset-dashboard-widgets',
  'retry-dashboard-load',
  'update-widget-to-add',
  'add-dashboard-widget',
  'add-dashboard-widget-by-id',
  'update-dashboard-layout-preset',
  'apply-dashboard-layout-preset',
  'delete-dashboard-layout-preset',
  'export-dashboard-layout-preset',
  'export-dashboard-layout-preset-bundle',
  'update-dashboard-layout-preset-name',
  'update-dashboard-layout-preset-description',
  'create-dashboard-layout-preset',
  'update-custom-dashboard-layout-preset',
  'import-dashboard-layout-preset',
  'import-dashboard-layout-preset-bundle',
  'update-dashboard-layout-default-target-type',
  'update-dashboard-layout-default-target-id',
  'update-dashboard-layout-default-preset-id',
  'save-dashboard-layout-default',
  'delete-dashboard-layout-default',
  'start-dashboard-widget-drag',
  'hover-dashboard-widget-drag',
  'drop-dashboard-widget',
  'end-dashboard-widget-drag',
  'move-dashboard-widget',
  'toggle-dashboard-widget-size',
  'update-dashboard-widget-section',
  'update-dashboard-widget-option',
  'toggle-dashboard-widget',
  'remove-dashboard-widget',
])
</script>
