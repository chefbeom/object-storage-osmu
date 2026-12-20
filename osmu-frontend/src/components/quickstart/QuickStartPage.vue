<template>
  <section class="quick-start-page" data-testid="quick-start-page">
    <header class="quick-start-header">
      <div>
        <p class="eyebrow">{{ t('quickStart.eyebrow') }}</p>
        <h3>{{ screen === 'start' ? t('quickStart.startTitle') : t('quickStart.settingsTitle') }}</h3>
        <p>{{ screen === 'start' ? t('quickStart.startDesc') : t('quickStart.settingsDesc') }}</p>
      </div>
      <div class="quick-start-tabs" role="tablist" aria-label="Quick Start view">
        <button type="button" :class="{ active: screen === 'start' }" @click="screen = 'start'">{{ t('quickStart.tabStart') }}</button>
        <button type="button" :class="{ active: screen === 'settings' }" data-testid="quick-start-settings-button" @click="screen = 'settings'">{{ t('quickStart.tabSettings') }}</button>
      </div>
    </header>

    <template v-if="screen === 'start'">
      <section class="quick-start-status" aria-label="Quick Start progress">
        <span :class="{ done: Boolean(selectedBucket) }"><b>1</b> {{ t('quickStart.stepStorage') }}</span>
        <i aria-hidden="true"></i>
        <span :class="{ done: Boolean(latestAccessKey) }"><b>2</b> {{ t('quickStart.stepKey') }}</span>
        <i aria-hidden="true"></i>
        <span :class="{ done: Boolean(selectedBucket && latestAccessKey) }"><b>3</b> {{ t('quickStart.stepConnect') }}</span>
      </section>

      <div class="quick-start-grid">
        <article class="quick-step" data-testid="quick-start-storage-step">
          <div class="quick-step-heading">
            <span>01</span>
            <div><p class="eyebrow">{{ t('quickStart.storageEyebrow') }}</p><h4>{{ t('quickStart.storageTitle') }}</h4></div>
            <strong v-if="selectedBucket" class="status-pill up">READY</strong>
          </div>
          <p>{{ t('quickStart.storageDesc') }}</p>
          <form class="quick-form" @submit.prevent="createBucket">
            <label>{{ t('quickStart.bucketName') }}<input v-model.trim="bucketName" data-testid="quick-start-bucket-name" placeholder="my-project-data" /></label>
            <label>{{ t('quickStart.defaultQuota') }}<select v-model.number="settings.quotaGb" data-testid="quick-start-bucket-quota"><option :value="10">10 GB</option><option :value="100">100 GB</option><option :value="1000">1 TB</option></select></label>
            <button data-testid="quick-start-create-bucket" type="submit" :disabled="!bucketName">{{ t('quickStart.createBucketBtn') }}</button>
            <small v-if="!bucketName" class="quick-hint">{{ t('quickStart.bucketHint') }}</small>
          </form>
          <div v-if="selectedBucket" class="quick-result"><span>{{ t('quickStart.activeBucket') }}</span><strong>{{ selectedBucket }}</strong></div>
        </article>

        <article class="quick-step" data-testid="quick-start-key-step">
          <div class="quick-step-heading">
            <span>02</span>
            <div><p class="eyebrow">{{ t('quickStart.keyEyebrow') }}</p><h4>{{ t('quickStart.keyTitle') }}</h4></div>
            <strong v-if="latestAccessKey" class="status-pill up">ISSUED</strong>
          </div>
          <p>{{ t('quickStart.keyDesc') }}</p>
          <form class="quick-form" @submit.prevent="createAccessKey">
            <label>{{ t('quickStart.keyName') }}<input v-model.trim="keyName" data-testid="quick-start-key-name" placeholder="my-app-key" /></label>
            <label>{{ t('quickStart.permission') }}<select v-model="settings.permission"><option value="READ_WRITE">{{ t('quickStart.permReadWrite') }}</option><option value="READ_ONLY">{{ t('quickStart.permReadOnly') }}</option></select></label>
            <button data-testid="quick-start-create-key" type="submit" :disabled="!selectedBucket || !keyName">{{ t('quickStart.issueKeyBtn') }}</button>
            <small v-if="!selectedBucket" class="quick-hint">{{ t('quickStart.keyHintNoBucket') }}</small>
            <small v-else-if="!keyName" class="quick-hint">{{ t('quickStart.keyHintNoName') }}</small>
          </form>
          <div v-if="latestAccessKey" class="quick-result"><span>Access Key</span><code data-testid="quick-start-access-key">{{ latestAccessKey }}</code></div>
          <div v-if="newSecretKey" class="quick-secret" data-testid="quick-start-secret-key">
            <span>{{ t('quickStart.secretWarning') }}</span><code>{{ newSecretKey }}</code><button type="button" class="ghost" @click="copy(newSecretKey, 'secret')">{{ copiedTarget === 'secret' ? t('common.copied') : t('common.copy') }}</button>
          </div>
        </article>

        <article class="quick-step quick-connect-step" data-testid="quick-start-connect-step">
          <div class="quick-step-heading"><span>03</span><div><p class="eyebrow">{{ t('quickStart.connectEyebrow') }}</p><h4>{{ t('quickStart.connectTitle') }}</h4></div></div>
          <p>{{ t('quickStart.connectDesc') }}</p>
          <pre><code>{{ connectionExample }}</code></pre>
          <div class="quick-connect-actions">
            <button type="button" class="ghost" data-testid="quick-start-copy-example" @click="copy(connectionExample, 'example')">{{ copiedTarget === 'example' ? t('common.copied') : t('quickStart.copyExample') }}</button>
            <button type="button" :disabled="!selectedBucket" @click="$emit('open-objects')">{{ t('quickStart.uploadFiles') }}</button>
          </div>
        </article>
      </div>
      <QuickStartGuide />
    </template>

    <section v-else class="quick-settings" data-testid="quick-start-settings">
      <div class="quick-settings-copy"><p class="eyebrow">{{ t('quickStart.defaultsEyebrow') }}</p><h4>{{ t('quickStart.defaultsTitle') }}</h4><p>{{ t('quickStart.defaultsDesc') }}</p></div>
      <form class="quick-settings-form" @submit.prevent="saveSettings">
        <label>{{ t('quickStart.defaultQuota') }}<select v-model.number="settings.quotaGb"><option :value="10">10 GB</option><option :value="100">100 GB</option><option :value="1000">1 TB</option></select></label>
        <label>{{ t('quickStart.permission') }}<select v-model="settings.permission"><option value="READ_WRITE">{{ t('quickStart.permReadWrite') }}</option><option value="READ_ONLY">{{ t('quickStart.permReadOnly') }}</option></select></label>
        <label>{{ t('quickStart.clientExample') }}<select v-model="settings.client"><option value="aws">AWS CLI</option><option value="python">Python (boto3)</option></select></label>
        <button data-testid="quick-start-save-settings" type="submit">{{ t('quickStart.saveSettings') }}</button>
      </form>
      <p v-if="settingsSaved" class="quick-settings-saved" role="status">{{ t('quickStart.savedNotice') }}</p>
    </section>
  </section>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import QuickStartGuide from './QuickStartGuide.vue'
import { useI18n } from '../../utils/i18n.js'

const { t } = useI18n()

const props = defineProps({
  selectedBucket: { type: String, default: '' },
  latestAccessKey: { type: String, default: '' },
  newSecretKey: { type: String, default: '' },
  s3ClientConfig: { type: Object, required: true },
})

const emit = defineEmits(['create-bucket', 'create-access-key', 'open-objects'])
const storedSettings = loadSettings()
const screen = ref('start')
const bucketName = ref('')
const keyName = ref('my-app-key')
const settingsSaved = ref(false)
const copiedTarget = ref('')
const settings = reactive(storedSettings)

const connectionExample = computed(() => {
  const endpoint = props.s3ClientConfig.endpoint || 'http://localhost:9000'
  const bucket = props.selectedBucket || '<YOUR_BUCKET>'
  if (settings.client === 'python') {
    return `import boto3\n\ns3 = boto3.client('s3', endpoint_url='${endpoint}')\ns3.upload_file('hello.txt', '${bucket}', 'hello.txt')`
  }
  return `aws s3 cp hello.txt s3://${bucket}/hello.txt --endpoint-url ${endpoint}`
})

function createBucket() {
  emit('create-bucket', { name: bucketName.value, quotaGb: settings.quotaGb })
}

function createAccessKey() {
  emit('create-access-key', {
    name: keyName.value,
    permissions: settings.permission === 'READ_ONLY' ? ['READ'] : ['READ', 'WRITE'],
  })
}

function saveSettings() {
  window.localStorage.setItem('osmu.quick-start.settings.v1', JSON.stringify(settings))
  settingsSaved.value = true
  window.setTimeout(() => { settingsSaved.value = false }, 1800)
}

async function copy(value, target = '') {
  try {
    await navigator.clipboard.writeText(value)
    if (target) {
      copiedTarget.value = target
      window.setTimeout(() => {
        if (copiedTarget.value === target) copiedTarget.value = ''
      }, 1800)
    }
  } catch { /* clipboard access is optional */ }
}

function loadSettings() {
  try {
    const stored = JSON.parse(window.localStorage.getItem('osmu.quick-start.settings.v1') || '{}')
    return { quotaGb: [10, 100, 1000].includes(Number(stored.quotaGb)) ? Number(stored.quotaGb) : 100, permission: stored.permission === 'READ_ONLY' ? 'READ_ONLY' : 'READ_WRITE', client: stored.client === 'python' ? 'python' : 'aws' }
  } catch {
    return { quotaGb: 100, permission: 'READ_WRITE', client: 'aws' }
  }
}
</script>

<style scoped>
.quick-start-page { display: grid; gap: 18px; min-width: 0; }
.quick-start-header { display: flex; align-items: center; justify-content: space-between; gap: 18px; padding-bottom: 16px; border-bottom: 1px solid var(--border-subtle); }
.quick-start-header h3 { margin: 4px 0 6px; color: var(--text-heading); font-size: 22px; font-weight: 800; letter-spacing: 0; }
.quick-start-header p:last-child { margin: 0; color: var(--text-muted); }
.quick-start-tabs { display: flex; gap: 6px; padding: 4px; border: 1px solid var(--border-subtle); border-radius: 10px; background: var(--bg-panel); }
.quick-start-tabs button { min-height: 32px; padding: 6px 14px; border: 0; border-radius: 7px; background: transparent; color: var(--text-muted); }
.quick-start-tabs button.active { background: var(--accent-cyan); color: #04111a; font-weight: 800; }
.quick-start-status { display: flex; align-items: center; max-width: 720px; color: var(--text-muted); font-size: 13px; font-weight: 700; }
.quick-start-status span { display: inline-flex; align-items: center; gap: 8px; white-space: nowrap; }
.quick-start-status b { display: grid; width: 24px; height: 24px; place-items: center; border: 1px solid var(--border-strong); border-radius: 50%; background: var(--bg-panel); color: var(--text-muted); font-size: 11px; }
.quick-start-status span.done { color: var(--accent-green); }
.quick-start-status span.done b { border-color: var(--accent-green); background: var(--accent-green-soft); color: var(--accent-green); }
.quick-start-status i { flex: 1; height: 1px; margin: 0 10px; background: var(--border-subtle); }
.quick-start-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; align-items: stretch; }
.quick-step { display: grid; align-content: start; gap: 15px; min-width: 0; padding: 20px; border: 1px solid var(--border-subtle); border-top: 2px solid var(--accent-cyan); border-radius: 10px; background: var(--bg-panel); box-shadow: var(--shadow-panel); }
.quick-step-heading { display: grid; grid-template-columns: 34px minmax(0, 1fr) auto; gap: 10px; align-items: start; }
.quick-step-heading > span { display: grid; width: 28px; height: 28px; place-items: center; border-radius: 50%; border: 1px solid var(--border-strong); background: var(--accent-cyan-soft); color: var(--accent-cyan); font-size: 11px; font-weight: 800; }
.quick-step-heading h4 { margin: 3px 0 0; color: var(--text-heading); font-size: 16px; font-weight: 800; }
.quick-step > p { min-height: 44px; margin: 0; color: var(--text-muted); line-height: 1.55; }
.quick-form { display: grid; gap: 11px; }
.quick-form label, .quick-settings-form label { display: grid; gap: 5px; color: var(--text-muted); font-size: 11px; font-weight: 800; text-transform: uppercase; }
.quick-form button { margin-top: 4px; }
.quick-hint { color: var(--text-muted); font-size: 12px; line-height: 1.4; }
.quick-result, .quick-secret { display: grid; gap: 5px; padding-top: 13px; border-top: 1px solid var(--border-subtle); }
.quick-result span, .quick-secret span { color: var(--text-muted); font-size: 11px; font-weight: 800; }
.quick-result code, .quick-secret code { overflow: hidden; color: var(--accent-cyan); font-size: 12px; overflow-wrap: anywhere; }
.quick-secret { border: 1px solid var(--accent-amber-border); border-left: 3px solid var(--accent-amber); border-radius: 8px; padding: 11px; background: var(--accent-amber-soft); }
.quick-secret code { color: var(--accent-amber); }
.quick-secret button { justify-self: start; }
.quick-connect-step { background: var(--bg-panel); border-top-color: var(--accent-green); }
.quick-connect-step pre { min-height: 118px; margin: 0; padding: 14px; overflow-x: auto; border: 1px solid var(--border-subtle); border-radius: 8px; background: var(--code-bg); color: var(--code-fg); font-size: 12px; line-height: 1.6; white-space: pre-wrap; word-break: break-word; }
.quick-connect-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.quick-settings { display: grid; grid-template-columns: minmax(0, .85fr) minmax(320px, 1.15fr); gap: 26px; padding: 24px; border: 1px solid var(--border-subtle); border-radius: 10px; background: var(--bg-panel); }
.quick-settings h4 { margin: 4px 0 9px; color: var(--text-heading); font-size: 19px; font-weight: 800; }
.quick-settings-copy p:last-child { margin: 0; color: var(--text-muted); line-height: 1.6; }
.quick-settings-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; align-content: start; }
.quick-settings-form button { align-self: end; }
.quick-settings-saved { grid-column: 1 / -1; margin: 0; color: var(--accent-green); font-weight: 800; }
@media (max-width: 1180px) { .quick-start-grid { grid-template-columns: 1fr 1fr; }.quick-connect-step { grid-column: span 2; }.quick-settings { grid-template-columns: 1fr; } }
@media (max-width: 700px) { .quick-start-header { align-items: stretch; flex-direction: column; }.quick-start-tabs { align-self: start; }.quick-start-grid, .quick-settings-form { grid-template-columns: 1fr; }.quick-connect-step { grid-column: span 1; }.quick-step > p { min-height: 0; }.quick-settings { padding: 18px; }.quick-start-status { overflow-x: auto; }.quick-start-status i { min-width: 22px; }.quick-start-status span { font-size: 12px; } }
</style>
