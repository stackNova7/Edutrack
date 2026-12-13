import { toast } from 'sonner'
import { errorMessage } from '@/lib/api'
import { useUpdateTask } from '@/lib/queries'
import type { Task, TaskStatus } from '@/lib/types'

type TaskBasics = Pick<Task, 'id' | 'title' | 'status'>

/** Moves a task to another status. Finishing one can be undone from the message. */
export function useTaskStatus() {
  const updateTask = useUpdateTask()

  // Waits for the request itself, not for mutate's callbacks: ticking a task off can take its
  // row off the list, and those callbacks don't run once the row is gone.
  const setStatus = async (task: TaskBasics, status: TaskStatus) => {
    try {
      await updateTask.mutateAsync({ id: task.id, status })
    } catch (error) {
      toast.error(`“${task.title}” wasn’t changed`, { description: errorMessage(error) })
      return
    }
    if (status !== 'completed') return
    toast.success(`“${task.title}” is done`, {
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
