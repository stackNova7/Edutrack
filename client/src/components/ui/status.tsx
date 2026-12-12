import { WarningCircleIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import type { ComponentProps, ReactNode } from 'react'
import { errorMessage } from '@/lib/api'
import { Button } from './button'

const Skeleton = ({ className }: { className?: string }) => (
  <div className={cn('rounded-sm bg-foreground/8', className)} />
)

/** Placeholder rows for a list. Screen readers hear `label` instead. */
export function LoadingRows({ label, rows = 4 }: { label: string; rows?: number }) {
  return (
    <div role="status" className="appears-late divide-y">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} aria-hidden className="flex items-center gap-4 px-5 py-4.5">
          <Skeleton className="size-6 rounded-full" />
          <div className="grid flex-1 gap-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
        </div>
      ))}
    </div>
  )
}

/** Says what didn't load and offers another try. */
export function LoadError({
  title,
  error,
  onRetry,
  className,
}: {
  title: string
  error: unknown
  onRetry: () => void
  className?: string
}) {
  return (
    <div role="alert" className={cn('grid justify-items-start gap-3 p-5', className)}>
      <div className="flex gap-3">
        <WarningCircleIcon
          aria-hidden
          weight="fill"
          className="mt-0.5 size-5 shrink-0 text-destructive"
        />
        <div>
          <p className="font-semibold">{title}</p>
          <p className="text-muted-foreground">{errorMessage(error)}</p>
        </div>
      </div>
      <Button variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </div>
  )
}

/** Why a list is empty, and what fills it. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="grid justify-items-start gap-3 px-5 py-8">
      <p className="font-semibold">{title}</p>
      {children}
    </div>
  )
}

export const Card = ({ className, ...props }: ComponentProps<'section'>) => (
  <section className={cn('rounded-xl border bg-card', className)} {...props} />
)
