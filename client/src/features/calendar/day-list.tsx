import { LoadingRows } from '@/components/ui/status'
import { longDate } from '@/lib/dates'
import type { CalendarEntry } from '@/lib/types'
import { EntryRow } from './entry'
import { useOpenEntry } from './use-open-entry'
import type { ViewProps } from './view-props'

interface DayListProps {
  date: string
  entries: CalendarEntry[]
  status: ViewProps['status']
}

/** Everything due on one day, ready to tick off. */
export function DayList({ date, entries, status }: DayListProps) {
  const { openEntry, openingId } = useOpenEntry()
  if (status === 'error') return <p className="px-5 pb-4 text-muted-foreground">Not loaded.</p>
  if (status === 'pending') return <LoadingRows label={`Loading ${longDate(date)}`} rows={2} />
  if (entries.length === 0) {
    return <p className="px-5 pb-4 text-muted-foreground">Nothing due.</p>
  }
  return (
    <ul className="divide-y">
      {entries.map((entry) => (
        <EntryRow
          key={entry.id}
          entry={entry}
          isOpening={openingId === entry.id}
          onOpen={() => openEntry(entry)}
        />
      ))}
    </ul>
  )
}
