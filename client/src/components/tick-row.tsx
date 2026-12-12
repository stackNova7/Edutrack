import { CaretRightIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import type { ReactNode } from 'react'
import { TickBox } from './tick-box'

interface TickRowProps {
  title: string
  tickLabel: string
  isDone: boolean
  onTick: () => void
  onOpen: () => void
  /** While what the row opens is still loading. */
  isOpening?: boolean
  /** A button of the row's own, beside the details where there's room. */
  action?: ReactNode
  /** The details under the title, as list items. */
  children: ReactNode
}

/** One thing to do in a list: tick it off on the left, open it by clicking the rest. */
export function TickRow(props: TickRowProps) {
  return (
    <li
      aria-busy={props.isOpening}
      className={cn(
        'relative flex items-start gap-1 py-2 pr-4 pl-2.5 transition-colors duration-150 hover:bg-secondary/60 sm:pr-5',
        props.isOpening && 'opacity-60 transition-opacity delay-200',
      )}
    >
      <TickBox label={props.tickLabel} checked={props.isDone} onChange={props.onTick} />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 py-2.5">
        <div className="min-w-48 flex-1">
          <button
            type="button"
            onClick={props.onOpen}
            className={cn(
              // The button's hit area covers the whole row; the other controls sit above it.
              'block w-full text-left font-medium break-words after:absolute after:inset-0',
              props.isDone && 'text-muted-foreground line-through',
            )}
          >
            {props.title}
          </button>
          <ul className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground empty:hidden">
            {props.children}
          </ul>
        </div>
        {props.action}
      </div>
      <CaretRightIcon
        aria-hidden
        className={cn(
          'size-4 shrink-0 text-muted-foreground',
          props.action ? 'sm:self-center max-sm:mt-3.5' : 'mt-3.5',
        )}
      />
    </li>
  )
}
