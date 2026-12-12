import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { toast } from 'sonner'
import { api, errorMessage, isSignedOut } from './api'
import { endLocalSession, SESSION_KEY } from './query-client'
import type {
  AcademicInput,
  AcademicItem,
  AcademicPage,
  CalendarEntry,
  Category,
  CategoryRef,
  Dashboard,
  Preferences,
  Subject,
  SubjectInput,
  Subtask,
  Task,
  TaskInput,
  TaskPage,
  User,
} from './types'

// --- Account ---

/** The signed-in person, or null when nobody is. */
export function useSession() {
  return useQuery({
    queryKey: SESSION_KEY,
    queryFn: async ({ signal }) => {
      try {
        return (await api<{ user: User }>('/me', { signal })).user
      } catch (error) {
        if (isSignedOut(error)) return null
        throw error
      }
    },
    staleTime: 5 * 60_000,
  })
}

/** The signed-in person, for screens that only signed-in people can reach. */
export function useUser(): User {
  const { data } = useSession()
  if (!data) throw new Error('useUser needs a signed-in person')
  return data
}

function useAuthRequest<Input>(path: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: Input) => api<{ user: User }>(path, { method: 'POST', body }),
    onSuccess: ({ user }) => client.setQueryData(SESSION_KEY, user),
  })
}

export const useSignIn = () => useAuthRequest<{ email: string; password: string }>('/auth/signin')

export const useSignUp = () =>
  useAuthRequest<{ name: string; email: string; password: string; timeZone: string }>(
    '/auth/signup',
  )

export const useFinishSetup = () =>
  useAuthRequest<{
    timeZone: string
    preferences: Partial<Preferences>
    categories: Omit<CategoryRef, 'id'>[]
    subjects: { name: string }[]
  }>('/me/onboarding')

export const useSignOut = () =>
  useMutation({
    mutationFn: () => api('/auth/signout', { method: 'POST' }),
    onSuccess: endLocalSession,
    onError: (error) => toast.error('You’re still signed in', { description: errorMessage(error) }),
  })

// --- Reading ---

export const useDashboard = () =>
  useQuery({
    queryKey: ['dashboard'],
    queryFn: ({ signal }) => api<Dashboard>('/dashboard', { signal }),
  })

export const useCalendar = (from: string, to: string) =>
  useQuery({
    queryKey: ['calendar', from, to],
    queryFn: ({ signal }) =>
      api<{ entries: CalendarEntry[] }>(`/calendar?from=${from}&to=${to}`, { signal }),
  })

export const useCategories = () =>
  useQuery({
    queryKey: ['categories'],
    queryFn: async ({ signal }) =>
      (await api<{ categories: Category[] }>('/categories', { signal })).categories,
  })

export const useTasks = (search: URLSearchParams) =>
  useQuery({
    queryKey: ['tasks', 'list', search.toString()],
    queryFn: ({ signal }) => api<TaskPage>(`/tasks?${search.toString()}`, { signal }),
    // Keeps the old list in place while the next page or filter loads.
    placeholderData: keepPreviousData,
  })

export const taskQuery = (id: string) =>
  queryOptions({
    queryKey: ['tasks', 'one', id],
    queryFn: async ({ signal }) => (await api<{ task: Task }>(`/tasks/${id}`, { signal })).task,
  })

/** One task, starting from the copy the list already has. */
export const useTask = (task: Task) => useQuery({ ...taskQuery(task.id), initialData: task })

export const useSubjects = () =>
  useQuery({
    queryKey: ['subjects'],
    queryFn: async ({ signal }) =>
      (await api<{ subjects: Subject[] }>('/subjects', { signal })).subjects,
  })

export const useAcademicItems = (search: URLSearchParams) =>
  useQuery({
    queryKey: ['academic-items', 'list', search.toString()],
    queryFn: ({ signal }) => api<AcademicPage>(`/academic-items?${search.toString()}`, { signal }),
    placeholderData: keepPreviousData,
  })

export const academicItemQuery = (id: string) =>
  queryOptions({
    queryKey: ['academic-items', 'one', id],
    queryFn: async ({ signal }) =>
      (await api<{ item: AcademicItem }>(`/academic-items/${id}`, { signal })).item,
  })

// --- Changing things ---

/**
 * Saves a change, then reloads everything on screen that shows it. A change that worked counts
 * as saved once that has finished, so nothing flashes back to its old state. A failure is
 * reported right away.
 */
function useChange<Input, Output>(
  shownIn: readonly string[],
  mutationFn: (input: Input) => Promise<Output>,
) {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: (_output, error) => {
      const reloaded = Promise.all(
        shownIn.map((key) => client.invalidateQueries({ queryKey: [key] })),
      )
      return error ? undefined : reloaded
    },
  })
}

const useTaskMutation = <Input, Output>(save: (input: Input) => Promise<Output>) =>
  useChange(['tasks', 'dashboard', 'calendar', 'categories'], save)

export const useCreateTask = () =>
  useTaskMutation((body: Partial<TaskInput> & { title: string; subtasks?: { title: string }[] }) =>
    api<{ task: Task }>('/tasks', { method: 'POST', body }),
  )

export const useUpdateTask = () =>
  useTaskMutation(({ id, ...body }: Partial<TaskInput> & { id: string }) =>
    api<{ task: Task }>(`/tasks/${id}`, { method: 'PATCH', body }),
  )

export const useDeleteTask = () =>
  useTaskMutation((id: string) => api(`/tasks/${id}`, { method: 'DELETE' }))

export const useAddSubtask = (taskId: string) =>
  useTaskMutation((title: string) =>
    api(`/tasks/${taskId}/subtasks`, { method: 'POST', body: { title } }),
  )

export const useUpdateSubtask = (taskId: string) =>
  useTaskMutation(({ id, isCompleted }: Pick<Subtask, 'id' | 'isCompleted'>) =>
    api(`/tasks/${taskId}/subtasks/${id}`, { method: 'PATCH', body: { isCompleted } }),
  )

export const useDeleteSubtask = (taskId: string) =>
  useTaskMutation((id: string) => api(`/tasks/${taskId}/subtasks/${id}`, { method: 'DELETE' }))

// Subjects show up inside coursework and the other way round, so both reload together.
const useAcademicMutation = <Input, Output>(save: (input: Input) => Promise<Output>) =>
  useChange(['academic-items', 'subjects', 'dashboard', 'calendar'], save)

export const useCreateAcademicItem = () =>
  useAcademicMutation((body: AcademicInput) =>
    api<{ item: AcademicItem }>('/academic-items', { method: 'POST', body }),
  )

export const useUpdateAcademicItem = () =>
  useAcademicMutation(({ id, ...body }: Partial<AcademicInput> & { id: string }) =>
    api<{ item: AcademicItem }>(`/academic-items/${id}`, { method: 'PATCH', body }),
  )

export const useDeleteAcademicItem = () =>
  useAcademicMutation((id: string) => api(`/academic-items/${id}`, { method: 'DELETE' }))

export const useCreateSubject = () =>
  useAcademicMutation((body: SubjectInput) =>
    api<{ subject: Subject }>('/subjects', { method: 'POST', body }),
  )

export const useUpdateSubject = () =>
  useAcademicMutation(({ id, ...body }: SubjectInput & { id: string }) =>
    api<{ subject: Subject }>(`/subjects/${id}`, { method: 'PATCH', body }),
  )

export const useDeleteSubject = () =>
  useAcademicMutation((id: string) => api(`/subjects/${id}`, { method: 'DELETE' }))
