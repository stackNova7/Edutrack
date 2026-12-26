import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useCallback } from 'react'
import { toast } from 'sonner'
import { api, errorMessage, isSignedOut } from './api'
import { endLocalSession, SESSION_KEY } from './query-client'
import { saveFile } from './save-file'
import type {
  AcademicInput,
  AcademicItem,
  AcademicPage,
  Analytics,
  AssistantAnswer,
  AssistantState,
  Block,
  BlockInput,
  BlockScope,
  CalendarEntry,
  Category,
  CategoryRef,
  ChatMessage,
  Dashboard,
  Goal,
  GoalInput,
  Habit,
  HabitInput,
  Milestone,
  Semester,
  SemesterInput,
  TimeEntries,
  TimeEntry,
  TimeEntryInput,
  Preferences,
  Reminder,
  Subject,
  SubjectInput,
  Subtask,
  Task,
  TaskInput,
  TaskPage,
  TaskStatus,
  User,
  ReviewNotes,
  WeekReview,
  WeeklyReview,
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

/** Whether a forgotten password can be replaced by email. It can't without a mail server. */
export const useCanResetPassword = () =>
  useQuery({
    queryKey: ['password-reset'],
    queryFn: ({ signal }) => api<{ available: boolean }>('/auth/password-reset', { signal }),
    staleTime: Infinity,
    select: ({ available }) => available,
  })

export const useForgotPassword = () =>
  useMutation({
    mutationFn: (body: { email: string }) => api('/auth/forgot-password', { method: 'POST', body }),
  })

export const useResetPassword = () =>
  useMutation({
    mutationFn: (body: { token: string; password: string }) =>
      api('/auth/reset-password', { method: 'POST', body }),
    // Every device is signed out, this one included.
    onSuccess: endLocalSession,
  })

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

interface UpdateMeInput extends Partial<Pick<User, 'name' | 'email' | 'timeZone'>> {
  /** Needed only when the email changes. */
  currentPassword?: string
  preferences?: Partial<Preferences>
}

export function useUpdateMe() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: UpdateMeInput) => api<{ user: User }>('/me', { method: 'PATCH', body }),
    onSuccess: ({ user }, { timeZone, preferences }) => {
      client.setQueryData(SESSION_KEY, user)
      if (!timeZone && !preferences) return
      // Due dates, weeks and what counts as late all follow these.
      void client.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== SESSION_KEY[0] })
    },
  })
}

export const useChangePassword = () =>
  useMutation({
    mutationFn: (body: { currentPassword: string; newPassword: string }) =>
      api<{ otherSessionsEnded: number }>('/me/password', { method: 'POST', body }),
  })

/** Fetches everything kept about the person and saves it as a file. */
export const useDownloadData = () =>
  useMutation({
    mutationFn: () => api<{ file: { madeOn: string } }>('/me/export'),
    onSuccess: (data) =>
      saveFile(
        `edutrack-${data.file.madeOn}.json`,
        JSON.stringify(data, null, 2),
        'application/json',
      ),
  })

export const useDeleteAccount = () =>
  useMutation({
    mutationFn: (body: { currentPassword: string }) => api('/me/delete', { method: 'POST', body }),
    onSuccess: () => {
      endLocalSession()
      toast.success('Your account is deleted')
    },
  })

// --- Reading ---

export const useDashboard = () =>
  useQuery({
    queryKey: ['dashboard'],
    queryFn: ({ signal }) => api<Dashboard>('/dashboard', { signal }),
  })

export const useAnalytics = (from: string, to: string) =>
  useQuery({
    queryKey: ['analytics', from, to],
    queryFn: ({ signal }) => api<Analytics>(`/analytics?from=${from}&to=${to}`, { signal }),
  })

export const useReviews = () =>
  useQuery({
    queryKey: ['reviews'],
    queryFn: async ({ signal }) =>
      (await api<{ reviews: WeeklyReview[] }>('/reviews', { signal })).reviews,
  })

export const useWeekReview = (weekOf: string) =>
  useQuery({
    queryKey: ['reviews', weekOf],
    queryFn: ({ signal }) => api<WeekReview>(`/reviews/${weekOf}`, { signal }),
  })

export const useSaveReview = () =>
  useChange([], ({ weekOf, ...body }: ReviewNotes & { weekOf: string }) =>
    api<{ review: WeeklyReview | null }>(`/reviews/${weekOf}`, { method: 'PUT', body }),
  )

export const useCalendar = (from: string, to: string) =>
  useQuery({
    queryKey: ['calendar', from, to],
    queryFn: ({ signal }) =>
      api<{ entries: CalendarEntry[] }>(`/calendar?from=${from}&to=${to}`, { signal }),
  })

export const useSchedule = (from: string, to: string) =>
  useQuery({
    queryKey: ['schedule', from, to],
    queryFn: async ({ signal }) =>
      (await api<{ blocks: Block[] }>(`/schedule?from=${from}&to=${to}`, { signal })).blocks,
  })

/** The blocks of a day that some screen has loaded already, without asking the API. */
export function useKnownBlocks() {
  const client = useQueryClient()
  return useCallback(
    (date: string) => {
      const loaded = client
        .getQueriesData<Block[]>({ queryKey: ['schedule'] })
        .find(([[, from, to], blocks]) => blocks && date >= String(from) && date <= String(to))
      return loaded?.[1]?.filter((block) => block.date === date) ?? []
    },
    [client],
  )
}

/** Every habit, with its check-ins from one day to another. */
export const useHabits = (from: string, to: string) =>
  useQuery({
    queryKey: ['habits', from, to],
    queryFn: async ({ signal }) =>
      (await api<{ habits: Habit[] }>(`/habits?from=${from}&to=${to}`, { signal })).habits,
  })

export const useSemesters = () =>
  useQuery({
    queryKey: ['semesters'],
    queryFn: async ({ signal }) =>
      (await api<{ semesters: Semester[] }>('/semesters', { signal })).semesters,
  })

/** Every goal, with its milestones, sorted by when its month or semester starts. */
export const useGoals = () =>
  useQuery({
    queryKey: ['goals'],
    queryFn: async ({ signal }) => (await api<{ goals: Goal[] }>('/goals', { signal })).goals,
  })

/** The timer that is running, if one is. */
export const useRunningTimer = () =>
  useQuery({
    queryKey: ['time', 'running'],
    queryFn: async ({ signal }) =>
      (await api<{ entry: TimeEntry | null }>('/time-entries/running', { signal })).entry,
  })

/** Ended time records of a range of days, or of one task, newest first. */
export const useTimeEntries = (scope: { from: string; to: string } | { taskId: string }) => {
  const search = new URLSearchParams(scope).toString()
  return useQuery({
    queryKey: ['time', 'list', search],
    queryFn: ({ signal }) => api<TimeEntries>(`/time-entries?${search}`, { signal }),
  })
}

export const useCategories = () =>
  useQuery({
    queryKey: ['categories'],
    queryFn: async ({ signal }) =>
      (await api<{ categories: Category[] }>('/categories', { signal })).categories,
  })

export const useTasks = (search: URLSearchParams, enabled = true) =>
  useQuery({
    enabled,
    queryKey: ['tasks', 'list', search.toString()],
    queryFn: ({ signal }) => api<TaskPage>(`/tasks?${search.toString()}`, { signal }),
    // Keeps the old list in place while the next page or filter loads.
    placeholderData: keepPreviousData,
  })

/**
 * The tasks of each column of the board. They load as one, because a task that moves is in two
 * columns or none while only half of them are up to date.
 */
export const useTaskColumns = (searches: Record<TaskStatus, URLSearchParams>) =>
  useQuery({
    queryKey: ['tasks', 'board', ...Object.values(searches).map(String)],
    queryFn: async ({ signal }) => {
      const load = (status: TaskStatus) =>
        api<TaskPage>(`/tasks?${searches[status].toString()}`, { signal })
      const [todo, in_progress, completed] = await Promise.all([
        load('todo'),
        load('in_progress'),
        load('completed'),
      ])
      return { todo, in_progress, completed }
    },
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

export const useAcademicItems = (search: URLSearchParams, enabled = true) =>
  useQuery({
    enabled,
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

/** The reminders that still hold, newest first. Asks again every minute while the page is open. */
export const useReminders = () =>
  useQuery({
    queryKey: ['reminders'],
    queryFn: async ({ signal }) =>
      (await api<{ notifications: Reminder[] }>('/notifications', { signal })).notifications,
    refetchInterval: 60_000,
  })

/** Whether there is an assistant, and how many questions are left today. */
export const useAssistantState = () =>
  useQuery({
    queryKey: ['assistant'],
    queryFn: ({ signal }) => api<AssistantState>('/assistant', { signal }),
  })

export function useAskAssistant() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (messages: ChatMessage[]) =>
      api<AssistantAnswer>('/assistant/messages', { method: 'POST', body: { messages } }),
    onSettled: () => client.invalidateQueries({ queryKey: ['assistant'] }),
  })
}

// --- Changing things ---

/**
 * Saves a change, then reloads everything on screen that shows it. A change that worked counts
 * as saved once that has finished, so nothing flashes back to its old state. A failure is
 * reported right away.
 */
function useChange<Input, Output>(
  shownIn: readonly string[],
  mutationFn: (input: Input) => Promise<Output>,
  mutationKey?: readonly string[],
) {
  const client = useQueryClient()
  return useMutation({
    mutationKey,
    mutationFn,
    onSettled: (_output, error) => {
      const reloaded = Promise.all(
        // Analytics and reviews add up everything, so any change can move them. A reminder goes
        // once its work is finished or moved.
        [...shownIn, 'analytics', 'reviews', 'reminders'].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      )
      return error ? undefined : reloaded
    },
  })
}

const useTaskMutation = <Input, Output>(
  save: (input: Input) => Promise<Output>,
  mutationKey?: readonly string[],
) => useChange(['tasks', 'dashboard', 'calendar', 'categories', 'schedule'], save, mutationKey)

export const useCreateTask = () =>
  useTaskMutation((body: Partial<TaskInput> & { title: string; subtasks?: { title: string }[] }) =>
    api<{ task: Task }>('/tasks', { method: 'POST', body }),
  )

export interface TaskChange extends Partial<TaskInput> {
  id: string
  archived?: boolean
}

const UPDATE_TASK = ['update-task'] as const

export const useUpdateTask = () =>
  useTaskMutation(
    ({ id, ...body }: TaskChange) =>
      // `next` is the task that follows, when finishing a repeating one added it.
      api<{ task: Task; next: Task | null }>(`/tasks/${id}`, { method: 'PATCH', body }),
    UPDATE_TASK,
  )

/** The changes to tasks that are being saved right now, oldest first. */
export const useUnsavedTaskChanges = () =>
  useMutationState({
    filters: { mutationKey: UPDATE_TASK, status: 'pending' },
    select: (mutation) => mutation.state.variables as TaskChange,
  })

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

// A category's name and colour show on everything that has it.
const useCategoryMutation = <Input, Output>(save: (input: Input) => Promise<Output>) =>
  useChange(['categories', 'tasks', 'dashboard', 'calendar', 'schedule'], save)

export const useCreateCategory = () =>
  useCategoryMutation((body: Omit<CategoryRef, 'id'>) =>
    api<{ category: Category }>('/categories', { method: 'POST', body }),
  )

export const useUpdateCategory = () =>
  useCategoryMutation(({ id, ...body }: CategoryRef) =>
    api<{ category: Category }>(`/categories/${id}`, { method: 'PATCH', body }),
  )

export const useDeleteCategory = () =>
  useCategoryMutation((id: string) => api(`/categories/${id}`, { method: 'DELETE' }))

/** Puts the categories in a new order, on screen first. */
export function useOrderCategories() {
  const client = useQueryClient()
  const mutationKey = ['order-categories']
  return useMutation({
    mutationKey,
    // One at a time, so quick presses reach the API in the order they were made.
    scope: { id: 'order-categories' },
    mutationFn: (categories: Category[]) =>
      api('/categories/order', { method: 'PUT', body: { ids: categories.map(({ id }) => id) } }),
    onMutate: async (categories) => {
      await client.cancelQueries({ queryKey: ['categories'] })
      client.setQueryData(['categories'], categories)
    },
    onError: (error) =>
      toast.error('The new order wasn’t saved', { description: errorMessage(error) }),
    onSettled: () => {
      // Reloading between two presses would show the older order for a moment.
      if (client.isMutating({ mutationKey }) > 1) return
      return client.invalidateQueries({ queryKey: ['categories'] })
    },
  })
}

export const useCreateBlock = () =>
  useChange(['schedule'], (body: BlockInput) =>
    api<{ block: Block }>('/schedule', { method: 'POST', body }),
  )

/** The day being changed, and whether later days change with it. */
interface BlockDay {
  id: string
  on: string
  scope: BlockScope
}

export const useUpdateBlock = () =>
  useChange(['schedule'], ({ id, ...body }: Partial<BlockInput> & BlockDay) =>
    api<{ block: Block }>(`/schedule/${id}`, { method: 'PATCH', body }),
  )

export const useDeleteBlock = () =>
  useChange(['schedule'], ({ id, on, scope }: BlockDay) =>
    api(`/schedule/${id}?on=${on}&scope=${scope}`, { method: 'DELETE' }),
  )

export const useCompleteBlock = () =>
  useChange(
    ['schedule'],
    ({ id, date, completed }: { id: string; date: string; completed: boolean }) =>
      api(`/schedule/${id}/days/${date}`, { method: 'PUT', body: { completed } }),
  )

export const useCreateHabit = () =>
  useChange(['habits'], (body: HabitInput) =>
    api<{ habit: Habit }>('/habits', { method: 'POST', body }),
  )

export const useUpdateHabit = () =>
  useChange(['habits'], ({ id, ...body }: HabitInput & { id: string }) =>
    api<{ habit: Habit }>(`/habits/${id}`, { method: 'PATCH', body }),
  )

export const useDeleteHabit = () =>
  useChange(['habits'], (id: string) => api(`/habits/${id}`, { method: 'DELETE' }))

/** Marks reminders as read, on screen first. If saving fails, they are simply new again. */
export function useReadReminders() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (ids: string[]) => api('/notifications/read', { method: 'POST', body: { ids } }),
    onMutate: async (ids) => {
      await client.cancelQueries({ queryKey: ['reminders'] })
      client.setQueryData<Reminder[]>(['reminders'], (reminders) =>
        reminders?.map((one) => (ids.includes(one.id) ? { ...one, isRead: true } : one)),
      )
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['reminders'] }),
  })
}

export const useCheckInHabit = () =>
  useChange(
    ['habits'],
    ({ id, date, completed }: { id: string; date: string; completed: boolean }) =>
      api(`/habits/${id}/days/${date}`, { method: 'PUT', body: { completed } }),
  )

// A goal shows its semester, and a semester counts its goals, so both reload together.
const useGoalMutation = <Input, Output>(save: (input: Input) => Promise<Output>) =>
  useChange(['goals', 'semesters'], save)

export const useCreateSemester = () =>
  useGoalMutation((body: SemesterInput) =>
    api<{ semester: Semester }>('/semesters', { method: 'POST', body }),
  )

export const useUpdateSemester = () =>
  useGoalMutation(({ id, ...body }: SemesterInput & { id: string }) =>
    api<{ semester: Semester }>(`/semesters/${id}`, { method: 'PATCH', body }),
  )

export const useDeleteSemester = () =>
  useGoalMutation((id: string) => api(`/semesters/${id}`, { method: 'DELETE' }))

export const useCreateGoal = () =>
  useGoalMutation((body: GoalInput) => api<{ goal: Goal }>('/goals', { method: 'POST', body }))

export const useUpdateGoal = () =>
  useGoalMutation(({ id, ...body }: Partial<Omit<GoalInput, 'milestones'>> & { id: string }) =>
    api<{ goal: Goal }>(`/goals/${id}`, { method: 'PATCH', body }),
  )

export const useDeleteGoal = () =>
  useGoalMutation((id: string) => api(`/goals/${id}`, { method: 'DELETE' }))

export const useAddMilestone = (goalId: string) =>
  useGoalMutation((title: string) =>
    api<{ milestone: Milestone }>(`/goals/${goalId}/milestones`, {
      method: 'POST',
      body: { title },
    }),
  )

export const useUpdateMilestone = (goalId: string) =>
  useGoalMutation(({ id, isCompleted }: Pick<Milestone, 'id' | 'isCompleted'>) =>
    api(`/goals/${goalId}/milestones/${id}`, { method: 'PATCH', body: { isCompleted } }),
  )

export const useDeleteMilestone = (goalId: string) =>
  useGoalMutation((id: string) => api(`/goals/${goalId}/milestones/${id}`, { method: 'DELETE' }))

// Tracked time shows up beside tasks and in the planner, so they reload with it.
const useTimeMutation = <Input, Output>(save: (input: Input) => Promise<Output>) =>
  useChange(['time'], save)

export const useStartTimer = () =>
  useTimeMutation((body: { taskId?: string | null; label?: string | null }) =>
    api<{ entry: TimeEntry; stopped: TimeEntry | null }>('/time-entries/timer/start', {
      method: 'POST',
      body,
    }),
  )

export const useStopTimer = () =>
  useTimeMutation(() =>
    api<{ entry: TimeEntry }>('/time-entries/timer/stop', { method: 'POST', body: {} }),
  )

export const useAddTime = () =>
  useTimeMutation((body: TimeEntryInput) =>
    api<{ entry: TimeEntry }>('/time-entries', { method: 'POST', body }),
  )

export const useUpdateTime = () =>
  useTimeMutation(({ id, ...body }: Partial<TimeEntryInput> & { id: string }) =>
    api<{ entry: TimeEntry }>(`/time-entries/${id}`, { method: 'PATCH', body }),
  )

export const useDeleteTime = () =>
  useTimeMutation((id: string) => api(`/time-entries/${id}`, { method: 'DELETE' }))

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
