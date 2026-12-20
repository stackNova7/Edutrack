import { toast } from 'sonner'
import { errorMessage } from '@/lib/api'
import { dueLabel, todayIn } from '@/lib/dates'
import { useUpdateTask, useUser } from '@/lib/queries'
import type { Task, TaskStatus } from '@/lib/types'

type TaskBasics = Pick<Task, 'id' | 'title' | 'status'>

/** Says when the task that follows a repeating one is due. */
export function useNextTaskNote() {
  const { timeZone } = useUser()
  return (next: Task | null) =>
    next?.due ? `The next one is due ${dueLabel(next.due, todayIn(timeZone))}.` : undefined
}

/** Moves a task to another status. Finishing one can be undone from the message. */
export function useTaskStatus() {
  const updateTask = useUpdateTask()
  const nextNote = useNextTaskNote()

  // Waits for the request itself, not for mutate's callbacks: ticking a task off can take its
  // row off the list, and those callbacks don't run once the row is gone.
  const setStatus = async (task: TaskBasics, status: TaskStatus) => {
    let next: Task | null
    try {
      ;({ next } = await updateTask.mutateAsync({ id: task.id, status }))
    } catch (error) {
      toast.error(`“${task.title}” wasn’t changed`, { description: errorMessage(error) })
      return
    }
    if (status !== 'completed') return
    toast.success(`“${task.title}” is done`, {
      description: nextNote(next),
      duration: 8000,
      action: { label: 'Undo', onClick: () => void setStatus(task, task.status) },
    })
  }

  return {
    setStatus,
    /** The state a tick box should show while its change is being saved. */
    pendingStatus: updateTask.isPending ? updateTask.variables.status : undefined,
    toggle: (task: TaskBasics) => {
      if (updateTask.isPending) return
      void setStatus(task, task.status === 'completed' ? 'todo' : 'completed')
    },
  }
}
