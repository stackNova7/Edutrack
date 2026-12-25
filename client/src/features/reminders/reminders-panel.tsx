import {
  CalendarBlankIcon,
  ClockIcon,
  type Icon,
  ListChecksIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import { cn } from 'cn'
import { useCallback } from 'react'
import { Link, useNavigate } from 'react-router'
import { Sheet } from '@/components/ui/dialog'
import { EmptyState, LoadError, LoadingRows } from '@/components/ui/status'
import { useOpenEntry } from '@/features/calendar/use-open-entry'
import { plannerAddress } from '@/features/planner/planner-address'
import { useReadReminders, useReminders, useUser } from '@/lib/queries'
import type { Reminder } from '@/lib/types'
import { useClock } from '@/lib/use-clock'
import { reminderDetail, reminderTitle } from './reminder-text'
import { useArrivals } from './use-arrivals'

interface RemindersPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** The reminders in a side panel. Closing it marks what was in it as read. */
export function RemindersPanel({ open, onOpenChange }: RemindersPanelProps) {
  const reminders = useReminders()
  const read = useReadReminders()
  const show = useCallback(() => onOpenChange(true), [onOpenChange])
  useArrivals(reminders.data, open, show)

  const close = () => {
    const unread = reminders.data?.filter(({ isRead }) => !isRead).map(({ id }) => id) ?? []
    if (unread.length > 0) read.mutate(unread)
    onOpenChange(false)
  }

  return (
    <Sheet open={open} onOpenChange={(next) => (next ? show() : close())} title="Reminders">
      <div className="min-h-0 flex-1 overflow-y-auto">
        {reminders.isPending ? (
          <LoadingRows label="Loading your reminders" />
        ) : !reminders.data ? (
          <LoadError
            title="Your reminders didn’t load"
            error={reminders.error}
            onRetry={() => void reminders.refetch()}
          />
        ) : reminders.data.length === 0 ? (
          <EmptyState title="No reminders right now">
            <p className="text-muted-foreground">
              One shows up here before work is due, when something is late, or when a planned block
              is about to start. It goes once you’ve dealt with it.
            </p>
          </EmptyState>
        ) : (
          <ReminderList reminders={reminders.data} onLeave={close} />
        )}
      </div>
      <footer className="border-t px-5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <Link
          to={{ pathname: '/settings', hash: 'reminders' }}
          onClick={close}
          className="text-link inline-flex min-h-11 items-center"
        >
          Choose your reminders
        </Link>
      </footer>
    </Sheet>
  )
}

const ICONS: Record<Reminder['kind'], Icon> = {
  due: ClockIcon,
  late: WarningCircleIcon,
  summary: ListChecksIcon,
  block: CalendarBlankIcon,
}

interface ReminderListProps {
  reminders: Reminder[]
  /** Runs when a reminder leads to another page. */
  onLeave: () => void
}

function ReminderList({ reminders, onLeave }: ReminderListProps) {
  const { timeZone } = useUser()
  const { today, time } = useClock(timeZone)
  const { openEntry, openingId } = useOpenEntry()
  const navigate = useNavigate()

  // Work opens in its own sheet on top, so closing that comes back to the list.
  const openReminder = (reminder: Reminder) => {
    if (reminder.kind === 'due' || reminder.kind === 'late') return openEntry(reminder.work)
    onLeave()
    void navigate(reminder.kind === 'block' ? plannerAddress(reminder.block.date, today) : '/')
  }

  return (
    <ul className="divide-y">
      {reminders.map((reminder) => {
        const KindIcon = ICONS[reminder.kind]
        const isLate = reminder.kind === 'late'
        const isOpening = 'work' in reminder && openingId === reminder.work.id
        return (
          <li key={reminder.id}>
            <button
              type="button"
              aria-busy={isOpening || undefined}
              onClick={() => openReminder(reminder)}
              className="flex w-full gap-3 px-5 py-3.5 text-left transition-colors duration-150 hover:bg-foreground/7 focus-visible:-outline-offset-2 active:bg-foreground/12"
            >
              <KindIcon
                aria-hidden
                weight={isLate ? 'fill' : 'regular'}
                className={cn('mt-0.5 size-5 shrink-0', isLate && 'text-destructive')}
              />
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className={cn('break-words', !reminder.isRead && 'font-semibold')}>
                  {reminderTitle(reminder)}
                </span>
                <span
                  className={cn('text-sm', isLate ? 'text-destructive' : 'text-muted-foreground')}
                >
                  {reminderDetail(reminder, today, time)}
                </span>
              </span>
              {!reminder.isRead && (
                <span className="h-fit rounded-sm bg-primary/12 px-1.5 text-sm font-semibold">
                  New
                </span>
              )}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
