import { TickBox } from '@/components/tick-box'
import { longDate } from '@/lib/dates'
import type { Habit } from '@/lib/types'
import { isDone, isPlanned, streakLabels, weekLabel } from './habit-days'
import { useHabitSheet } from './habit-sheet-context'
import { useCheckIn } from './use-check-in'

/** The name on the left and seven days on the right; phones put the days underneath. */
export const weekGrid = 'grid gap-x-3 px-1.5 sm:grid-cols-[minmax(0,1fr)_19.25rem] sm:px-5'

/** One habit's week: tick off the days, or open it by its name. */
export function HabitRow({ habit, week, today }: { habit: Habit; week: string[]; today: string }) {
  const { editHabit } = useHabitSheet()
  const details = [weekLabel(habit, week, week.includes(today)), ...streakLabels(habit.streak)]
  return (
    <li className={`${weekGrid} items-center py-2.5`}>
      <div className="relative -mx-2 rounded-md px-2 py-1.5 transition-colors duration-150 hover:bg-foreground/7 max-sm:mx-0 max-sm:px-2.5">
        <button
          type="button"
          onClick={() => editHabit(habit)}
          className="block w-full text-left leading-snug break-words after:absolute after:inset-0"
        >
          <span className="font-medium">{habit.name}</span>
          {habit.target && <span className="text-muted-foreground"> {habit.target}</span>}
        </button>
        <ul className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-muted-foreground tabular-nums empty:hidden">
          {details.map((detail) => detail && <li key={detail}>{detail}</li>)}
        </ul>
      </div>
      <ol aria-label={habit.name} className="grid grid-cols-7">
        {week.map((date) => (
          <li key={date} className="grid h-11 place-items-center">
            <HabitDay habit={habit} date={date} today={today} />
          </li>
        ))}
      </ol>
    </li>
  )
}

/** A tick box for a day it can be done on. Planned days still to come show where they are. */
function HabitDay({ habit, date, today }: { habit: Habit; date: string; today: string }) {
  if (date > today) {
    if (!isPlanned(habit, date)) return null
    return <span aria-hidden className="size-6 rounded-full border-2 border-dashed border-border" />
  }
  const isAnyDay = habit.timesPerWeek !== null
  if (!isAnyDay && !isPlanned(habit, date) && !isDone(habit, date)) return null
  return <CheckIn habit={habit} date={date} />
}

function CheckIn({ habit, date }: { habit: Habit; date: string }) {
  const { isChecked, toggle } = useCheckIn(habit, date)
  return (
    <TickBox
      label={`${habit.name}, ${longDate(date)}`}
      checked={isChecked}
      onChange={toggle}
      className="w-full"
    />
  )
}
