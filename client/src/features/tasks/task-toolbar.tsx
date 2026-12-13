import { FilterChips, FilterMenu, SearchBox } from '@/components/list-page'
import type { TaskFilterState } from './use-task-filters'

/** Search and filters, and under them the filters in use. */
export function TaskToolbar({ state, label }: { state: TaskFilterState; label: string }) {
  return (
    <>
      <div className="mt-5 flex items-end justify-between gap-2">
        <SearchBox
          label={label}
          applied={state.filters.text}
          onSearch={(text) => state.narrow({ text })}
        />
        <FilterMenu groups={state.menu} />
      </div>
      <FilterChips chips={state.chips} onClear={state.clearAll} />
    </>
  )
}
