import { BookOpenIcon, ExamIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { TickRow } from '@/components/tick-row'
import { isFinished, tickLabel, TYPE_LABELS } from '@/features/academics/labels'
import { useItemStatus } from '@/features/academics/use-item-status'
import { CategoryDot, Priority } from '@/features/tasks/task-details'
import { useTaskStatus } from '@/features/tasks/use-task-status'
import { formatTime } from '@/lib/dates'
import type { CalendarEntry } from '@/lib/types'
import { type Kind, kindOf } from './calendar-view'

/** The mark that tells the kinds of entry apart, the same in the grid, the lists and the key. */
export function KindMark({ kind, color }: { kind: Kind; color?: string | undefined }) {
  if (kind === 'exam') return <ExamIcon aria-hidden weight="fill" className="size-4 shrink-0" />
  if (kind === 'coursework') {
    return <BookOpenIcon aria-hidden weight="fill" className="size-4 shrink-0" />
  }
  return (
    <span aria-hidden className="grid size-4 shrink-0 place-items-center">
      {color ? (
        <CategoryDot color={color} />
      ) : (
        <span className="size-2.5 rounded-full border-2 border-current" />
      )}
    </span>
  )
}

export const EntryMark = ({ entry }: { entry: CalendarEntry }) => (
  <KindMark
    kind={kindOf(entry)}
    color={entry.kind === 'task' ? entry.category?.color : undefined}
  />
)

const groupOf = (entry: CalendarEntry) =>
  entry.kind === 'task' ? entry.category?.name : entry.subject?.name

const kindName = (entry: CalendarEntry) =>
  entry.kind === 'task' ? 'Task' : TYPE_LABELS[entry.type]

const timeOf = (entry: CalendarEntry) => entry.due.time && formatTime(entry.due.time)

interface EntryButtonProps {
  entry: CalendarEntry
  isOpening: boolean
  onOpen: () => void
  /** How far the title may run before it's cut off. */
  lines: 1 | 2 | 3
  /** Adds the time and subject, where a day has a whole column. */
  showDetails?: boolean
}

const TITLE_LINES = {
  1: 'truncate',
  2: 'line-clamp-2 break-words hyphens-auto',
  3: 'line-clamp-3 break-words hyphens-auto',
}

/** An entry inside the grid. Exams are solid, so the days that matter most stand out. */
export function EntryButton({
  entry,
  isOpening,
  onOpen,
  lines,
  showDetails = false,
}: EntryButtonProps) {
  const kind = kindOf(entry)
  const isLate = entry.isOverdue && !entry.isDone
  const time = timeOf(entry)
  const group = groupOf(entry)
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-busy={isOpening}
      className={cn(
        'flex w-full items-start gap-1 rounded-sm px-1.5 text-left text-sm transition-colors duration-150',
        showDetails ? 'py-2' : 'py-1',
        entry.isDone
          ? 'text-muted-foreground hover:bg-foreground/7'
          : {
              exam: 'bg-foreground text-background hover:bg-foreground/85',
              coursework: 'bg-secondary hover:bg-foreground/12',
              task: 'hover:bg-foreground/7',
            }[kind],
        isLate && 'font-semibold text-destructive',
        isOpening && 'opacity-60 transition-opacity delay-200',
      )}
    >
      <span className="flex h-5 items-center">
        <EntryMark entry={entry} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block leading-5', TITLE_LINES[lines], entry.isDone && 'line-through')}>
          {entry.title}
        </span>
        {showDetails && (time || group) && (
          <span
            className={cn(
              'mt-0.5 block leading-5 font-normal break-words',
              kind === 'exam' && !entry.isDone ? 'opacity-80' : 'text-muted-foreground',
            )}
          >
            {[time, group].filter(Boolean).join(', ')}
          </span>
        )}
        <span className="sr-only">
          {[
            '',
            kindName(entry),
            !showDetails && group,
            !showDetails && time,
            isLate && 'late',
            entry.isDone && 'done',
          ]
            .filter((part) => part !== false && part !== undefined && part !== null)
            .join(', ')}
        </span>
      </span>
    </button>
  )
}

/** An entry in a day's list, with a tick box. */
export function EntryRow({
  entry,
  isOpening,
  onOpen,
}: Omit<EntryButtonProps, 'lines' | 'showDetails'>) {
  const task = useTaskStatus()
  const item = useItemStatus()
  const [label, isDone, tick] =
    entry.kind === 'task'
      ? [
          `Mark “${entry.title}” as done`,
          (task.pendingStatus ?? entry.status) === 'completed',
          () => task.toggle(entry),
        ]
      : [tickLabel(entry), isFinished(item.pendingStatus ?? entry.status), () => item.toggle(entry)]

  return (
    <TickRow
      title={entry.title}
      tick={{ label, onTick: tick }}
      isDone={isDone}
      onOpen={onOpen}
      isOpening={isOpening}
    >
      <EntryDetails entry={entry} isDone={isDone} />
    </TickRow>
  )
}

/** What there is to know about an entry besides its title and day, as list items. */
export function EntryDetails({ entry, isDone }: { entry: CalendarEntry; isDone: boolean }) {
  const isLate = entry.isOverdue && !isDone
  const time = timeOf(entry)
  const group = groupOf(entry)
  return (
    <>
      {(time || isLate) && (
        <li className={cn(isLate && 'font-semibold text-destructive')}>
          {isLate ? ['Late', time].filter(Boolean).join(': ') : time}
        </li>
      )}
      <li className="flex items-center gap-1.5">
        <EntryMark entry={entry} />
        {kindName(entry)}
      </li>
      {group && <li className="min-w-0 truncate">{group}</li>}
      {entry.status === 'in_progress' && !isDone && <li>In progress</li>}
      {entry.kind === 'task' && <Priority priority={entry.priority} />}
    </>
  )
}
