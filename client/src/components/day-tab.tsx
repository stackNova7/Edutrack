import { cn } from 'cn'
import type { ComponentProps } from 'react'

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
