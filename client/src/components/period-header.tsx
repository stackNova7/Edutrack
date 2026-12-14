import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'

interface PeriodHeaderProps {
  /** The page this is, for screen readers: the heading itself names the days. */
  page: string
  title: string
  /** What one step moves by: "day", "week", "month". */
  period: string
  onToday: () => void
  onStep: (direction: 1 | -1) => void
  /** One line that answers "how much is there?", once it has loaded. */
  summary: string | undefined
  isLoading: boolean
}

/** The top of a page about certain days: which ones, how much is on them, and moving along. */
export const PeriodHeader = ({ page, title, period, ...props }: PeriodHeaderProps) => (
  <>
    <div className="flex items-start justify-between gap-3">
      <h1 className="min-w-0 pt-1 text-2xl break-words sm:text-3xl md:text-4xl">
        <span className="sr-only">{page}: </span>
        {title}
      </h1>
      <div className="flex shrink-0 items-center">
        <Button variant="outline" size="small" className="mr-1" onClick={props.onToday}>
          Today
        </Button>
        <IconButton label={`Previous ${period}`} onClick={() => props.onStep(-1)}>
          <CaretLeftIcon aria-hidden weight="bold" />
        </IconButton>
        <IconButton label={`Next ${period}`} onClick={() => props.onStep(1)}>
          <CaretRightIcon aria-hidden weight="bold" />
        </IconButton>
      </div>
    </div>
    <p role="status" className="mt-1 min-h-6 text-muted-foreground tabular-nums">
      {props.summary && (
        <>
          <span className="sr-only">{title}: </span>
          {props.summary}
        </>
      )}
      {props.isLoading && <span className="appears-late">Loading…</span>}
    </p>
  </>
)
