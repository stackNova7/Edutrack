import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { timeIn, todayIn } from '@/lib/dates'
import { useUser } from '@/lib/queries'
import type { Reminder } from '@/lib/types'
import { reminderDetail, reminderTitle } from './reminder-text'

/**
 * Shows a message when a reminder comes in while the page is open, unless the list is open too.
 * Those that were waiting when the page opened only count on the bell.
 */
export function useArrivals(
  reminders: Reminder[] | undefined,
  isListOpen: boolean,
  open: () => void,
) {
  const { timeZone } = useUser()
  const seen = useRef<Set<string>>(undefined)

  useEffect(() => {
    if (!reminders) return
    const before = seen.current
    seen.current = new Set([...(before ?? []), ...reminders.map(({ id }) => id)])
    if (!before || isListOpen) return

    const arrived = reminders.filter(({ id, isRead }) => !isRead && !before.has(id))
    const [first] = arrived
    if (!first) return
    const options = { duration: 10_000, action: { label: 'Open', onClick: open } }
    if (arrived.length > 1) toast(`${arrived.length} new reminders`, options)
    else {
      const description = reminderDetail(first, todayIn(timeZone), timeIn(timeZone))
      toast(reminderTitle(first), { ...options, description })
    }
  }, [reminders, isListOpen, open, timeZone])
}
