import { toast } from 'sonner'
import { errorMessage } from '@/lib/api'
import { useUpdateAcademicItem } from '@/lib/queries'
import type { AcademicItem, AcademicStatus } from '@/lib/types'
import { isFinished, statusWhenTicked } from './labels'

type ItemBasics = Pick<AcademicItem, 'id' | 'title' | 'status' | 'type'>

/** Hands work in, completes it or reopens it. Finishing something can be undone. */
export function useItemStatus() {
  const updateItem = useUpdateAcademicItem()

  // Waits for the request itself, not for mutate's callbacks: the change can take the row off
  // the list, and those callbacks don't run once the row is gone.
  const save = async (item: ItemBasics, status: AcademicStatus) => {
    try {
      await updateItem.mutateAsync({ id: item.id, status })
    } catch (error) {
      toast.error(`“${item.title}” wasn’t changed`, { description: errorMessage(error) })
      return
    }
    if (!isFinished(status)) return
    toast.success(
      `“${item.title}” is ${status === 'submitted' ? 'marked as handed in' : 'completed'}`,
      {
        duration: 8000,
        action: { label: 'Undo', onClick: () => void save(item, item.status) },
      },
    )
  }

  const change = (item: ItemBasics, status: AcademicStatus) => {
    if (!updateItem.isPending) void save(item, status)
  }

  return {
    /** The status a row should show while its change is being saved. */
    pendingStatus: updateItem.isPending ? updateItem.variables.status : undefined,
    toggle: (item: ItemBasics) =>
      change(item, isFinished(item.status) ? 'todo' : statusWhenTicked(item)),
    complete: (item: ItemBasics) => change(item, 'completed'),
  }
}
