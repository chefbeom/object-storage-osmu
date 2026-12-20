<template>
  <nav class="workspace-section-tabs" :aria-label="label">
    <button
      v-for="(item, idx) in items"
      :key="item.id"
      :data-testid="`workspace-tab-${item.id}`"
      type="button"
      :class="['workspace-section-tab', { active: modelValue === item.id }]"
      :aria-current="modelValue === item.id ? 'page' : undefined"
      @click="$emit('update:modelValue', item.id)"
    >
      <span class="tab-label-row">
        <strong>{{ item.label }}</strong>
        <em aria-hidden="true">{{ String(idx + 1).padStart(2, '0') }}</em>
      </span>
      <small v-if="item.hint">{{ item.hint }}</small>
    </button>
  </nav>
</template>

<script setup>
defineProps({
  modelValue: { type: String, required: true },
  items: { type: Array, required: true },
  label: { type: String, default: 'Workspace sections' },
})

defineEmits(['update:modelValue'])
</script>

<style scoped>
.workspace-section-tabs {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
  max-width: 100%;
  padding: 5px;
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  background: var(--bg-panel);
  overflow-x: auto;
}

.workspace-section-tab {
  display: grid;
  gap: 2px;
  min-width: 104px;
  padding: 8px 13px;
  color: var(--text-muted);
  background: transparent;
  border: 1px solid transparent;
  border-radius: 8px;
  text-align: left;
  white-space: nowrap;
  transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.workspace-section-tab:hover {
  color: var(--text-heading);
  background: var(--bg-hover);
}

.workspace-section-tab.active {
  color: #04111a;
  background: var(--accent-cyan);
  border-color: var(--accent-cyan);
}

.tab-label-row {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
}

.tab-label-row strong {
  font-size: 13px;
  font-weight: 800;
}

.tab-label-row em {
  font-size: 10px;
  font-style: normal;
  font-weight: 800;
  opacity: 0.7;
}

.workspace-section-tab.active .tab-label-row em {
  opacity: 0.85;
}

.workspace-section-tab small {
  color: inherit;
  font-size: 11px;
  font-weight: 600;
  opacity: 0.82;
}

@media (max-width: 700px) {
  .workspace-section-tabs {
    width: 100%;
    flex-wrap: nowrap;
  }
}
</style>
