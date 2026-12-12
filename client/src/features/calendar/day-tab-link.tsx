import { cn } from 'cn'
import { Link } from 'react-router'
import { dayTab } from '@/components/day-tab'
import { dayNumber, formatDate } from '@/lib/dates'
import { describeDay } from './calendar-view'
import { DayMarks } from './day-marks'
import type { ViewProps } from './view-props'

interface DayTabLinkProps extends Pick<ViewProps, 'today' | 'entriesOn' | 'addressOf'> {
  date: string
  /** On the day view: the tab of the day itself, which stands taller than the rest. */
  isOpen?: boolean
  showMarks?: boolean
}

/** A day's tab above the week or the day it belongs to. Orange is always today. */
export function DayTabLink({ date, today, isOpen, showMarks, ...props }: DayTabLinkProps) {
  const entries = props.entriesOn(date)
  const isToday = date === today
  return (
    <Link
      to={props.addressOf({ view: 'day', date })}
      aria-current={isOpen ? 'page' : undefined}
      className={cn(
        dayTab,
        'grid w-full justify-items-center pt-1.5 -outline-offset-3 transition-colors duration-150',
        isOpen ? 'pb-4' : 'pb-2',
        isToday && 'border-transparent bg-primary text-primary-foreground hover:bg-primary-hover',
        !isToday && (isOpen ? 'bg-card' : 'border-transparent hover:bg-foreground/7'),
      )}
    >
      <span aria-hidden className={cn('text-sm', !isToday && !isOpen && 'text-muted-foreground')}>
        {formatDate(date, { weekday: 'short' })}
      </span>
      <span aria-hidden className="text-xl font-semibold tabular-nums">
        {dayNumber(date)}
      </span>
      <span className="sr-only">{describeDay(date, today, entries)}</span>
      {showMarks && <DayMarks entries={entries} />}
    </Link>
  )
}
