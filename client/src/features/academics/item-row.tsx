import { BookOpenIcon, LinkSimpleIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { TickRow } from '@/components/tick-row'
import { Button } from '@/components/ui/button'
import { countdown, dayLabel, dueLabel, formatTime, todayIn } from '@/lib/dates'
import type { AcademicItem } from '@/lib/types'
import { useItemSheet } from './item-sheet-context'
import { isFinished, tickLabel, TYPE_LABELS } from './labels'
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

/** One piece of coursework in a list. */
export function ItemRow({ item, today, timeZone, onTodayCard = false }: ItemRowProps) {
  const { editItem } = useItemSheet()
  const { toggle, complete, pendingStatus } = useItemStatus()
  const isDone = isFinished(pendingStatus ?? item.status)
  const isLate = item.isOverdue && !isDone
  const canComplete = item.status === 'submitted' && !onTodayCard

  return (
    <TickRow
      title={item.title}
      tick={{ label: tickLabel(item), onTick: () => toggle(item) }}
      isDone={isDone}
      onOpen={() => editItem(item)}
      action={
        canComplete && (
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
        )
      }
    >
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
    </TickRow>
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
