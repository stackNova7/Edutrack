import { StopIcon, TimerIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { elapsedLabel, entryTitle } from './time-labels'
import { useFocusTimer } from './use-focus-timer'
import { useTimeSheet } from './time-sheet-context'

/**
 * The focus timer, on every signed-in page: a button that starts it, or how long it has run,
 * what for, and a stop button. The sidebar shows it in full; phones show it in the top bar.
 */
export function FocusTimer({
  place,
  className,
}: {
  place: 'sidebar' | 'header'
  className?: string
}) {
  const timer = useFocusTimer()
  const { editTime } = useTimeSheet()
  const { entry } = timer
  if (timer.isLoading) return null

  if (!entry) {
    return place === 'header' ? (
      <IconButton
        label="Start the timer"
        className={className}
        aria-disabled={timer.isBusy}
        onClick={() => timer.start()}
      >
        <TimerIcon aria-hidden weight="bold" />
      </IconButton>
    ) : (
      <Button
        variant="outline"
        className={cn(
          'w-full max-lg:h-14 max-lg:flex-col max-lg:gap-0.5 max-lg:px-0 max-lg:text-xs',
          className,
        )}
        aria-disabled={timer.isBusy}
        onClick={() => timer.start()}
      >
        <TimerIcon aria-hidden />
        <span className="max-lg:hidden">Start timer</span>
        <span className="lg:hidden">Timer</span>
      </Button>
    )
  }

  const title = entryTitle(entry)
  const clock = elapsedLabel(timer.seconds)
  return (
    <div
      role="group"
      aria-label="Focus timer"
      className={cn(
        'flex items-center rounded-md border border-primary/40 bg-primary/8',
        place === 'sidebar' ? 'gap-1 py-1 pr-1 pl-3 max-lg:flex-col max-lg:p-1' : 'gap-0.5 pl-3',
        className,
      )}
    >
      <button
        type="button"
        onClick={() => editTime(entry)}
        className="min-h-11 min-w-0 flex-1 rounded-sm text-left max-lg:text-center"
      >
        <span className="sr-only">Timer running for {title}: </span>
        <span aria-hidden className="block font-semibold tabular-nums">
          {clock}
        </span>
        {place === 'sidebar' && (
          <span aria-hidden className="block truncate text-sm text-muted-foreground max-lg:hidden">
            {title}
          </span>
        )}
        <span className="sr-only">. Edit it.</span>
      </button>
      <IconButton
        label={`Stop the timer for ${title}`}
        aria-disabled={timer.isBusy}
        onClick={timer.stop}
      >
        <StopIcon aria-hidden weight="fill" />
      </IconButton>
    </div>
  )
}
