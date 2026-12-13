import { ArchiveIcon, DotsThreeIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { type DragEvent, useEffect, useRef, useState } from 'react'
import { IconButton } from '@/components/ui/icon-button'
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from '@/components/ui/menu'
import type { Task, TaskStatus } from '@/lib/types'
import { COLUMNS } from './board-moves'
import { STATUS_LABELS } from './labels'
import { TaskDetails } from './task-details'
import { useTaskSheet } from './task-sheet-context'
import { useArchiveTask } from './use-archive-task'

interface BoardCardProps {
  task: Task
  today: string
  onDragStart: () => void
  onDragEnd: () => void
  onMove: (status: TaskStatus) => void
  /** True once for a card that has just been moved, so the keyboard focus goes along with it. */
  takeFocus: (id: string) => boolean
}

/** One task on the board. Drag it to another column, or pick the column from its menu. */
export function BoardCard({ task, today, takeFocus, ...props }: BoardCardProps) {
  const { editTask } = useTaskSheet()
  const { setArchived, isPending } = useArchiveTask()
  const [isFaded, setIsFaded] = useState(false)
  const titleButton = useRef<HTMLButtonElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (takeFocus(task.id)) menuButton.current?.focus()
  }, [takeFocus, task.id])

  const open = () => {
    // A mouse click passes the button by, and closing the task returns to what has the focus.
    titleButton.current?.focus({ preventScroll: true })
    editTask(task)
  }

  const startDrag = (event: DragEvent) => {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', task.title)
    props.onDragStart()
    // The browser takes its picture of the card after this, so the card fades a moment later.
    setTimeout(() => setIsFaded(true))
  }

  return (
    <li
      draggable
      onDragStart={startDrag}
      onDragEnd={() => {
        setIsFaded(false)
        props.onDragEnd()
      }}
      className={cn(
        'relative rounded-lg border bg-card transition-colors duration-150 select-none hover:border-input',
        isFaded && 'opacity-45',
      )}
    >
      {/* The whole card opens the task. The button is there for the keyboard and screen readers;
          it lets the mouse through because some browsers can't drag a card by a button in it. */}
      <div className="cursor-pointer py-3 pr-11 pl-3.5" onClick={open}>
        <button
          ref={titleButton}
          type="button"
          className={cn(
            'pointer-events-none block w-full text-left font-medium break-words hyphens-auto after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-2 focus-visible:after:outline-ring',
            task.status === 'completed' && 'text-muted-foreground line-through',
          )}
        >
          {task.title}
        </button>
        <ul className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground empty:hidden">
          <TaskDetails task={task} today={today} />
        </ul>
      </div>
      <Menu>
        <MenuTrigger asChild>
          <IconButton
            ref={menuButton}
            label={`Move or archive “${task.title}”`}
            className="absolute top-0.5 right-0.5 text-muted-foreground"
          >
            <DotsThreeIcon aria-hidden weight="bold" />
          </IconButton>
        </MenuTrigger>
        <MenuContent align="end">
          <MenuLabel>Move to</MenuLabel>
          <MenuRadioGroup
            value={task.status}
            onValueChange={(status) => props.onMove(status as TaskStatus)}
          >
            {COLUMNS.map((status) => (
              <MenuRadioItem key={status} value={status}>
                {STATUS_LABELS[status]}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
          <MenuSeparator />
          <MenuItem disabled={isPending} onSelect={() => void setArchived(task, true)}>
            <ArchiveIcon aria-hidden />
            Archive
          </MenuItem>
        </MenuContent>
      </Menu>
    </li>
  )
}
