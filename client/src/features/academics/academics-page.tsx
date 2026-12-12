import { BooksIcon, PlusIcon } from '@phosphor-icons/react'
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
import { useAcademicItems, useSubjects, useUser } from '@/lib/queries'
import type { Subject } from '@/lib/types'
import { useListFilters } from '@/lib/use-list-filters'
import { filtersToQuery, filtersToSearch, readFilters, type View, VIEWS } from './item-filters'
import { ItemRow } from './item-row'
import { useItemSheet } from './item-sheet-context'
import { TYPE_LABELS, TYPES } from './labels'

const NO_SUBJECT = { id: 'none', name: 'No subject' }

export function AcademicsPage() {
  const { timeZone } = useUser()
  const { addItem } = useItemSheet()
  const { filters, addressWith, addressOfPage, narrow, goToPage } = useListFilters(
    readFilters,
    filtersToSearch,
  )
  const { view, text, types, subjectIds } = filters
  const items = useAcademicItems(filtersToQuery(filters))
  const subjects = useSubjects()
  const subjectChoices = subjects.data?.length ? [...subjects.data, NO_SUBJECT] : []

  const chips = [
    ...subjectIds.map((id) => ({
      key: id,
      label:
        [...subjectChoices, NO_SUBJECT].find((subject) => subject.id === id)?.name ?? 'Subject',
      onRemove: () => narrow({ subjectIds: toggled(subjectIds, id) }),
    })),
    ...types.map((type) => ({
      key: type,
      label: TYPE_LABELS[type],
      onRemove: () => narrow({ types: toggled(types, type) }),
    })),
  ]
  const clearAll = () => narrow({ subjectIds: [], types: [], text: '' })
  // A subject with nothing open yet is a place to add work, not a search that found nothing.
  const onlySubject =
    view === 'open' && chips.length === 1 && !text.trim()
      ? subjects.data?.find(({ id }) => id === subjectIds[0])
      : undefined

  return (
    <>
      <title>Academics · EduTrack</title>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl md:text-4xl">Academics</h1>
        <Button variant="outline" asChild>
          <Link to="/academics/subjects">
            <BooksIcon aria-hidden />
            Subjects
          </Link>
        </Button>
      </div>
      <ViewTabs
        label="Coursework views"
        views={VIEWS}
        current={view}
        addressOf={(next) => addressWith({ view: next })}
      />

      <div className="mt-5 flex items-end justify-between gap-2">
        <SearchBox
          label="Search coursework"
          applied={text}
          onSearch={(next) => narrow({ text: next })}
        />
        <FilterMenu
          groups={[
            {
              label: 'Type',
              options: TYPES.map((type) => ({
                value: type,
                label: TYPE_LABELS[type],
                checked: types.includes(type),
                onToggle: () => narrow({ types: toggled(types, type) }),
              })),
            },
            {
              label: 'Subject',
              options: subjectChoices.map(({ id, name }) => ({
                value: id,
                label: name,
                checked: subjectIds.includes(id),
                onToggle: () => narrow({ subjectIds: toggled(subjectIds, id) }),
              })),
            },
          ]}
        />
      </div>
      <FilterChips chips={chips} onClear={clearAll} />

      <ListCard
        label={`${VIEWS[view].label} coursework`}
        query={items}
        loadingLabel="Loading your coursework"
        errorTitle="Your coursework didn’t load"
        onClear={!onlySubject && (chips.length > 0 || text.trim()) ? clearAll : undefined}
        noMatch="No coursework matches that search and filter."
        empty={
          <EmptyView
            view={view}
            subject={onlySubject}
            onAdd={() => addItem({ subjectId: onlySubject?.id })}
          />
        }
      >
        {(page) =>
          page.items.map((item) => (
            <ItemRow key={item.id} item={item} today={todayIn(timeZone)} timeZone={timeZone} />
          ))
        }
      </ListCard>

      <Pager
        query={items}
        page={filters.page}
        nouns={['item', 'items']}
        addressOf={addressOfPage}
        onPage={goToPage}
      />
    </>
  )
}

const EMPTY_VIEWS: Record<View, string> = {
  open: 'No open coursework. Add the next assignment, exam or project you have.',
  today: 'Nothing is due today.',
  week: 'Nothing is due in the next 7 days.',
  late: 'Nothing is late.',
  submitted: 'Work you tick off waits here until you get the result.',
  done: 'Exams you’ve sat and work you’ve had back will collect here.',
}

interface EmptyViewProps {
  view: View
  subject: Subject | undefined
  onAdd: () => void
}

function EmptyView({ view, subject, onAdd }: EmptyViewProps) {
  return (
    <EmptyState title={subject ? `Nothing open in ${subject.name}.` : EMPTY_VIEWS[view]}>
      {view === 'open' || view === 'today' || view === 'week' ? (
        <Button variant="outline" onClick={onAdd}>
          <PlusIcon aria-hidden weight="bold" />
          Add coursework
        </Button>
      ) : (
        // Something new wouldn't show up in these, so point to the list it would.
        <Button variant="outline" asChild>
          <Link to="/academics">See open coursework</Link>
        </Button>
      )}
    </EmptyState>
  )
}
