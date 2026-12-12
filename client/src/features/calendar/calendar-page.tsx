import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { ViewTabs } from '@/components/list-page'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { Card, LoadError } from '@/components/ui/status'
import { todayIn } from '@/lib/dates'
import { toggled } from '@/lib/list-filters'
import { useCalendar, useUser } from '@/lib/queries'
import { useRoomyGrid } from '@/lib/use-media'
import {
  type CalendarState,
  isInPeriod,
  KIND_LABELS,
  type Kind,
  KINDS,
  kindOf,
  periodSummary,
  periodTitle,
  readCalendar,
  stepFrom,
  toAddress,
  type View,
  VIEWS,
  weeksShown,
} from './calendar-view'
import { DayView } from './day-view'
import { KindMark } from './entry'
import { MonthView } from './month-view'
import { WeekView } from './week-view'

const VIEW_COMPONENTS = { month: MonthView, week: WeekView, day: DayView }

/** Following a day's link swaps the view, and with it the link that had the focus. */
function useFocusOnNewView(view: View) {
  const lastView = useRef(view)
  useEffect(() => {
    if (lastView.current === view) return
    lastView.current = view
    window.scrollTo(0, 0)
    if (document.activeElement !== document.body) return
    document.getElementById('main')?.focus({ preventScroll: true })
  }, [view])
}

/** Tasks and coursework by the day they're due. */
export function CalendarPage() {
  const { timeZone, preferences } = useUser()
  const { weekStartsOn } = preferences
  const today = todayIn(timeZone)
  const isRoomy = useRoomyGrid()
  const [search, setSearch] = useSearchParams()
  const state = readCalendar(search, today)
  useFocusOnNewView(state.view)

  const weeks = weeksShown(state, weekStartsOn)
  const days = weeks.flat()
  const calendar = useCalendar(days[0] ?? today, days.at(-1) ?? today)
  const loaded = calendar.data?.entries ?? []
  const entries = loaded.filter((entry) => !state.hidden.includes(kindOf(entry)))
  const inPeriod = (from: typeof loaded) =>
    from.filter((entry) => isInPeriod(state, entry.due.date))

  const searchWith = (changes: Partial<CalendarState>) => toAddress({ ...state, ...changes }, today)
  const step = (direction: 1 | -1) =>
    setSearch(searchWith({ date: stepFrom(state, direction, today) }))

  const title = periodTitle(state, weekStartsOn, today)
  const shown = inPeriod(entries)
  const period = VIEWS[state.view].label.toLowerCase()
  const CurrentView = VIEW_COMPONENTS[state.view]
  const kindFilter = (
    <KindFilter
      hidden={state.hidden}
      onToggle={(kind) =>
        setSearch(searchWith({ hidden: toggled(state.hidden, kind) }), { replace: true })
      }
    />
  )

  return (
    <>
      <title>{`${title} · Calendar · EduTrack`}</title>
      <div className="flex items-start justify-between gap-3">
        <h1 className="min-w-0 pt-1 text-2xl break-words sm:text-3xl md:text-4xl">
          <span className="sr-only">Calendar: </span>
          {title}
        </h1>
        <div className="flex shrink-0 items-center">
          <Button
            variant="outline"
            size="small"
            className="mr-1"
            onClick={() => setSearch(searchWith({ date: today }))}
          >
            Today
          </Button>
          <IconButton label={`Previous ${period}`} onClick={() => step(-1)}>
            <CaretLeftIcon aria-hidden weight="bold" />
          </IconButton>
          <IconButton label={`Next ${period}`} onClick={() => step(1)}>
            <CaretRightIcon aria-hidden weight="bold" />
          </IconButton>
        </div>
      </div>
      <p role="status" className="mt-1 min-h-6 text-muted-foreground tabular-nums">
        {calendar.data && (
          <>
            <span className="sr-only">{title}: </span>
            {periodSummary(shown, inPeriod(loaded).length - shown.length)}
          </>
        )}
        {calendar.isPending && <span className="appears-late">Loading…</span>}
      </p>

      <div className="flex items-end justify-between gap-6">
        <div className="min-w-0 flex-1">
          <ViewTabs
            label="Calendar views"
            views={VIEWS}
            current={state.view}
            addressOf={(view) => searchWith({ view })}
          />
        </div>
        {isRoomy && kindFilter}
      </div>

      {calendar.isError && !calendar.data && (
        <Card className="mt-4">
          <LoadError
            title="What’s due didn’t load"
            error={calendar.error}
            onRetry={() => void calendar.refetch()}
          />
        </Card>
      )}
      <CurrentView
        {...{ state, today, weeks }}
        status={calendar.data ? 'success' : calendar.status}
        entriesOn={(date) => entries.filter((entry) => entry.due.date === date)}
        addressOf={(changes) => ({ search: searchWith(changes).toString() })}
      />
      {!isRoomy && <div className="mt-4">{kindFilter}</div>}
    </>
  )
}

interface KindFilterProps {
  hidden: Kind[]
  onToggle: (kind: Kind) => void
}

/** The key to the marks, where each kind can also be left out. */
const KindFilter = ({ hidden, onToggle }: KindFilterProps) => (
  <fieldset className="flex flex-wrap items-center gap-x-5">
    <legend className="sr-only">Show in the calendar</legend>
    {KINDS.map((kind) => (
      <label key={kind} className="flex min-h-11 items-center gap-2">
        <input
          type="checkbox"
          className="size-5 accent-primary"
          checked={!hidden.includes(kind)}
          onChange={() => onToggle(kind)}
        />
        <KindMark kind={kind} />
        {KIND_LABELS[kind]}
      </label>
    ))}
  </fieldset>
)
