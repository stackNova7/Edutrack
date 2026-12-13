import { useTaskLayout } from '@/lib/device-settings'

/** Where links to My Tasks go: the list, or the board for people who used that last. */
export function useTasksAddress() {
  const [layout] = useTaskLayout()
  return (filters: Record<string, string> = {}) => {
    const search = new URLSearchParams(filters)
    if (layout === 'board') search.set('layout', 'board')
    return search.size > 0 ? `/tasks?${search.toString()}` : '/tasks'
  }
}
