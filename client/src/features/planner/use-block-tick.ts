import { toast } from 'sonner'
import { errorMessage } from '@/lib/api'
import { useCompleteBlock } from '@/lib/queries'
import type { Block } from '@/lib/types'

/** Ticks a block off on its day. The tick shows at once, while it's being saved. */
export function useBlockTick(block: Block) {
  const complete = useCompleteBlock()
  const isDone = complete.isPending ? complete.variables.completed : block.isCompleted
  return {
    isDone,
    tick: {
      label: `Mark “${block.title}” as done`,
      onTick: () => {
        if (complete.isPending) return
        complete.mutate(
          { id: block.id, date: block.date, completed: !isDone },
          {
            onError: (error) =>
              toast.error(`“${block.title}” wasn’t changed`, { description: errorMessage(error) }),
          },
        )
      },
    },
  }
}
