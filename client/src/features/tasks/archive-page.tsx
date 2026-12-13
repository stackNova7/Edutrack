import { CaretLeftIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import { ListCard, Pager } from '@/components/list-page'
import { EmptyState } from '@/components/ui/status'
import { todayIn } from '@/lib/dates'
import { useTasks, useUser } from '@/lib/queries'
import { archiveQuery } from './task-filters'
import { ArchivedRow } from './task-row'
import { TaskToolbar } from './task-toolbar'
import { useTaskFilters } from './use-task-filters'
import { useTasksAddress } from './use-tasks-address'

/** Tasks that were put away: out of every list and the calendar, but not deleted. */
export function ArchivePage() {
  const { timeZone } = useUser()
  const tasksAddress = useTasksAddress()
  const state = useTaskFilters()
  const tasks = useTasks(archiveQuery(state.filters))

  return (
    <>
      <title>Archived tasks · EduTrack</title>
      <Link
        to={tasksAddress()}
        className="-ml-1 flex min-h-11 w-fit items-center gap-1 rounded-sm pr-2 font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground"
      >
        <CaretLeftIcon aria-hidden weight="bold" className="size-4" />
        My Tasks
      </Link>
      <h1 className="text-3xl md:text-4xl">Archived tasks</h1>
      <TaskToolbar state={state} label="Search the archive" />

      <ListCard
        label="Archived tasks"
        query={tasks}
        loadingLabel="Loading your archive"
        errorTitle="Your archive didn’t load"
        onClear={state.isNarrowed ? state.clearAll : undefined}
        noMatch="No archived tasks match that search and filter."
        empty={
          <EmptyState title="Nothing in the archive.">
            <p className="max-w-prose text-muted-foreground">
              Open a task and choose Archive to put it away here. It leaves your lists and calendar,
              and you can restore it at any time.
            </p>
          </EmptyState>
        }
      >
        {(page) =>
          page.tasks.map((task) => (
            <ArchivedRow key={task.id} task={task} today={todayIn(timeZone)} />
          ))
        }
      </ListCard>

      <Pager
        query={tasks}
        page={state.filters.page}
        nouns={['task', 'tasks']}
        addressOf={state.addressOfPage}
        onPage={state.goToPage}
      />
    </>
  )
}
