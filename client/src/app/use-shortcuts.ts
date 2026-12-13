import { useEffect, useEffectEvent } from 'react'
import { shortcutsAreOn } from '@/lib/device-settings'

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches('input, textarea, select'))

const isDialogOpen = () =>
  document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]') !== null

function useKeyDown(onKeyDown: (event: KeyboardEvent) => void) {
  const run = useEffectEvent(onKeyDown)
  useEffect(() => {
    const listener = (event: KeyboardEvent) => run(event)
    document.addEventListener('keydown', listener)
    return () => document.removeEventListener('keydown', listener)
  }, [])
}

/** Runs `action` when a single key is pressed, unless the person is typing or in a dialog. */
export function useShortcut(key: string, action: () => void) {
  useKeyDown((event) => {
    if (event.key.toLowerCase() !== key || event.repeat) return
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (!shortcutsAreOn() || isTyping(event.target) || isDialogOpen()) return
    event.preventDefault()
    action()
  })
}

const isMac = /mac/i.test(navigator.platform)
export const PALETTE_KEYS = isMac
  ? { label: '⌘K', name: 'Meta+K' }
  : { label: 'Ctrl K', name: 'Control+K' }

/**
 * Opens and closes the palette with Ctrl+K, or ⌘K on a Mac. Holding a second key rules out
 * accidents, so this one works while typing too and can't be turned off. It leaves other
 * dialogs alone, because they may hold unsaved work.
 */
export function usePaletteShortcut(isOpen: boolean, toggle: () => void) {
  useKeyDown((event) => {
    const isHeld = isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey
    if (!isHeld || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return
    // Otherwise the browser's own Ctrl+K would move the focus to its address bar.
    event.preventDefault()
    if (event.repeat || (!isOpen && isDialogOpen())) return
    toggle()
  })
}
