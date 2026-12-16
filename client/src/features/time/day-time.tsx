import { PlusIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { LoadError } from '@/components/ui/status'
import { formatTime, timeRange } from '@/lib/dates'
import { useTimeEntries } from '@/lib/queries'
import { entryTitle, spentLabel } from './time-labels'
import { useTimeSheet } from './time-sheet-context'

/** The time tracked on one day, beside what was planned for it, to read and to fix. */
export function DayTime({ date }: { date: string }) {
  const records = useTimeEntries({ from: date, to: date })
  const { addTime, editTime } = useTimeSheet()
  const entries = records.data?.entries ?? []

  return (
    <section aria-labelledby="day-time-heading">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="day-time-heading" className="text-xl">
          Time tracked
        </h2>
        {records.data && records.data.totalSeconds > 0 && (
          <p className="text-muted-foreground tabular-nums">
            {spentLabel(records.data.totalSeconds)}
          </p>
        )}
      </div>
      {records.isError ? (
        <LoadError
          className="px-0"
          title="Your tracked time didn’t load"
          error={records.error}
          onRetry={() => void records.refetch()}
        />
      ) : (
        <>
          {records.data && entries.length === 0 && (
            <p className="mt-1 text-muted-foreground">
              Nothing tracked on this day. Start the timer as you begin, or add time you spent.
            </p>
          )}
          <ul className="mt-2 -mx-2">
            {entries.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => editTime(entry)}
                  className="flex min-h-11 w-full items-start justify-between gap-3 rounded-md px-2 py-2 text-left transition-colors duration-150 hover:bg-foreground/7"
                >
                  <span className="min-w-0">
                    <span className="block break-words">{entryTitle(entry)}</span>
                    <span className="block text-sm text-muted-foreground tabular-nums">
                      {entry.end && entry.end < entry.start
                        ? `${formatTime(entry.start)} to ${formatTime(entry.end)} the next day`
                        : timeRange(entry.start, entry.end ?? entry.start)}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                    {spentLabel(entry.seconds ?? 0)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Button variant="outline" size="small" className="mt-1" onClick={() => addTime({ date })}>
            <PlusIcon aria-hidden weight="bold" />
            Add time
          </Button>
        </>
      )}
    </section>
  )
}
