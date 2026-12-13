import { CaretRightIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import type { ReactNode } from 'react'
import { TickBox } from './tick-box'

interface TickRowProps {
  title: string
  /** Left out for something that is only being looked at, like an archived task. */
  tick?: { label: string; onTick: () => void }
  isDone: boolean
  /** Left out where there is nothing to open, like the example week on the landing page. */
  onOpen?: () => void
  /** While what the row opens is still loading. */
  isOpening?: boolean
  /** A button of the row's own, beside the details where there's room. */
  action?: ReactNode
  /** A small button of the row's own, which stays beside the title on phones too. */
  sideAction?: ReactNode
  /** The details under the title, as list items. */
  children: ReactNode
}

/** One thing to do in a list: tick it off on the left, open it by clicking the rest. */
export function TickRow(props: TickRowProps) {
  const titleStyle = cn(
    'text-left font-medium break-words',
    props.isDone && 'text-muted-foreground line-through',
  )
  return (
    <li
      aria-busy={props.isOpening}
      className={cn(
        'relative flex items-start gap-1 py-2 pr-4 pl-2.5 transition-colors duration-150 sm:pr-5',
        props.onOpen && 'hover:bg-secondary/60',
        !props.tick && 'pl-5',
        props.isOpening && 'opacity-60 transition-opacity delay-200',
      )}
    >
      {props.tick && (
        <TickBox label={props.tick.label} checked={props.isDone} onChange={props.tick.onTick} />
      )}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 py-2.5">
        <div className={cn('flex-1', props.action ? 'min-w-48' : 'min-w-0')}>
          {props.onOpen ? (
            <button
              type="button"
              onClick={props.onOpen}
              // The button's hit area covers the whole row; the other controls sit above it.
              className={cn(titleStyle, 'block w-full after:absolute after:inset-0')}
            >
              {props.title}
            </button>
          ) : (
            <p className={titleStyle}>{props.title}</p>
          )}
          <ul className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground empty:hidden">
            {props.children}
          </ul>
        </div>
        {props.action}
      </div>
      {props.sideAction && <div className="relative z-10 sm:self-center">{props.sideAction}</div>}
      {props.onOpen && (
        <CaretRightIcon
          aria-hidden
          className={cn(
            'size-4 shrink-0 text-muted-foreground',
            props.action || props.sideAction ? 'sm:self-center max-sm:mt-3.5' : 'mt-3.5',
          )}
        />
      )}
    </li>
  )
}
