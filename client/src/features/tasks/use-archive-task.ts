import { toast } from 'sonner'
import { errorMessage } from '@/lib/api'
import { type TaskChange, useUpdateTask } from '@/lib/queries'
import type { Task } from '@/lib/types'

type TaskBasics = Pick<Task, 'id' | 'title'>

/** Puts a task away without deleting it, or brings it back. */
export function useArchiveTask() {
  const updateTask = useUpdateTask()

  /** Can save other changes in the same go. The caller shows what went wrong, if it does. */
  const saveArchived = async (
    task: TaskBasics,
    archived: boolean,
    changes?: Omit<TaskChange, 'id' | 'archived'>,
  ) => {
    await updateTask.mutateAsync({ ...changes, id: task.id, archived })
    const title = changes?.title ?? task.title
    if (!archived) {
      toast.success(`“${title}” is back in My Tasks`)
      return
    }
    toast.success(`“${title}” is archived`, {
      duration: 8000,
      action: { label: 'Undo', onClick: () => void setArchived({ ...task, title }, false) },
    })
  }

  const setArchived = async (task: TaskBasics, archived: boolean) => {
    try {
      await saveArchived(task, archived)
    } catch (error) {
      toast.error(`“${task.title}” wasn’t ${archived ? 'archived' : 'restored'}`, {
        description: errorMessage(error),
      })
    }
  }

  return { setArchived, saveArchived, isPending: updateTask.isPending }
}
