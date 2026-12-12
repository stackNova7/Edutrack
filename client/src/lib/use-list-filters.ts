import { useSearchParams } from 'react-router'
import type { ListFilters } from './list-filters'

/** The filters in the page address, and the ways a list page changes them. */
export function useListFilters<F extends ListFilters<string>>(
  read: (search: URLSearchParams) => F,
  write: (filters: F) => URLSearchParams,
) {
  const [search, setSearch] = useSearchParams()
  const filters = read(search)
  /** The address for these filters with some changes, back on the first page. */
  const addressWith = (changes: Partial<F>) => write({ ...filters, page: 1, ...changes })

  const addressOfPage = (page: number) => write({ ...filters, page })

  return {
    filters,
    addressWith,
    addressOfPage,
    narrow: (changes: Partial<F>) => setSearch(addressWith(changes), { replace: true }),
    goToPage: (page: number) => {
      setSearch(addressOfPage(page))
      window.scrollTo(0, 0)
      document.getElementById('main')?.focus({ preventScroll: true })
    },
  }
}
