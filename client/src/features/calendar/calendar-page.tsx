import { ClockIcon } from '@phosphor-icons/react'
import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { ViewTabs } from '@/components/list-page'
import { PeriodHeader } from '@/components/period-header'
import { Card, LoadError } from '@/components/ui/status'
import { todayIn } from '@/lib/dates'
import { toggled } from '@/lib/list-filters'
import { useCalendar, useSchedule, useUser } from '@/lib/queries'
import { useRoomyGrid } from '@/lib/use-media'
import {
  type CalendarState,
  type Filter,
  FILTER_LABELS,
  FILTERS,
  isInPeriod,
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

/** Tasks and coursework by the day they're due, and the time planned around them. */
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
  const range = [days[0] ?? today, days.at(-1) ?? today] as const
  const calendar = useCalendar(...range)
  const schedule = useSchedule(...range)
  const blocks = state.hidden.includes('plan') ? [] : (schedule.data ?? [])
  const loaded = calendar.data?.entries ?? []
  const entries = loaded.filter((entry) => !state.hidden.includes(kindOf(entry)))
  const inPeriod = (from: typeof loaded) =>
    from.filter((entry) => isInPeriod(state, entry.due.date))

  const searchWith = (changes: Partial<CalendarState>) => toAddress({ ...state, ...changes }, today)

  const title = periodTitle(state, weekStartsOn, today)
  const shown = inPeriod(entries)
  const CurrentView = VIEW_COMPONENTS[state.view]
  const kindFilter = (
    <KindFilter
      hidden={state.hidden}
      onToggle={(filter) =>
        setSearch(searchWith({ hidden: toggled(state.hidden, filter) }), { replace: true })
      }
    />
  )

  return (
    <>
      <title>{`${title} · Calendar · EduTrack`}</title>
      <PeriodHeader
        page="Calendar"
        title={title}
        period={VIEWS[state.view].label.toLowerCase()}
        onToday={() => setSearch(searchWith({ date: today }))}
        onStep={(direction) => setSearch(searchWith({ date: stepFrom(state, direction, today) }))}
        summary={
          calendar.data &&
          periodSummary(shown, inPeriod(calendar.data.entries).length - shown.length)
        }
        isLoading={calendar.isPending}
      />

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

      {[
        { query: calendar, title: 'What’s due didn’t load' },
        { query: schedule, title: 'Your time blocks didn’t load' },
      ]
        .filter(({ query }) => query.isError && !query.data)
        .map(({ query, title }) => (
          <Card key={title} className="mt-4">
            <LoadError title={title} error={query.error} onRetry={() => void query.refetch()} />
          </Card>
        ))}
      <CurrentView
        {...{ state, today, weeks }}
        status={calendar.data ? 'success' : calendar.status}
        entriesOn={(date) => entries.filter((entry) => entry.due.date === date)}
        blocksOn={(date) => blocks.filter((block) => block.date === date)}
        addressOf={(changes) => ({ search: searchWith(changes).toString() })}
      />
      {!isRoomy && <div className="mt-4">{kindFilter}</div>}
    </>
  )
}

interface KindFilterProps {
  hidden: Filter[]
  onToggle: (filter: Filter) => void
}

/** The key to the marks, where each of them can also be left out. */
const KindFilter = ({ hidden, onToggle }: KindFilterProps) => (
  <fieldset className="flex flex-wrap items-center gap-x-5">
    <legend className="sr-only">Show in the calendar</legend>
    {FILTERS.map((filter) => (
      <label key={filter} className="flex min-h-11 items-center gap-2">
        <input
          type="checkbox"
          className="size-5 accent-primary"
          checked={!hidden.includes(filter)}
          onChange={() => onToggle(filter)}
        />
        {filter === 'plan' ? (
          <ClockIcon aria-hidden className="size-4" />
        ) : (
          <KindMark kind={filter} />
        )}
        {FILTER_LABELS[filter]}
      </label>
    ))}
  </fieldset>
)
