import { cn } from 'cn'
import type { ComponentProps, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { dayNumber, formatDate } from '@/lib/dates'

/**
 * One day of the week strip: seven tabs standing on a line, like the edge of a paper planner.
 * It is EduTrack's recurring shape: the current week at sign-in, the study days in setup and
 * the week's progress on the dashboard.
 */
export const WeekStrip = ({ className, ...props }: ComponentProps<'ol'>) => (
  <ol
    className={cn(
      'grid grid-cols-7 items-end gap-1 border-b border-current/25 sm:gap-1.5',
      className,
    )}
    {...props}
  />
)

export const dayTab = 'rounded-t-md border border-b-0 text-center'

interface DayTabLinkProps {
  date: string
  today: string
  to: LinkProps['to']
  /** The tab of the day that is open, which stands taller than the rest. */
  isOpen?: boolean | undefined
  /** What a screen reader hears for the whole tab. */
  description: string
  /** Something small about the day, under its number. */
  children?: ReactNode
}

/** A day's tab above the week or the day it belongs to. Orange is always today. */
export function DayTabLink({ date, today, to, isOpen, description, children }: DayTabLinkProps) {
  const isToday = date === today
  return (
    <Link
      to={to}
      aria-current={isOpen ? 'page' : undefined}
      className={cn(
        dayTab,
        'grid w-full justify-items-center pt-1.5 -outline-offset-3 transition-colors duration-150',
        isOpen ? 'pb-4' : 'pb-2',
        isToday && 'border-transparent bg-primary text-primary-foreground hover:bg-primary-hover',
        !isToday && (isOpen ? 'bg-card' : 'border-transparent hover:bg-foreground/7'),
      )}
    >
      <span aria-hidden className={cn('text-sm', !isToday && !isOpen && 'text-muted-foreground')}>
        {formatDate(date, { weekday: 'short' })}
      </span>
      <span aria-hidden className="text-xl font-semibold tabular-nums">
        {dayNumber(date)}
      </span>
      <span className="sr-only">{description}</span>
      {children}
    </Link>
  )
}
