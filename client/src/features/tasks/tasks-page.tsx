import { FunnelSimpleIcon, MagnifyingGlassIcon, PlusIcon, XIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { useShortcut } from '@/app/use-shortcuts'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Menu, MenuCheckboxItem, MenuContent, MenuLabel, MenuTrigger } from '@/components/ui/menu'
import { Card, EmptyState, LoadError, LoadingRows } from '@/components/ui/status'
import { todayIn } from '@/lib/dates'
import { useCategories, useTasks, useUser } from '@/lib/queries'
import { PRIORITIES, PRIORITY_LABELS } from './labels'
import {
  filtersToQuery,
  filtersToSearch,
  PAGE_SIZE,
  readFilters,
  type TaskFilters,
  type View,
  VIEWS,
} from './task-filters'
import { TaskRow } from './task-row'
import { useTaskSheet } from './task-sheet-context'

const toggled = <T,>(values: T[], value: T) =>
  values.includes(value) ? values.filter((other) => other !== value) : [...values, value]

const bringIntoView = (tab: HTMLElement | null) =>
  tab?.scrollIntoView({ block: 'nearest', inline: 'center' })

export function TasksPage() {
  const { timeZone } = useUser()
  const { addTask } = useTaskSheet()
  const [search, setSearch] = useSearchParams()
  const filters = readFilters(search)
  const tasks = useTasks(filtersToQuery(filters))
  const categories = useCategories()

  /** The address for these filters with some changes, back on the first page. */
  const searchWith = (changes: Partial<TaskFilters>) =>
    filtersToSearch({ ...filters, page: 1, ...changes })
  const narrow = (changes: Partial<TaskFilters>) =>
    setSearch(searchWith(changes), { replace: true })

  const chips = [
    ...filters.categoryIds.map((id) => ({
      key: id,
      label: categories.data?.find((category) => category.id === id)?.name ?? 'Category',
      remove: { categoryIds: toggled(filters.categoryIds, id) },
    })),
    ...filters.priorities.map((priority) => ({
      key: priority,
      label: `${PRIORITY_LABELS[priority]} priority`,
      remove: { priorities: toggled(filters.priorities, priority) },
    })),
  ]
  const isNarrowed = chips.length > 0 || filters.text.trim() !== ''

  const clearAll = () => narrow({ categoryIds: [], priorities: [], text: '' })

  const total = tasks.data?.total ?? 0
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const firstShown = (filters.page - 1) * PAGE_SIZE + 1
  const lastShown = Math.min(filters.page * PAGE_SIZE, total)
  // Happens when the last page's only task is ticked off or deleted.
  const isPastTheEnd = tasks.isSuccess && !tasks.isPlaceholderData && filters.page > lastPage
  const goToPage = (page: number) => {
    setSearch(searchWith({ page }))
    window.scrollTo(0, 0)
    document.getElementById('main')?.focus({ preventScroll: true })
  }
  const onlyCategory = filters.categoryIds.length === 1 ? filters.categoryIds[0] : undefined

  return (
    <>
      {isPastTheEnd && (
        <Navigate replace to={{ search: searchWith({ page: lastPage }).toString() }} />
      )}
      <title>My Tasks · EduTrack</title>
      <h1 className="text-3xl md:text-4xl">My Tasks</h1>

      {/* Phones swipe this row sideways; the cut-off last view shows that there is more. */}
      <nav
        aria-label="Task views"
        className="-mx-4 mt-5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0"
      >
        <ul className="flex w-max gap-1 border-b sm:w-auto">
          {(Object.keys(VIEWS) as View[]).map((view) => (
            <li key={view}>
              <Link
                ref={filters.view === view ? bringIntoView : undefined}
                to={{ search: searchWith({ view }).toString() }}
                aria-current={filters.view === view ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center rounded-t-md border border-b-0 px-4 -outline-offset-3 whitespace-nowrap transition-colors duration-150',
                  filters.view === view
                    ? 'bg-card font-semibold'
                    : 'border-transparent text-muted-foreground hover:bg-foreground/7 active:bg-foreground/12',
                )}
              >
                {VIEWS[view].label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-5 flex items-end justify-between gap-2">
        <SearchBox applied={filters.text} onSearch={(text) => narrow({ text })} />
        <Menu>
          <MenuTrigger asChild>
            <Button variant="outline">
              <FunnelSimpleIcon aria-hidden />
              Filter
            </Button>
          </MenuTrigger>
          <MenuContent align="end">
            <MenuLabel>Priority</MenuLabel>
            {PRIORITIES.map((priority) => (
              <MenuCheckboxItem
                key={priority}
                checked={filters.priorities.includes(priority)}
                onSelect={(event) => event.preventDefault()}
                onCheckedChange={() =>
                  narrow({ priorities: toggled(filters.priorities, priority) })
                }
              >
                {PRIORITY_LABELS[priority]}
              </MenuCheckboxItem>
            ))}
            {!!categories.data?.length && <MenuLabel>Category</MenuLabel>}
            {categories.data?.map((category) => (
              <MenuCheckboxItem
                key={category.id}
                checked={filters.categoryIds.includes(category.id)}
                onSelect={(event) => event.preventDefault()}
                onCheckedChange={() =>
                  narrow({ categoryIds: toggled(filters.categoryIds, category.id) })
                }
              >
                {category.name}
              </MenuCheckboxItem>
            ))}
          </MenuContent>
        </Menu>
      </div>

      {chips.length > 0 && (
        <ul aria-label="Active filters" className="mt-3 flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <li key={chip.key}>
              <Button
                variant="outline"
                size="small"
                aria-label={`Remove filter: ${chip.label}`}
                onClick={() => narrow(chip.remove)}
              >
                {chip.label}
                <XIcon aria-hidden weight="bold" className="size-4!" />
              </Button>
            </li>
          ))}
          <li>
            <Button variant="ghost" size="small" onClick={clearAll}>
              Clear all
            </Button>
          </li>
        </ul>
      )}

      <Card
        aria-label={`${VIEWS[filters.view].label} tasks`}
        aria-busy={tasks.isPlaceholderData}
        className={cn(
          'mt-5 overflow-clip',
          tasks.isPlaceholderData && 'opacity-60 transition-opacity delay-200',
        )}
      >
        {tasks.isPending ? (
          <LoadingRows label="Loading your tasks" rows={6} />
        ) : !tasks.data ? (
          <LoadError
            title="Your tasks didn’t load"
            error={tasks.error}
            onRetry={() => void tasks.refetch()}
          />
        ) : total === 0 ? (
          isNarrowed ? (
            <EmptyState title="No tasks match that search and filter.">
              <Button variant="outline" onClick={clearAll}>
                Clear search and filters
              </Button>
            </EmptyState>
          ) : (
            <EmptyView view={filters.view} onAdd={() => addTask()} />
          )
        ) : (
          <ul className="divide-y">
            {tasks.data.tasks.map((task) => (
              <TaskRow key={task.id} task={task} today={todayIn(timeZone)} />
            ))}
          </ul>
        )}
      </Card>

      {total > 0 && (
        <nav aria-label="Pages" className="mt-4 flex min-h-11 items-center justify-between gap-3">
          <p role="status" className="text-sm text-muted-foreground tabular-nums">
            {lastPage === 1
              ? `${total} ${total === 1 ? 'task' : 'tasks'}`
              : `${firstShown} to ${lastShown} of ${total}`}
          </p>
          {lastPage > 1 && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                disabled={filters.page <= 1}
                onClick={() => goToPage(filters.page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                disabled={filters.page >= lastPage}
                onClick={() => goToPage(filters.page + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </nav>
      )}
      {onlyCategory && total > 0 && (
        <Button variant="outline" className="mt-2" onClick={() => addTask(onlyCategory)}>
          <PlusIcon aria-hidden weight="bold" />
          Add a task to this category
        </Button>
      )}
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

function EmptyView({ view, onAdd }: { view: View; onAdd: () => void }) {
  return (
    <EmptyState title={EMPTY_VIEWS[view]}>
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

interface SearchBoxProps {
  /** The search in the page address. */
  applied: string
  onSearch: (text: string) => void
}

/** Searches shortly after the person stops typing. */
function SearchBox({ applied, onSearch }: SearchBoxProps) {
  const input = useRef<HTMLInputElement>(null)
  useShortcut('/', () => input.current?.focus())

  const [text, setText] = useState(applied)
  const [sent, setSent] = useState(applied)
  const [lastApplied, setLastApplied] = useState(applied)
  // The address can change from elsewhere: the back button, a category link, "Clear all".
  // Then the box follows it. When the change is this box's own search, typing carries on.
  if (applied !== lastApplied) {
    setLastApplied(applied)
    if (applied !== sent) {
      setSent(applied)
      setText(applied)
    }
  }

  const search = useEffectEvent(() => {
    setSent(text)
    onSearch(text)
  })
  useEffect(() => {
    if (text === applied) return
    const timer = setTimeout(() => search(), 250)
    return () => clearTimeout(timer)
  }, [text, applied])

  return (
    <div role="search" className="flex-1 sm:max-w-sm">
      <Field label="Search tasks">
        {(control) => (
          <div className="relative">
            <MagnifyingGlassIcon
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              {...control}
              ref={input}
              type="search"
              maxLength={100}
              className="pl-12"
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </div>
        )}
      </Field>
    </div>
  )
}
