import type { CalendarEntry } from '@/lib/types'
import { byImportance } from './calendar-view'
import { EntryMark } from './entry'

const MOST = 3

/** What's still open on a day, as marks small enough for a phone's grid. */
export function DayMarks({ entries }: { entries: CalendarEntry[] }) {
  const open = byImportance(entries.filter((entry) => !entry.isDone))
  const shown = open.length > MOST ? open.slice(0, 1) : open
  return (
    <span aria-hidden className="flex h-4 items-center justify-center text-xs tabular-nums">
      {shown.map((entry) => (
        <EntryMark key={entry.id} entry={entry} />
      ))}
      {open.length > MOST && `+${open.length - shown.length}`}
    </span>
  )
}
