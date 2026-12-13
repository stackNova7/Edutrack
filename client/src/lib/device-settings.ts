import { useSyncExternalStore } from 'react'

/** A choice kept in this browser only. Works for the visit even where storage is blocked. */
function deviceSetting<T extends string>(
  key: string,
  options: readonly T[],
  fallback: T,
  apply: (value: T) => void = () => {},
) {
  const listeners = new Set<() => void>()
  const read = () => {
    try {
      const saved = localStorage.getItem(key)
      return options.find((option) => option === saved) ?? fallback
    } catch {
      return fallback
    }
  }

  let value = read()
  const change = (next: T) => {
    value = next
    apply(next)
    listeners.forEach((listener) => listener())
  }
  // Keeps other open tabs in step.
  window.addEventListener('storage', (event) => {
    if (event.key === key) change(read())
  })

  return {
    get: () => value,
    set(next: T) {
      try {
        localStorage.setItem(key, next)
      } catch {
        // Not saved, but it still applies until the page closes.
      }
      change(next)
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

type DeviceSetting<T extends string> = ReturnType<typeof deviceSetting<T>>
const useSetting = <T extends string>(setting: DeviceSetting<T>) =>
  [useSyncExternalStore(setting.subscribe, setting.get), setting.set] as const

const THEMES = ['system', 'light', 'dark'] as const
export type Theme = (typeof THEMES)[number]
export const THEME_LABELS: Record<Theme, string> = {
  system: 'Same as this device',
  light: 'Light',
  dark: 'Dark',
}

const deviceIsDark = window.matchMedia('(prefers-color-scheme: dark)')
const applyTheme = (theme: Theme) => {
  const dark = theme === 'dark' || (theme === 'system' && deviceIsDark.matches)
  document.documentElement.classList.toggle('dark', dark)
}

// The script in index.html reads the same key, so the first paint is already in the right theme.
const theme = deviceSetting('edutrack-theme', THEMES, 'system', applyTheme)
applyTheme(theme.get())
deviceIsDark.addEventListener('change', () => applyTheme(theme.get()))
export const useTheme = () => useSetting(theme)

// Which way My Tasks was last looked at, so it opens that way the next time.
const taskLayout = deviceSetting('edutrack-task-layout', ['list', 'board'] as const, 'list')
export const useTaskLayout = () => useSetting(taskLayout)

// The session cookies can't be read here, so this remembers whether anyone was signed in. New
// visitors then see the landing page at once, without waiting for the API to say who they are.
const account = deviceSetting('edutrack-account', ['known', 'none'] as const, 'none')
export const hasKnownAccount = () => account.get() === 'known'
export const rememberAccount = (isKnown: boolean) => {
  if (isKnown !== hasKnownAccount()) account.set(isKnown ? 'known' : 'none')
}

/**
 * One-letter shortcuts can clash with speech control and other tools, so people can turn
 * them off (WCAG 2.1.4).
 */
const shortcuts = deviceSetting('edutrack-shortcuts', ['on', 'off'] as const, 'on')
export const useShortcutSetting = () => useSetting(shortcuts)
export const shortcutsAreOn = () => shortcuts.get() === 'on'
