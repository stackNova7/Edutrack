import { PlusIcon, StopIcon, TimerIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { useTimeEntries, useUser } from '@/lib/queries'
import type { Task } from '@/lib/types'
import { useClock } from '@/lib/use-clock'
import { elapsedLabel, spentLabel, whenLabel } from './time-labels'
import { useFocusTimer } from './use-focus-timer'
import { useTimeSheet } from './time-sheet-context'

const ENTRIES_SHOWN = 4

/** The time spent on a task, a timer for it, and its records to fix. */
export function TaskTime({ task }: { task: Pick<Task, 'id' | 'title'> }) {
  const { timeZone } = useUser()
  const { today } = useClock(timeZone)
  const records = useTimeEntries({ taskId: task.id })
  const timer = useFocusTimer()
  const { addTime, editTime } = useTimeSheet()
  const isTimingThis = timer.entry?.task?.id === task.id
  const entries = records.data?.entries ?? []
  const total = (records.data?.totalSeconds ?? 0) + (isTimingThis ? timer.seconds : 0)

  return (
    <section aria-labelledby="task-time-heading" className="mt-6 border-t pt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 id="task-time-heading" className="text-sm font-semibold">
          Time spent
        </h3>
        <p className="text-sm text-muted-foreground tabular-nums">
          {records.isPending
            ? 'Loading…'
            : records.isError
              ? 'Didn’t load'
              : total === 0
                ? 'None yet'
                : spentLabel(total)}
        </p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {isTimingThis ? (
          <Button variant="outline" aria-disabled={timer.isBusy} onClick={timer.stop}>
            <StopIcon aria-hidden weight="fill" />
            Stop timer
            <span className="font-normal text-muted-foreground tabular-nums">
              {elapsedLabel(timer.seconds)}
            </span>
          </Button>
        ) : (
          <Button
            variant="outline"
            aria-disabled={timer.isBusy}
            onClick={() => timer.start({ taskId: task.id, title: task.title })}
          >
            <TimerIcon aria-hidden />
            Start timer
          </Button>
        )}
        <Button variant="ghost" onClick={() => addTime({ task })}>
          <PlusIcon aria-hidden weight="bold" />
          Add time
        </Button>
      </div>
      {entries.length > 0 && (
        <ul className="mt-3 -mx-2">
          {entries.slice(0, ENTRIES_SHOWN).map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                onClick={() => editTime(entry)}
                className="flex min-h-11 w-full flex-wrap items-center justify-between gap-x-3 rounded-md px-2 text-left text-sm transition-colors duration-150 hover:bg-foreground/7"
              >
                <span>
                  {whenLabel(entry, today)}
                  {entry.label && <span className="text-muted-foreground"> · {entry.label}</span>}
                </span>
                <span className="text-muted-foreground tabular-nums">
                  {spentLabel(entry.seconds ?? 0)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {entries.length > ENTRIES_SHOWN && (
        <p className="mt-1 text-sm text-muted-foreground">
          And {entries.length - ENTRIES_SHOWN} earlier.
        </p>
      )}
    </section>
  )
}
