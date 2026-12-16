import { toast } from 'sonner'
import { errorMessage } from '@/lib/api'
import { useCheckInHabit } from '@/lib/queries'
import type { Habit } from '@/lib/types'
import { isDone } from './habit-days'

/** Checks a habit in on one day. The tick shows at once, while it's being saved. */
export function useCheckIn(habit: Habit, date: string) {
  const checkIn = useCheckInHabit()
  const isChecked = checkIn.isPending ? checkIn.variables.completed : isDone(habit, date)
  return {
    isChecked,
    toggle: () => {
      if (checkIn.isPending) return
      checkIn.mutate(
        { id: habit.id, date, completed: !isChecked },
        {
          onError: (error) =>
            toast.error(`“${habit.name}” wasn’t changed`, { description: errorMessage(error) }),
        },
      )
    },
  }
}
