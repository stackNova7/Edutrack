import { type FocusEvent, useEffect, useRef } from 'react'

/**
 * Keeps a keyboard user's place when the row they were on leaves the list, as a ticked-off one
 * does: the focus goes to the row that took its place, or to the list once it's empty.
 */
export function useKeepPlace(data: unknown) {
  const list = useRef<HTMLElement>(null)
  const row = useRef(-1)
  const rows = () => [...(list.current?.querySelectorAll(':scope > ul > li') ?? [])]

  useEffect(() => {
    if (row.current < 0 || document.activeElement !== document.body) return
    const next = rows()[Math.min(row.current, rows().length - 1)]
    const target = next?.querySelector<HTMLElement>('input, button, a') ?? list.current
    target?.focus()
  }, [data])

  return {
    ref: list,
    tabIndex: -1,
    onFocus: (event: FocusEvent<HTMLElement>) => {
      row.current = rows().findIndex((item) => item.contains(event.target))
    },
    onBlur: (event: FocusEvent<HTMLElement>) => {
      // Leaving on purpose. A row that was removed isn't in the page any more.
      if (event.target.isConnected) row.current = -1
    },
  }
}
