import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { Field } from '@/components/ui/field'
import { IconButton } from '@/components/ui/icon-button'
import { Select } from '@/components/ui/input'
import { dayNumber, formatDate, longDate, monthStart } from '@/lib/dates'
import type { Habit } from '@/lib/types'
import { dayTally, monthSummary, shadeOf, stepMonth } from './habit-days'

/**
 * From nothing done to everything, as one orange growing stronger. Each step keeps the day's
 * number at 4.5:1 or more in both themes.
 */
const SHADES = [
  'hover:bg-foreground/7',
  'bg-[color-mix(in_srgb,var(--accent-fill)_30%,var(--card))] hover:inset-ring hover:inset-ring-input',
  'bg-[color-mix(in_srgb,var(--accent-fill)_60%,var(--card))] hover:inset-ring hover:inset-ring-input',
  'bg-primary text-primary-foreground hover:bg-primary-hover',
] as const

const LEGEND = [
  { shade: 1, label: 'Some done' },
  { shade: 2, label: 'Half or more' },
  { shade: 3, label: 'All done' },
] as const

interface HabitMonthProps {
  habits: Habit[]
  /** The one habit to show, if the address names one. */
  shownId: string
  onShow: (id: string | undefined) => void
  date: string
  weeks: string[][]
  openWeek: string[]
  today: string
  onOpenDay: (date: string) => void
}

/** The month day by day, for all habits together or for one. A day opens its week. */
export function HabitMonth(props: HabitMonthProps) {
  const { habits, date, weeks, openWeek, today, onOpenDay } = props
  const one = habits.find((habit) => habit.id === props.shownId)
  const shown = one ? [one] : habits
  const month = monthStart(date)
  const isInMonth = (day: string) => monthStart(day) === month

  return (
    <section aria-labelledby="month-heading" className="w-full max-w-md xl:pt-2">
      <div className="flex min-h-11 items-center gap-1">
        <h2 id="month-heading" className="mr-auto text-xl">
          {formatDate(month, { month: 'long', year: 'numeric' })}
        </h2>
        <IconButton label="Previous month" onClick={() => onOpenDay(stepMonth(date, -1, today))}>
          <CaretLeftIcon aria-hidden weight="bold" />
        </IconButton>
        <IconButton
          label="Next month"
          aria-disabled={monthStart(today) === month}
          onClick={() => onOpenDay(stepMonth(date, 1, today))}
        >
          <CaretRightIcon aria-hidden weight="bold" />
        </IconButton>
      </div>
      <p role="status" className="text-muted-foreground tabular-nums">
        {monthSummary(shown, weeks.flat().filter(isInMonth), today)}
      </p>
      {habits.length > 1 && (
        <div className="mt-3">
          <Field label="Show">
            {(control) => (
              <Select
                {...control}
                value={one?.id ?? ''}
                onChange={(event) => props.onShow(event.target.value || undefined)}
              >
                <option value="">All habits</option>
                {habits.map((habit) => (
                  <option key={habit.id} value={habit.id}>
                    {habit.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
      )}
      <table className="mt-3 w-full table-fixed border-separate border-spacing-0">
        <thead>
          <tr>
            {weeks[0]?.map((day) => (
              <th key={day} scope="col" className="pb-1 text-xs font-medium text-muted-foreground">
                <span aria-hidden>{formatDate(day, { weekday: 'short' })}</span>
                <span className="sr-only">{formatDate(day, { weekday: 'long' })}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((day) => (
                <td
                  key={day}
                  className={cn(
                    'border-y-2 p-0.5 first:rounded-l-lg first:border-l-2 last:rounded-r-lg last:border-r-2',
                    week[0] === openWeek[0] ? 'border-input' : 'border-transparent',
                  )}
                >
                  {isInMonth(day) && (
                    <MonthDay habits={shown} isOne={Boolean(one)} {...{ day, today, onOpenDay }} />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {shown.length > 1 && (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {LEGEND.map(({ shade, label }) => (
            <li key={shade} className="flex items-center gap-1.5">
              <span
                aria-hidden
                className={cn('pointer-events-none size-4 rounded-[5px]', SHADES[shade])}
              />
              {label}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

interface MonthDayProps {
  habits: Habit[]
  isOne: boolean
  day: string
  today: string
  onOpenDay: (date: string) => void
}

function MonthDay({ habits, isOne, day, today, onOpenDay }: MonthDayProps) {
  const shape = cn(
    'grid h-11 w-full place-items-center rounded-md text-sm tabular-nums',
    day === today && 'font-semibold inset-ring-2 inset-ring-foreground hover:inset-ring-2',
  )
  if (day > today) {
    return (
      <span className={cn(shape, 'text-muted-foreground')}>
        <span aria-hidden>{dayNumber(day)}</span>
        <span className="sr-only">{longDate(day)}</span>
      </span>
    )
  }
  const tally = dayTally(habits, day)
  const result = isOne
    ? tally.done > 0 && 'done'
    : tally.counted > 0 && `${tally.done} of ${tally.counted} done`
  return (
    <button
      type="button"
      onClick={() => onOpenDay(day)}
      aria-current={day === today ? 'date' : undefined}
      className={cn(shape, 'transition-colors duration-150', SHADES[shadeOf(tally)])}
    >
      <span aria-hidden>{dayNumber(day)}</span>
      <span className="sr-only">{[longDate(day), result].filter(Boolean).join(', ')}</span>
    </button>
  )
}
