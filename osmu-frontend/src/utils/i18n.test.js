import assert from 'node:assert/strict'
import test from 'node:test'
import { i18nMessages, setLocale, t, toggleLocale, useI18n } from './i18n.js'

function collectKeys(obj, prefix = '') {
  const keys = []
  for (const [key, value] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${key}` : key
    if (value && typeof value === 'object') {
      keys.push(...collectKeys(value, next))
    } else {
      keys.push(next)
    }
  }
  return keys.sort()
}

test('i18n defaults to ko and switches cleanly to en', () => {
  setLocale('ko')
  const { locale } = useI18n()
  assert.equal(locale.value, 'ko')
  assert.equal(t('common.refresh'), '새로고침')

  toggleLocale()
  assert.equal(locale.value, 'en')
  assert.equal(t('common.refresh'), 'Refresh')

  setLocale('ko')
  assert.equal(locale.value, 'ko')
})

test('i18n falls back safely for unknown keys', () => {
  setLocale('ko')
  assert.equal(t('nonexistent.key', 'Fallback'), 'Fallback')
  assert.equal(t('nonexistent.key'), 'nonexistent.key')
})

test('i18n ko and en dictionaries have identical key parity', () => {
  const koKeys = collectKeys(i18nMessages.ko)
  const enKeys = collectKeys(i18nMessages.en)
  assert.deepEqual(koKeys, enKeys)
})
