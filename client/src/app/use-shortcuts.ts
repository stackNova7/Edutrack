import { useEffect, useEffectEvent } from 'react'
import { shortcutsAreOn } from '@/lib/device-settings'

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches('input, textarea, select'))

/** Runs `action` when a single key is pressed, unless the person is typing or in a dialog. */
export function useShortcut(key: string, action: () => void) {
  const run = useEffectEvent(action)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== key || event.repeat) return
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (!shortcutsAreOn() || isTyping(event.target)) return
      if (document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]')) return
      event.preventDefault()
      run()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [key])
}
