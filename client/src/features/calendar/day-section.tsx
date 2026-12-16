import { useId } from 'react'
import { longDate } from '@/lib/dates'
import { AddToDay } from './add-to-day'
import { DayList } from './day-list'
import { PlannedTime } from './planned-time'
import type { ViewProps } from './view-props'

interface DaySectionProps extends Pick<ViewProps, 'today' | 'entriesOn' | 'blocksOn' | 'status'> {
  date: string
  title?: string
}

/** One day as a list: its name, a way to add to it, what's due and what's planned. */
export function DaySection({ date, today, title, entriesOn, blocksOn, status }: DaySectionProps) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId}>
      <div className="flex items-center justify-between gap-3 py-2 pr-2 pl-5">
        <h2 id={headingId} className="flex flex-wrap items-center gap-x-2.5 text-lg leading-snug">
          {title ?? longDate(date)}
          {!title && date === today && (
            <span className="rounded-sm bg-primary px-1.5 text-sm tracking-normal text-primary-foreground">
              Today
            </span>
          )}
        </h2>
        <AddToDay date={date} />
      </div>
      <DayList date={date} entries={entriesOn(date)} status={status} />
      <PlannedTime date={date} today={today} blocks={blocksOn(date)} />
    </section>
  )
}
