import { BellIcon } from '@phosphor-icons/react'
import { IconButton } from '@/components/ui/icon-button'
import { useReminders } from '@/lib/queries'

/** Opens the reminders, and counts the new ones. */
export function ReminderBell({ onClick }: { onClick: () => void }) {
  const { data } = useReminders()
  const count = data?.filter(({ isRead }) => !isRead).length ?? 0
  return (
    <IconButton
      label={count > 0 ? `Reminders, ${count} new` : 'Reminders'}
      className="relative"
      onClick={onClick}
      aria-haspopup="dialog"
    >
      <BellIcon aria-hidden weight="bold" />
      {count > 0 && (
        <span
          aria-hidden
          className="absolute top-0.5 right-0 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-xs font-semibold text-primary-foreground tabular-nums"
        >
          {count > 9 ? '9+' : count}
        </span>
      )}
    </IconButton>
  )
}
