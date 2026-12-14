import { CheckSquareOffsetIcon, RepeatIcon } from '@phosphor-icons/react'
import { CategoryDot } from '@/features/tasks/task-details'
import { durationLabel, repeatLabel, timeRange } from '@/lib/dates'
import { useUser } from '@/lib/queries'
import type { Block } from '@/lib/types'

/** What there is to know about a block besides its title and day, as list items. */
export function BlockDetails({ block }: { block: Block }) {
  const { weekStartsOn } = useUser().preferences
  const { category, task, repeat } = block
  return (
    <>
      <li className="tabular-nums">
        {timeRange(block.start, block.end)}
        <span className="sr-only">, {durationLabel(block.minutes)}</span>
      </li>
      {category && (
        <li className="flex min-w-0 items-center gap-1.5">
          <CategoryDot color={category.color} />
          <span className="truncate">{category.name}</span>
        </li>
      )}
      {task && (
        <li className="flex min-w-0 items-center gap-1.5">
          <CheckSquareOffsetIcon aria-hidden className="size-4 shrink-0" />
          <span className="truncate">
            {task.title === block.title ? (
              'From My Tasks'
            ) : (
              <>
                <span className="sr-only">Task: </span>
                {task.title}
              </>
            )}
          </span>
          {task.status === 'completed' && <span className="shrink-0">(done)</span>}
        </li>
      )}
      {repeat && (
        <li className="flex items-center gap-1.5">
          <RepeatIcon aria-hidden className="size-4" />
          {repeatLabel(repeat.days, weekStartsOn)}
        </li>
      )}
    </>
  )
}
