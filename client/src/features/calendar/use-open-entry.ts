import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useItemSheet } from '@/features/academics/item-sheet-context'
import { useTaskSheet } from '@/features/tasks/task-sheet-context'
import { errorMessage } from '@/lib/api'
import { academicItemQuery, taskQuery } from '@/lib/queries'
import type { CalendarEntry } from '@/lib/types'

/** Opens a calendar entry in its sheet. Entries only carry the basics, so the rest loads first. */
export function useOpenEntry() {
  const client = useQueryClient()
  const { editTask } = useTaskSheet()
  const { editItem } = useItemSheet()

  const opening = useMutation({
    mutationFn: async ({ kind, id }: CalendarEntry) => {
      if (kind === 'task') editTask(await client.fetchQuery(taskQuery(id)))
      else editItem(await client.fetchQuery(academicItemQuery(id)))
    },
    onError: (error, entry) =>
      toast.error(`“${entry.title}” didn’t open`, { description: errorMessage(error) }),
  })

  return {
    openEntry: (entry: CalendarEntry) => opening.mutate(entry),
    openingId: opening.isPending ? opening.variables.id : undefined,
  }
}
