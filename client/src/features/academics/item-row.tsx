import { BookOpenIcon, CaretRightIcon, LinkSimpleIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { TickBox } from '@/components/tick-box'
import { Button } from '@/components/ui/button'
import { countdown, dayLabel, dueLabel, formatTime, todayIn } from '@/lib/dates'
import type { AcademicItem } from '@/lib/types'
import { useItemSheet } from './item-sheet-context'
import { isFinished, TYPE_LABELS } from './labels'
import { useItemStatus } from './use-item-status'

interface ItemRowProps {
  item: AcademicItem
  today: string
  timeZone: string
  /**
   * On the Today card the heading already says the date, so only the time shows, and marking
   * handed-in work as completed can wait for the Academics page.
   */
  onTodayCard?: boolean
}

/** One piece of coursework in a list: tick it off on the left, open it by clicking the rest. */
export function ItemRow({ item, today, timeZone, onTodayCard = false }: ItemRowProps) {
  const { editItem } = useItemSheet()
  const { toggle, complete, pendingStatus } = useItemStatus()
  const isDone = isFinished(pendingStatus ?? item.status)
  const isLate = item.isOverdue && !isDone
  const canComplete = item.status === 'submitted' && !onTodayCard

  return (
    <li className="relative flex items-start gap-1 py-2 pr-4 pl-2.5 transition-colors duration-150 hover:bg-secondary/60 sm:pr-5">
      <TickBox
        label={`Mark “${item.title}” as ${item.type === 'exam' ? 'done' : 'handed in'}`}
        checked={isDone}
        onChange={() => toggle(item)}
      />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 py-2.5">
        <div className="min-w-48 flex-1">
          <button
            type="button"
            onClick={() => editItem(item)}
            className={cn(
              // The button's hit area covers the whole row; the other controls sit above it.
              'block w-full text-left font-medium break-words after:absolute after:inset-0',
              isDone && 'text-muted-foreground line-through',
            )}
          >
            {item.title}
          </button>
          <ul className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <When item={item} isLate={isLate} {...{ today, timeZone, onTodayCard }} />
            <li>{TYPE_LABELS[item.type]}</li>
            {item.subject && (
              <li className="flex min-w-0 items-center gap-1.5">
                <BookOpenIcon aria-hidden className="size-4 shrink-0" />
                <span className="truncate">{item.subject.name}</span>
              </li>
            )}
            {item.status === 'in_progress' && !isDone && <li>In progress</li>}
            {item.links.length > 0 && (
              <li className="flex items-center gap-1.5">
                <LinkSimpleIcon aria-hidden className="size-4" />
                {item.links.length}
                <span className="sr-only">{item.links.length === 1 ? ' link' : ' links'}</span>
              </li>
            )}
          </ul>
        </div>
        {canComplete && (
          <Button
            variant="outline"
            size="small"
            className="relative z-10 max-sm:mt-2"
            aria-disabled={pendingStatus !== undefined}
            onClick={() => complete(item)}
          >
            Mark as completed
            <span className="sr-only">: {item.title}</span>
          </Button>
        )}
      </div>
      <CaretRightIcon
        aria-hidden
        className={cn(
          'size-4 shrink-0 text-muted-foreground',
          canComplete ? 'sm:self-center max-sm:mt-3.5' : 'mt-3.5',
        )}
      />
    </li>
  )
}

/** When it's due or, once it's out of the student's hands, when that happened. */
function When({
  item,
  isLate,
  today,
  timeZone,
  onTodayCard,
}: Required<ItemRowProps> & { isLate: boolean }) {
  const finishedAt = item.completedAt ?? item.submittedAt
  if (finishedAt && !onTodayCard) {
    const day = dayLabel(todayIn(timeZone, new Date(finishedAt)), today)
    return (
      <li>
        {item.completedAt ? 'Completed' : 'Handed in'}: {day}
      </li>
    )
  }
  if (!item.due) return null
  const time = item.due.time && formatTime(item.due.time)
  const due = onTodayCard ? time : dueLabel(item.due, today)
  if (!due) return null
  // An exam that has been and gone isn't late, but it does need ticking off.
  const isPast = item.type === 'exam' && !finishedAt && item.due.date < today
  const inDays = onTodayCard || finishedAt ? undefined : countdown(item.due.date, today)
  return (
    <li className={cn(isLate && 'font-semibold text-destructive')}>
      {isLate && 'Late: '}
      {isPast && 'Past: '}
      {due}
      {inDays && ` (${inDays})`}
    </li>
  )
}
