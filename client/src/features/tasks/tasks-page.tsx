import { PlusIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import {
  FilterChips,
  FilterMenu,
  ListCard,
  Pager,
  SearchBox,
  ViewTabs,
} from '@/components/list-page'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/status'
import { todayIn } from '@/lib/dates'
import { toggled } from '@/lib/list-filters'
import { useCategories, useTasks, useUser } from '@/lib/queries'
import type { Category } from '@/lib/types'
import { useListFilters } from '@/lib/use-list-filters'
import { PRIORITIES, PRIORITY_LABELS } from './labels'
import { filtersToQuery, filtersToSearch, readFilters, type View, VIEWS } from './task-filters'
import { TaskRow } from './task-row'
import { useTaskSheet } from './task-sheet-context'

export function TasksPage() {
  const { timeZone } = useUser()
  const { addTask } = useTaskSheet()
  const { filters, addressWith, addressOfPage, narrow, goToPage } = useListFilters(
    readFilters,
    filtersToSearch,
  )
  const { view, text, priorities, categoryIds } = filters
  const tasks = useTasks(filtersToQuery(filters))
  const categories = useCategories()

  const chips = [
    ...categoryIds.map((id) => ({
      key: id,
      label: categories.data?.find((category) => category.id === id)?.name ?? 'Category',
      onRemove: () => narrow({ categoryIds: toggled(categoryIds, id) }),
    })),
    ...priorities.map((priority) => ({
      key: priority,
      label: `${PRIORITY_LABELS[priority]} priority`,
      onRemove: () => narrow({ priorities: toggled(priorities, priority) }),
    })),
  ]
  const clearAll = () => narrow({ categoryIds: [], priorities: [], text: '' })
  // A category with nothing open yet is a place to add work, not a search that found nothing.
  const onlyCategory =
    view === 'open' && chips.length === 1 && !text.trim()
      ? categories.data?.find(({ id }) => id === categoryIds[0])
      : undefined

  return (
    <>
      <title>My Tasks · EduTrack</title>
      <h1 className="text-3xl md:text-4xl">My Tasks</h1>
      <ViewTabs
        label="Task views"
        views={VIEWS}
        current={view}
        addressOf={(next) => addressWith({ view: next })}
      />

      <div className="mt-5 flex items-end justify-between gap-2">
        <SearchBox
          label="Search tasks"
          applied={text}
          onSearch={(next) => narrow({ text: next })}
        />
        <FilterMenu
          groups={[
            {
              label: 'Priority',
              options: PRIORITIES.map((priority) => ({
                value: priority,
                label: PRIORITY_LABELS[priority],
                checked: priorities.includes(priority),
                onToggle: () => narrow({ priorities: toggled(priorities, priority) }),
              })),
            },
            {
              label: 'Category',
              options: (categories.data ?? []).map(({ id, name }) => ({
                value: id,
                label: name,
                checked: categoryIds.includes(id),
                onToggle: () => narrow({ categoryIds: toggled(categoryIds, id) }),
              })),
            },
          ]}
        />
      </div>
      <FilterChips chips={chips} onClear={clearAll} />

      <ListCard
        label={`${VIEWS[view].label} tasks`}
        query={tasks}
        loadingLabel="Loading your tasks"
        errorTitle="Your tasks didn’t load"
        onClear={!onlyCategory && (chips.length > 0 || text.trim()) ? clearAll : undefined}
        noMatch="No tasks match that search and filter."
        empty={
          <EmptyView
            view={view}
            category={onlyCategory}
            onAdd={() => addTask({ categoryId: onlyCategory?.id })}
          />
        }
      >
        {(page) =>
          page.tasks.map((task) => <TaskRow key={task.id} task={task} today={todayIn(timeZone)} />)
        }
      </ListCard>

      <Pager
        query={tasks}
        page={filters.page}
        nouns={['task', 'tasks']}
        addressOf={addressOfPage}
        onPage={goToPage}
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
