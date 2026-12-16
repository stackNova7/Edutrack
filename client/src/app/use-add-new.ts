import { useLocation, useSearchParams } from 'react-router'
import { useItemSheet } from '@/features/academics/item-sheet-context'
import { readCalendar, readDate } from '@/features/calendar/calendar-view'
import { useGoalSheet } from '@/features/goals/goal-sheet-context'
import { useHabitSheet } from '@/features/habits/habit-sheet-context'
import { useBlockSheet } from '@/features/planner/block-sheet-context'
import { useTaskSheet } from '@/features/tasks/task-sheet-context'
import { todayIn } from '@/lib/dates'
import { onlyChoice } from '@/lib/list-filters'
import { useUser } from '@/lib/queries'
import { useRoomyGrid } from '@/lib/use-media'

/** The day the calendar or planner has open, if it shows one: new things start on it. */
function useOpenDay() {
  const { timeZone } = useUser()
  const { pathname } = useLocation()
  const [search] = useSearchParams()
  const isRoomy = useRoomyGrid()
  const today = todayIn(timeZone)
  if (pathname === '/planner') return readDate(search, today)
  if (pathname !== '/calendar') return undefined
  const { view, date } = readCalendar(search, today)
  return view === 'day' || (view === 'month' && !isRoomy) ? date : undefined
}

/** Adds something new in the subject, category or day on screen, when there is only one. */
export function useAddNew() {
  const { addTask } = useTaskSheet()
  const { addItem } = useItemSheet()
  const { addBlock } = useBlockSheet()
  const { addHabit } = useHabitSheet()
  const { addGoal } = useGoalSheet()
  const [search] = useSearchParams()
  const date = useOpenDay()
  return {
    newTask: (title?: string) =>
      addTask({ title, date, categoryId: onlyChoice(search, 'category') }),
    newCoursework: (title?: string) =>
      addItem({ title, date, subjectId: onlyChoice(search, 'subject') }),
    newBlock: (title?: string) => addBlock({ title, date }),
    newHabit: (name?: string) => addHabit({ name }),
    newGoal: (title?: string) => addGoal({ title }),
  }
}
