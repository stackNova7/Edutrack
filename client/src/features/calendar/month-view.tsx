import { ClockIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { Link } from 'react-router'
import { Card } from '@/components/ui/status'
import { plannedMinutes, shortHours } from '@/features/planner/timeline'
import { dayNumber, formatDate } from '@/lib/dates'
import { useRoomyGrid } from '@/lib/use-media'
import { AddToDay } from './add-to-day'
import { byImportance, describeDay, isInPeriod } from './calendar-view'
import { DayMarks } from './day-marks'
import { DaySection } from './day-section'
import { EntryButton } from './entry'
import { useOpenEntry } from './use-open-entry'
import type { ViewProps } from './view-props'

/** A month as a grid. Without room for titles, the days get marks and the open day a list. */
export function MonthView(props: ViewProps) {
  const isRoomy = useRoomyGrid()
  const { openEntry, openingId } = useOpenEntry()
  return (
    <>
      <Card className="mt-4 overflow-clip">
        <table className="w-full table-fixed border-collapse">
          <thead>
            <tr>
              {props.weeks[0]?.map((date) => (
                <th
                  key={date}
                  scope="col"
                  className="py-2 text-sm font-medium text-muted-foreground"
                >
                  <span aria-hidden>{formatDate(date, { weekday: 'short' })}</span>
                  <span className="sr-only">{formatDate(date, { weekday: 'long' })}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {props.weeks.map((week) => (
              <tr key={week[0]}>
                {week.map((date) =>
                  isRoomy ? (
                    <RoomyDay key={date} date={date} {...props} {...{ openEntry, openingId }} />
                  ) : (
                    <SmallDay key={date} date={date} {...props} />
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {!isRoomy && (
        <Card className="mt-4 overflow-clip">
          <DaySection date={props.state.date} {...props} />
        </Card>
      )}
    </>
  )
}

const numberStyle = (isToday: boolean, isOutside: boolean) =>
  cn(
    'grid h-7 min-w-7 place-items-center rounded-sm px-1 text-sm whitespace-nowrap tabular-nums',
    isToday && 'bg-primary font-semibold text-primary-foreground',
    isOutside && !isToday && 'text-muted-foreground',
  )

/** "14", and "1 Jan" where a new month starts. */
const numberOf = (date: string) =>
  dayNumber(date) === 1 ? formatDate(date, { day: 'numeric', month: 'short' }) : dayNumber(date)

type DayProps = ViewProps & { date: string }

const ENTRIES_SHOWN = 3

/** A day with its titles in it. Clicking the empty part adds something to that day. */
function RoomyDay({
  date,
  state,
  today,
  entriesOn,
  blocksOn,
  addressOf,
  openEntry,
  openingId,
}: DayProps & ReturnType<typeof useOpenEntry>) {
  const entries = entriesOn(date)
  const blocks = blocksOn(date)
  const isOutside = !isInPeriod(state, date)
  // "2 more" takes a line as well, so it only replaces two or more entries.
  const important = byImportance(entries).slice(0, ENTRIES_SHOWN - 1)
  const shown =
    entries.length > ENTRIES_SHOWN ? entries.filter((entry) => important.includes(entry)) : entries
  const toDay = addressOf({ view: 'day', date })

  return (
    <td
      className={cn(
        'relative h-31 border-t border-l p-1 align-top first:border-l-0',
        isOutside && 'bg-secondary/50',
      )}
    >
      {/* Only the links and entries catch the pointer; the gaps belong to the add button. */}
      <div className="pointer-events-none relative z-10 grid grid-cols-1 justify-items-start gap-0.5 *:pointer-events-auto">
        <Link
          to={toDay}
          className={cn(
            numberStyle(date === today, isOutside),
            'transition-colors duration-150',
            date === today ? 'hover:bg-primary-hover' : 'hover:bg-foreground/12',
          )}
        >
          <span aria-hidden>{numberOf(date)}</span>
          <span className="sr-only">{describeDay(date, today, entries, blocks)}</span>
        </Link>
        {blocks.length > 0 && (
          <span
            aria-hidden
            className="absolute top-1 right-1.5 flex items-center gap-1 text-xs whitespace-nowrap text-muted-foreground tabular-nums"
          >
            <ClockIcon className="size-4" />
            {shortHours(plannedMinutes(blocks))}
          </span>
        )}
        {shown.map((entry) => (
          <EntryButton
            key={entry.id}
            entry={entry}
            lines={shown.length === 1 ? 3 : entries.length === 2 ? 2 : 1}
            isOpening={openingId === entry.id}
            onOpen={() => openEntry(entry)}
          />
        ))}
        {entries.length > shown.length && (
          <Link
            to={toDay}
            className="rounded-sm px-1.5 py-1 text-sm leading-5 font-medium transition-colors duration-150 hover:bg-foreground/12"
          >
            {entries.length - shown.length} more
            <span className="sr-only">
              {' '}
              on {formatDate(date, { day: 'numeric', month: 'long' })}
            </span>
          </Link>
        )}
      </div>
      <AddToDay date={date} inGrid="month" />
    </td>
  )
}

/** A day to tap, with marks for what's on it. */
function SmallDay({ date, state, today, entriesOn, blocksOn, addressOf }: DayProps) {
  const entries = entriesOn(date)
  const isOpen = date === state.date
  return (
    <td className="border-t border-l p-0 first:border-l-0">
      <Link
        replace
        to={addressOf({ date })}
        aria-current={isOpen ? 'true' : undefined}
        className={cn(
          'grid h-15 content-start justify-items-center gap-1 pt-1.5 -outline-offset-3 transition-colors duration-150 active:bg-foreground/12 sm:h-18 sm:pt-2.5',
          isOpen ? 'bg-secondary inset-ring-2 inset-ring-foreground' : 'hover:bg-foreground/7',
        )}
      >
        <span aria-hidden className={numberStyle(date === today, !isInPeriod(state, date))}>
          {dayNumber(date)}
        </span>
        <span className="sr-only">{describeDay(date, today, entries, blocksOn(date))}</span>
        <DayMarks entries={entries} />
      </Link>
    </td>
  )
}
