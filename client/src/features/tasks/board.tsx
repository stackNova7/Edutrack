import { PlusIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { type DragEvent, type ReactNode, useCallback, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { Card, EmptyState, LoadError } from '@/components/ui/status'
import { todayIn } from '@/lib/dates'
import { useTaskColumns, useUnsavedTaskChanges, useUser } from '@/lib/queries'
import type { Task, TaskPage, TaskStatus } from '@/lib/types'
import { useKeepPlace } from '@/lib/use-keep-place'
import { BoardCard } from './board-card'
import { COLUMNS, withMoves } from './board-moves'
import { STATUS_LABELS } from './labels'
import { columnQuery, type View } from './task-filters'
import { useTaskSheet } from './task-sheet-context'
import type { TaskFilterState } from './use-task-filters'
import { useTaskStatus } from './use-task-status'

/** My Tasks as three columns, from what is waiting to what is done. */
export function Board({ state }: { state: TaskFilterState }) {
  const { filters } = state
  const { timeZone } = useUser()
  const { addTask } = useTaskSheet()
  const { setStatus } = useTaskStatus()
  const unsaved = useUnsavedTaskChanges()
  const board = useTaskColumns({
    todo: columnQuery(filters, 'todo'),
    in_progress: columnQuery(filters, 'in_progress'),
    completed: columnQuery(filters, 'completed'),
  })
  const columns = board.data && withMoves(board.data, unsaved)

  const [dragged, setDragged] = useState<Task>()
  const [announcement, setAnnouncement] = useState('')
  const lastMoved = useRef<string>(undefined)
  const takeFocus = useCallback((id: string) => {
    if (lastMoved.current !== id) return false
    lastMoved.current = undefined
    return true
  }, [])

  const move = (task: Task, status: TaskStatus) => {
    // A task that is still being saved stays put until the API has answered.
    if (status === task.status || unsaved.some(({ id }) => id === task.id)) return
    lastMoved.current = task.id
    // Finishing a task has its own message.
    setAnnouncement(
      status === 'completed' ? '' : `“${task.title}” moved to ${STATUS_LABELS[status]}`,
    )
    void setStatus(task, status)
  }

  if (board.isError && !columns) {
    return (
      <Card className="mt-5">
        <LoadError
          title="Your board didn’t load"
          error={board.error}
          onRetry={() => void board.refetch()}
        />
      </Card>
    )
  }

  const today = todayIn(timeZone)
  const isChanging = board.isPlaceholderData
  const isEmpty = columns && COLUMNS.every((status) => columns[status].total === 0)
  // A category without tasks is a place to add some, not a search that found nothing.
  const isSearch = state.isNarrowed && !state.onlyCategory

  return (
    <>
      <p role="status" className="sr-only">
        {columns ? announcement : 'Loading your board'}
      </p>
      {isEmpty && isSearch && (
        <Card className="mt-5">
          <EmptyState title="No tasks match that search and filter.">
            <Button variant="outline" onClick={state.clearAll}>
              Clear search and filters
            </Button>
          </EmptyState>
        </Card>
      )}
      <div
        aria-busy={!columns || isChanging}
        className={cn(
          // Phones swipe from column to column; the edge of the next one shows there is more.
          // `relative` keeps the hidden text of columns off screen from widening the page.
          'relative -mx-4 mt-5 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0',
          isChanging && 'opacity-60 transition-opacity delay-200',
        )}
      >
        {COLUMNS.map((status) => (
          <Column
            key={status}
            status={status}
            page={columns?.[status]}
            emptyText={isSearch ? !isEmpty && 'No matches.' : emptyText(status, filters.view)}
            canDrop={dragged !== undefined && dragged.status !== status}
            onDrop={() => {
              if (dragged) move(dragged, status)
              setDragged(undefined)
            }}
            onAdd={() =>
              addTask({
                status,
                categoryId: state.onlyCategoryId,
                date: filters.view === 'today' ? today : undefined,
              })
            }
            restOf={state.addressWith({
              layout: 'list',
              view: status === 'completed' ? 'done' : filters.view,
            })}
          >
            {(task) => (
              <BoardCard
                key={task.id}
                task={task}
                today={today}
                onDragStart={() => setDragged(task)}
                onDragEnd={() => setDragged(undefined)}
                onMove={(next) => move(task, next)}
                takeFocus={takeFocus}
              />
            )}
          </Column>
        ))}
      </div>
    </>
  )
}

function emptyText(status: TaskStatus, view: View) {
  if (status === 'in_progress') return 'Move a task here when you start it.'
  if (status === 'completed') return 'Move a task here when it’s done.'
  if (view === 'today') return 'Nothing waiting for today.'
  if (view === 'week') return 'Nothing waiting in the next 7 days.'
  return 'Nothing waiting. Add the next thing you need to do.'
}

interface ColumnProps {
  status: TaskStatus
  /** Undefined while it loads. */
  page: TaskPage | undefined
  emptyText: string | false
  /** Whether the task being dragged can go here. */
  canDrop: boolean
  onDrop: () => void
  onAdd: () => void
  /** The address of the list with the tasks that don't fit here. */
  restOf: URLSearchParams
  children: (task: Task) => ReactNode
}

function Column({ status, page, canDrop, ...props }: ColumnProps) {
  const [isOver, setIsOver] = useState(false)
  const keepPlace = useKeepPlace(page)
  const label = STATUS_LABELS[status]
  const isTarget = canDrop && isOver

  const acceptDrag = (event: DragEvent) => {
    if (!canDrop) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    setIsOver(true)
  }

  return (
    <section
      {...keepPlace}
      aria-labelledby={`column-${status}`}
      // Both, so that a quick flick that lets go right after entering still counts.
      onDragEnter={acceptDrag}
      onDragOver={acceptDrag}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsOver(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setIsOver(false)
        props.onDrop()
      }}
      className={cn(
        'w-[82%] max-w-80 shrink-0 snap-start rounded-xl bg-secondary p-2 md:w-auto dark:bg-black/35 md:max-w-none md:min-w-0',
        isTarget && 'outline-3 -outline-offset-3 outline-ring',
      )}
    >
      <header className="flex items-center gap-2 pl-2">
        <h2 id={`column-${status}`} className="text-lg">
          {label}
        </h2>
        {page && (
          <p className="text-muted-foreground tabular-nums">
            {page.total}
            <span className="sr-only">{page.total === 1 ? ' task' : ' tasks'}</span>
          </p>
        )}
        <IconButton label={`Add a task to ${label}`} className="ml-auto" onClick={props.onAdd}>
          <PlusIcon aria-hidden weight="bold" />
        </IconButton>
      </header>
      {!page ? (
        <div aria-hidden className="appears-late mt-1 grid gap-2">
          <div className="h-20 rounded-lg bg-foreground/8" />
          <div className="h-20 rounded-lg bg-foreground/8" />
        </div>
      ) : page.tasks.length > 0 ? (
        <ul className="mt-1 grid grid-cols-1 gap-2">{page.tasks.map(props.children)}</ul>
      ) : (
        <p className="min-h-14 px-2 pt-2 text-muted-foreground">{props.emptyText}</p>
      )}
      {page && page.total > page.tasks.length && (
        <p className="px-2 py-3 text-sm text-muted-foreground">
          {status === 'completed' ? 'The newest' : 'The first'} {page.tasks.length} are here.{' '}
          <Link to={{ search: props.restOf.toString() }} className="text-link">
            {status === 'completed' ? 'See all done tasks' : 'See all open tasks'}
          </Link>
        </p>
      )}
    </section>
  )
}
