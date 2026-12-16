import { cn } from 'cn'
import { Card } from '@/components/ui/status'
import { useRoomyGrid } from '@/lib/use-media'
import { AddToDay } from './add-to-day'
import { DaySection } from './day-section'
import { CalendarTab } from './day-tab-link'
import { EntryButton } from './entry'
import { BlockButton } from './planned-time'
import { useOpenEntry } from './use-open-entry'
import type { ViewProps } from './view-props'

/**
 * Seven days side by side, or one under the other on smaller screens. Deadlines have no length,
 * so each day is a list by time. An hour grid would be almost empty.
 */
export function WeekView(props: ViewProps) {
  const week = props.weeks[0] ?? []
  return useRoomyGrid() ? (
    <WeekColumns {...props} week={week} />
  ) : (
    <Card className="mt-4 divide-y overflow-clip">
      {week.map((date) => (
        <DaySection key={date} date={date} {...props} />
      ))}
    </Card>
  )
}

function WeekColumns({ week, ...props }: ViewProps & { week: string[] }) {
  const { openEntry, openingId } = useOpenEntry()
  return (
    <ol className="mt-4 grid grid-cols-7">
      {week.map((date, index) => (
        <li key={date} className="flex min-w-0 flex-col justify-end">
          <CalendarTab date={date} {...props} />
          <div
            className={cn(
              'relative min-h-96 flex-1 overflow-clip border border-r-0 bg-card p-1 pb-12',
              index === 0 && 'rounded-bl-xl',
              index === 6 && 'rounded-br-xl border-r',
            )}
          >
            <div className="pointer-events-none relative z-10 grid grid-cols-1 gap-1 *:pointer-events-auto">
              {props.entriesOn(date).map((entry) => (
                <EntryButton
                  key={entry.id}
                  lines={3}
                  showDetails
                  entry={entry}
                  isOpening={openingId === entry.id}
                  onOpen={() => openEntry(entry)}
                />
              ))}
              {props.blocksOn(date).map((block) => (
                <BlockButton key={block.id} block={block} />
              ))}
            </div>
            <AddToDay date={date} inGrid="week" />
          </div>
        </li>
      ))}
    </ol>
  )
}
