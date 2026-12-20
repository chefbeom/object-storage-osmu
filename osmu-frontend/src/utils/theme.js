import { computed, ref } from 'vue'

const THEME_STORAGE_KEY = 'osmu.ui.theme.v1'
const theme = ref(readStoredTheme())

function readStoredTheme() {
  if (typeof window === 'undefined') {
    return 'dark'
  }
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    return saved === 'light' || saved === 'dark' ? saved : 'dark'
  } catch {
    return 'dark'
  }
}

export function applyTheme(nextTheme = theme.value) {
  const normalized = nextTheme === 'light' ? 'light' : 'dark'
  theme.value = normalized
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = normalized
    document.documentElement.style.colorScheme = normalized
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, normalized)
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }
}

export function initTheme() {
  applyTheme(readStoredTheme())
}

export function useTheme() {
  const isDark = computed(() => theme.value === 'dark')
  function toggleTheme() {
    applyTheme(theme.value === 'dark' ? 'light' : 'dark')
  }
  return {
    theme,
    isDark,
    setTheme: applyTheme,
    toggleTheme,
  }
}
