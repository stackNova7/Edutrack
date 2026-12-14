import { DayTabLink } from '@/components/day-tab'
import { describeDay } from './calendar-view'
import { DayMarks } from './day-marks'
import type { ViewProps } from './view-props'

interface CalendarTabProps extends Pick<
  ViewProps,
  'today' | 'entriesOn' | 'blocksOn' | 'addressOf'
> {
  date: string
  /** On the day view: the tab of the day itself. */
  isOpen?: boolean
  showMarks?: boolean
}

/** The tab that opens a day of the week on screen. */
export function CalendarTab({ date, today, isOpen, showMarks, ...props }: CalendarTabProps) {
  const entries = props.entriesOn(date)
  return (
    <DayTabLink
      {...{ date, today, isOpen }}
      to={props.addressOf({ view: 'day', date })}
      description={describeDay(date, today, entries, props.blocksOn(date))}
    >
      {showMarks && <DayMarks entries={entries} />}
    </DayTabLink>
  )
}
