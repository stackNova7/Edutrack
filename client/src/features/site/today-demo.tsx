import { useState } from 'react'
import { TickRow } from '@/components/tick-row'
import { Card } from '@/components/ui/status'
import { tickLabel } from '@/features/academics/labels'
import { EntryDetails } from '@/features/calendar/entry'
import { QuickAdd } from '@/features/dashboard/quick-add'
import { WeekProgress } from '@/features/dashboard/week-progress'
import { addDays, dayLabel, weekOf } from '@/lib/dates'
import type { CalendarEntry } from '@/lib/types'
import { typedTask } from './example-planner'

/** What the example student had finished on each day, Monday first. */
const FINISHED = [2, 3, 1, 4, 2, 3, 1]

interface TodayDemoProps {
  today: string
  entries: CalendarEntry[]
}

/** The dashboard with the example planner in it. It works, but forgets everything. */
export function TodayDemo({ today, entries }: TodayDemoProps) {
  const [added, setAdded] = useState<CalendarEntry[]>([])
  const [ticked, setTicked] = useState<readonly string[]>([])
  const dueToday = [...entries.filter((entry) => entry.due.date === today), ...added]
  const toggle = (id: string) =>
    setTicked((now) => (now.includes(id) ? now.filter((other) => other !== id) : [...now, id]))

  return (
    <div className="grid items-start gap-8 rounded-xl border bg-background p-3 shadow-lift sm:p-6 lg:grid-cols-[1.6fr_1fr] lg:gap-10 lg:p-8">
      <Card aria-labelledby="demo-today" className="min-w-0 overflow-clip">
        <div className="flex items-baseline justify-between gap-4 px-5 pt-5">
          <h3 id="demo-today" className="text-2xl">
            Today
          </h3>
          <p role="status" className="text-muted-foreground tabular-nums">
            {ticked.length} of {dueToday.length} done
          </p>
        </div>
        <QuickAdd
          onAdd={(title) =>
            setAdded((now) => [...now, typedTask(title, `typed ${now.length}`, today)])
          }
        />
        <ul className="divide-y border-t">
          {dueToday.map((entry) => {
            const isDone = ticked.includes(entry.id)
            return (
              <TickRow
                key={entry.id}
                title={entry.title}
                tick={{
                  label:
                    entry.kind === 'academic' ? tickLabel(entry) : `Mark “${entry.title}” as done`,
                  onTick: () => toggle(entry.id),
                }}
                isDone={isDone}
              >
                <EntryDetails entry={entry} isDone={isDone} />
              </TickRow>
            )
          })}
        </ul>
      </Card>
      <div className="grid min-w-0 gap-9 px-2 pb-3 lg:px-0 lg:pt-5 lg:pb-0">
        <WeekProgress
          today={today}
          week={exampleWeek(today, entries, ticked.length, dueToday.length)}
        />
        <ComingUp today={today} entries={entries} />
      </div>
    </div>
  )
}

function exampleWeek(today: string, entries: CalendarEntry[], ticked: number, dueToday: number) {
  const dates = weekOf(today, 'mon')
  const days = dates.map((date, day) => ({
    date,
    completed: date < today ? (FINISHED[day] ?? 0) : date === today ? ticked : 0,
  }))
  const completed = days.reduce((sum, day) => sum + day.completed, 0)
  const ahead = entries.filter(({ due }) => due.date > today && dates.includes(due.date)).length
  return {
    from: dates[0] ?? today,
    to: dates[6] ?? today,
    completed,
    days,
    due: { completed, total: completed - ticked + dueToday + ahead },
  }
}

function ComingUp({ today, entries }: TodayDemoProps) {
  const next = entries.filter(({ due }) => due.date > today && due.date <= addDays(today, 7))
  return (
    <section aria-labelledby="demo-next">
      <h3 id="demo-next" className="text-xl">
        Next 7 days
      </h3>
      <dl className="mt-2 grid grid-cols-[6.5rem_1fr] gap-x-2">
        {next.map((entry) => (
          <div key={entry.id} className="col-span-2 grid grid-cols-subgrid py-1.5">
            <dt className="font-medium text-muted-foreground">{dayLabel(entry.due.date, today)}</dt>
            <dd>{entry.title}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
