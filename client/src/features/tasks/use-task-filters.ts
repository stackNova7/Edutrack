import { toggled } from '@/lib/list-filters'
import { useCategories } from '@/lib/queries'
import { useListFilters } from '@/lib/use-list-filters'
import { PRIORITIES, PRIORITY_LABELS } from './labels'
import { filtersToSearch, readFilters } from './task-filters'

/** The search and filters that My Tasks and its archive share, ready for the toolbar. */
export function useTaskFilters() {
  const list = useListFilters(readFilters, filtersToSearch)
  const categories = useCategories()
  const { narrow } = list
  const { text, priorities, categoryIds } = list.filters

  const onlyId = categoryIds.length === 1 ? categoryIds[0] : undefined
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

  return {
    ...list,
    chips,
    /** The only category on screen, which a new task starts with. */
    onlyCategoryId: onlyId === 'none' ? undefined : onlyId,
    /** Set when that category is all there is to the filters, so an empty list isn't a miss. */
    onlyCategory:
      chips.length === 1 && !text.trim()
        ? categories.data?.find((category) => category.id === onlyId)
        : undefined,
    /** Whether a search or filter hides anything. */
    isNarrowed: chips.length > 0 || text.trim() !== '',
    clearAll: () => narrow({ categoryIds: [], priorities: [], text: '' }),
    menu: [
      {
        label: 'Priority',
        options: PRIORITIES.map((priority) => ({
          value: priority as string,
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
    ],
  }
}

export type TaskFilterState = ReturnType<typeof useTaskFilters>
