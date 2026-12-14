import { WeekStrip } from '@/components/day-tab'
import { Card } from '@/components/ui/status'
import { distanceLabel } from './calendar-view'
import { DaySection } from './day-section'
import { CalendarTab } from './day-tab-link'
import type { ViewProps } from './view-props'

/** One day, under the tabs of its week. */
export function DayView(props: ViewProps) {
  const { date } = props.state
  return (
    <>
      <nav aria-label="Days of this week">
        <WeekStrip className="mt-4 border-0 px-1 sm:px-6">
          {props.weeks[0]?.map((day) => (
            <li key={day}>
              <CalendarTab date={day} {...props} isOpen={day === date} showMarks />
            </li>
          ))}
        </WeekStrip>
      </nav>
      <Card className="overflow-clip">
        <DaySection date={date} {...props} title={distanceLabel(date, props.today)} />
      </Card>
    </>
  )
}
