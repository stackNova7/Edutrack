import { CalendarBlankIcon, CaretDownIcon, CheckIcon } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Menu, MenuContent, MenuItem, MenuLabel, MenuTrigger } from '@/components/ui/menu'
import { useItemSheet } from '@/features/academics/item-sheet-context'
import { TYPE_LABELS } from '@/features/academics/labels'
import { useItemStatus } from '@/features/academics/use-item-status'
import { useTaskSheet } from '@/features/tasks/task-sheet-context'
import { useTaskStatus } from '@/features/tasks/use-task-status'
import { errorMessage } from '@/lib/api'
import { dueLabel } from '@/lib/dates'
import { useUpdateAcademicItem, useUpdateTask } from '@/lib/queries'
import type { AcademicItem, Due, Task, WeekReview } from '@/lib/types'
import { moveChoices } from './review-view'

interface SlippedWorkProps {
  slipped: WeekReview['slipped']
  today: string
}

/** Work due that week that is still open, each with a quick way to move it or finish it. */
export function SlippedWork({ slipped, today }: SlippedWorkProps) {
  const count = slipped.tasks.length + slipped.academicItems.length
  return (
    <>
      <p className="mt-1 text-muted-foreground">
        {count === 0
          ? 'Nothing due that week is past its date and still open.'
          : 'Move each one to a day that works, mark it done, or leave it where it is.'}
      </p>
      {count > 0 && (
        <ul className="mt-3 divide-y border-y">
          {slipped.academicItems.map((item) => (
            <ItemRow key={item.id} item={item} today={today} />
          ))}
          {slipped.tasks.map((task) => (
            <TaskRow key={task.id} task={task} today={today} />
          ))}
        </ul>
      )}
    </>
  )
}

interface RowProps {
  title: string
  kind: string
  due: Due | null
  today: string
  onOpen: () => void
  onMove: (date: string, label: string) => void
  onDone: () => void
  isSaving: boolean
}

function Row({ title, kind, due, today, onOpen, onMove, onDone, isSaving }: RowProps) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
      <div className="min-w-0 flex-1 basis-48">
        <button
          type="button"
          onClick={onOpen}
          className="text-left font-medium break-words hover:underline"
        >
          {title}
        </button>
        <p className="text-sm text-muted-foreground">
          {kind}
          {due && `, was due ${dueLabel(due, today)}`}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Menu>
          <MenuTrigger asChild>
            <Button variant="outline" size="small" disabled={isSaving}>
              <CalendarBlankIcon aria-hidden weight="bold" />
              Move
              <span className="sr-only"> “{title}”</span>
              <CaretDownIcon aria-hidden weight="bold" />
            </Button>
          </MenuTrigger>
          <MenuContent align="end">
            <MenuLabel>Move it to</MenuLabel>
            {moveChoices(today).map(({ date, label }) => (
              <MenuItem key={date} onSelect={() => onMove(date, label)}>
                {label}
              </MenuItem>
            ))}
          </MenuContent>
        </Menu>
        <Button variant="outline" size="small" disabled={isSaving} onClick={onDone}>
          <CheckIcon aria-hidden weight="bold" />
          Mark done
          <span className="sr-only"> “{title}”</span>
        </Button>
      </div>
    </li>
  )
}

/** Says where it went, and offers to put it back. */
function useMoved(title: string) {
  return {
    moved: (label: string, undo: () => void) =>
      toast.success(`“${title}” moved to ${/^To/.test(label) ? label.toLowerCase() : label}`, {
        duration: 8000,
        action: { label: 'Undo', onClick: undo },
      }),
    failed: (error: unknown) =>
      toast.error(`“${title}” wasn’t moved`, { description: errorMessage(error) }),
  }
}

function TaskRow({ task, today }: { task: Task; today: string }) {
  const { editTask } = useTaskSheet()
  const status = useTaskStatus()
  const update = useUpdateTask()
  const { moved, failed } = useMoved(task.title)
  const moveTo = async (due: Due | null, label?: string) => {
    try {
      await update.mutateAsync({
        id: task.id,
        due: due && { date: due.date, ...(due.time && { time: due.time }) },
      })
    } catch (error) {
      failed(error)
      return
    }
    if (label) moved(label, () => void moveTo(task.due))
  }
  return (
    <Row
      title={task.title}
      kind="Task"
      due={task.due}
      today={today}
      onOpen={() => editTask(task)}
      onMove={(date, label) => void moveTo({ date, time: task.due?.time ?? null }, label)}
      onDone={() => void status.setStatus(task, 'completed')}
      isSaving={update.isPending || status.pendingStatus !== undefined}
    />
  )
}

function ItemRow({ item, today }: { item: AcademicItem; today: string }) {
  const { editItem } = useItemSheet()
  const status = useItemStatus()
  const update = useUpdateAcademicItem()
  const { moved, failed } = useMoved(item.title)
  const moveTo = async (due: Due | null, label?: string) => {
    try {
      await update.mutateAsync({
        id: item.id,
        due: due && { date: due.date, ...(due.time && { time: due.time }) },
      })
    } catch (error) {
      failed(error)
      return
    }
    if (label) moved(label, () => void moveTo(item.due))
  }
  const kind = [TYPE_LABELS[item.type], item.subject?.name].filter(Boolean).join(', ')
  return (
    <Row
      title={item.title}
      kind={kind}
      due={item.due}
      today={today}
      onOpen={() => editItem(item)}
      onMove={(date, label) => void moveTo({ date, time: item.due?.time ?? null }, label)}
      onDone={() => status.toggle(item)}
      isSaving={update.isPending || status.pendingStatus !== undefined}
    />
  )
}
