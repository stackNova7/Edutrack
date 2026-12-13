import { ArchiveIcon, KanbanIcon, ListIcon, PlusIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { Link } from 'react-router'
import { ListCard, Pager, ViewTabs } from '@/components/list-page'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/status'
import { todayIn } from '@/lib/dates'
import { useTaskLayout } from '@/lib/device-settings'
import { useTasks, useUser } from '@/lib/queries'
import type { Category } from '@/lib/types'
import { Board } from './board'
import { BOARD_VIEWS, filtersToQuery, type Layout, type View, VIEWS } from './task-filters'
import { TaskRow } from './task-row'
import { useTaskSheet } from './task-sheet-context'
import { TaskToolbar } from './task-toolbar'
import { type TaskFilterState, useTaskFilters } from './use-task-filters'

export function TasksPage() {
  const state = useTaskFilters()
  const { layout, view } = state.filters

  return (
    <>
      <title>My Tasks · EduTrack</title>
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <h1 className="mr-auto text-3xl md:text-4xl">My Tasks</h1>
        <LayoutSwitch state={state} />
        <Button variant="outline" className="max-sm:w-11 max-sm:px-0" asChild>
          <Link to="/tasks/archive">
            <ArchiveIcon aria-hidden />
            <span className="max-sm:sr-only">Archive</span>
          </Link>
        </Button>
      </div>
      <ViewTabs<View>
        label="Task views"
        views={layout === 'board' ? BOARD_VIEWS : VIEWS}
        current={view}
        addressOf={(next) => state.addressWith({ view: next })}
      />
      <TaskToolbar state={state} label="Search tasks" />
      {layout === 'board' ? <Board state={state} /> : <TaskList state={state} />}
    </>
  )
}

const LAYOUTS = {
  list: { label: 'List', icon: ListIcon },
  board: { label: 'Board', icon: KanbanIcon },
}

/** Shows the same tasks as a list or a board. The choice is kept for the next visit. */
function LayoutSwitch({ state }: { state: TaskFilterState }) {
  const [, saveLayout] = useTaskLayout()
  const { layout: current, view } = state.filters

  return (
    <nav aria-label="Layout" className="flex rounded-md border border-input bg-card">
      {(Object.keys(LAYOUTS) as Layout[]).map((layout) => {
        const { label, icon: LayoutIcon } = LAYOUTS[layout]
        const isCurrent = layout === current
        // The board has no tabs for late and done tasks: it has them all in its columns.
        const nextView = layout === 'board' && !BOARD_VIEWS[view] ? 'open' : view
        return (
          <Link
            key={layout}
            to={{ search: state.addressWith({ layout, view: nextView }).toString() }}
            aria-current={isCurrent ? 'true' : undefined}
            onClick={() => saveLayout(layout)}
            className={cn(
              'flex h-10.5 min-w-11 items-center justify-center gap-2 px-2.5 transition-colors duration-150 first:rounded-l-[11px] last:rounded-r-[11px] sm:px-3.5 [&_svg]:size-5',
              isCurrent
                ? 'bg-foreground font-semibold text-background'
                : 'text-muted-foreground hover:bg-foreground/7 active:bg-foreground/12',
            )}
          >
            <LayoutIcon aria-hidden weight={isCurrent ? 'bold' : 'regular'} />
            <span className="max-sm:sr-only">{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

function TaskList({ state }: { state: TaskFilterState }) {
  const { timeZone } = useUser()
  const { addTask } = useTaskSheet()
  const { filters } = state
  const { view } = filters
  const tasks = useTasks(filtersToQuery(filters))
  const today = todayIn(timeZone)
  // A category with nothing open yet is a place to add work, not a search that found nothing.
  const onlyCategory = view === 'open' ? state.onlyCategory : undefined

  return (
    <>
      <ListCard
        label={`${VIEWS[view].label} tasks`}
        query={tasks}
        loadingLabel="Loading your tasks"
        errorTitle="Your tasks didn’t load"
        onClear={!onlyCategory && state.isNarrowed ? state.clearAll : undefined}
        noMatch="No tasks match that search and filter."
        empty={
          <EmptyView
            view={view}
            category={onlyCategory}
            onAdd={() =>
              addTask({
                categoryId: onlyCategory?.id,
                date: view === 'today' ? today : undefined,
              })
            }
          />
        }
      >
        {(page) =>
          page.tasks.map((task) => (
            <TaskRow key={task.id} task={task} today={today} canArchive={view === 'done'} />
          ))
        }
      </ListCard>

      <Pager
        query={tasks}
        page={filters.page}
        nouns={['task', 'tasks']}
        addressOf={state.addressOfPage}
        onPage={state.goToPage}
      />
    </>
  )
}

const EMPTY_VIEWS: Record<View, string> = {
  open: 'No open tasks. Add the next thing you need to do.',
  today: 'Nothing left for today.',
  week: 'Nothing due in the next 7 days.',
  late: 'Nothing is late.',
  done: 'Tasks you tick off will collect here.',
}

interface EmptyViewProps {
  view: View
  category: Category | undefined
  onAdd: () => void
}

function EmptyView({ view, category, onAdd }: EmptyViewProps) {
  return (
    <EmptyState title={category ? `Nothing open in ${category.name}.` : EMPTY_VIEWS[view]}>
      {view === 'late' || view === 'done' ? (
        // A new task wouldn't show up in these two, so point to the list it would.
        <Button variant="outline" asChild>
          <Link to="/tasks">See open tasks</Link>
        </Button>
      ) : (
        <Button variant="outline" onClick={onAdd}>
          <PlusIcon aria-hidden weight="bold" />
          Add a task
        </Button>
      )}
    </EmptyState>
  )
}
