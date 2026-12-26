import {
  BookOpenIcon,
  ChatTextIcon,
  CheckSquareOffsetIcon,
  GraduationCapIcon,
  type Icon,
  MagnifyingGlassIcon,
  MonitorIcon,
  MoonIcon,
  PlusIcon,
  SignOutIcon,
  StopIcon,
  SunIcon,
  TimerIcon,
} from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useItemSheet } from '@/features/academics/item-sheet-context'
import { isFinished, TYPE_LABELS } from '@/features/academics/labels'
import { useAssistant } from '@/features/assistant/assistant-context'
import { STATUS_LABELS } from '@/features/tasks/labels'
import { CategoryDot } from '@/features/tasks/task-details'
import { useTaskSheet } from '@/features/tasks/task-sheet-context'
import { useTasksAddress } from '@/features/tasks/use-tasks-address'
import { entryTitle } from '@/features/time/time-labels'
import { useFocusTimer } from '@/features/time/use-focus-timer'
import { dueLabel, todayIn } from '@/lib/dates'
import { type Theme, THEME_LABELS, useTheme } from '@/lib/device-settings'
import {
  useAcademicItems,
  useCategories,
  useSignOut,
  useSubjects,
  useTasks,
  useUser,
} from '@/lib/queries'
import type { AcademicItem, Task } from '@/lib/types'
import { useSettled } from '@/lib/use-settled'
import { type AppPage, INNER_PAGES, PAGES } from './pages'
import {
  bestFirst,
  foundIn,
  matches,
  searchQuery,
  sharedView,
  stillFitting,
} from './palette-search'
import { useAddNew } from './use-add-new'

export interface PaletteRow {
  id: string
  icon: ReactNode
  title: string
  /** When it was due, for something late. */
  late?: string | undefined
  details?: string[]
  isDone?: boolean
  /** Not a result itself: it adds something with the typed text, or shows more results. */
  isExtra?: boolean
  run: () => void
}

export interface PaletteGroup {
  title: string
  rows: PaletteRow[]
}

const themeIcons: Record<Theme, Icon> = { system: MonitorIcon, light: SunIcon, dark: MoonIcon }

const known = (details: (string | false | null | undefined)[]) =>
  details.filter((detail) => typeof detail === 'string')

/** What the palette offers for the typed text. */
export function usePaletteRows(typed: string) {
  const text = typed.trim()
  const commands = useCommands(text)
  const { tasks, coursework, ...search } = useFound(text)
  const { newTask, newCoursework, newBlock, newHabit, newGoal } = useAddNew()
  const timer = useFocusTimer()

  const adding: PaletteRow[] = [
    { id: 'new-task', icon: <PlusIcon />, title: 'New task', run: () => newTask() },
    {
      id: 'new-coursework',
      icon: <PlusIcon />,
      title: 'New coursework',
      run: () => newCoursework(),
    },
    { id: 'new-block', icon: <PlusIcon />, title: 'New time block', run: () => newBlock() },
    { id: 'new-habit', icon: <PlusIcon />, title: 'New habit', run: () => newHabit() },
    { id: 'new-goal', icon: <PlusIcon />, title: 'New goal', run: () => newGoal() },
    timer.entry
      ? {
          id: 'timer',
          icon: <StopIcon />,
          title: `Stop the focus timer for ${entryTitle(timer.entry)}`,
          run: timer.stop,
        }
      : {
          id: 'timer',
          icon: <TimerIcon />,
          title: 'Start the focus timer',
          run: () => timer.start(),
        },
  ]
  const wantsNew = adding.filter(({ title }) => matches(text, `${title} add create`))
  const withTitle: PaletteRow[] = [
    {
      id: 'new-task',
      icon: <PlusIcon />,
      title: `New task “${text}”`,
      isExtra: true,
      run: () => newTask(text),
    },
    {
      id: 'new-coursework',
      icon: <PlusIcon />,
      title: `New coursework “${text}”`,
      isExtra: true,
      run: () => newCoursework(text),
    },
    {
      id: 'new-block',
      icon: <PlusIcon />,
      title: `New time block “${text}”`,
      isExtra: true,
      run: () => newBlock(text),
    },
    {
      id: 'new-habit',
      icon: <PlusIcon />,
      title: `New habit “${text}”`,
      isExtra: true,
      run: () => newHabit(text),
    },
    {
      id: 'new-goal',
      icon: <PlusIcon />,
      title: `New goal “${text}”`,
      isExtra: true,
      run: () => newGoal(text),
    },
  ]

  const groups: PaletteGroup[] = [
    { title: 'Add', rows: text ? wantsNew : adding },
    ...commands,
    { title: 'Tasks', rows: tasks },
    { title: 'Coursework', rows: coursework },
    // These wait for the search: a quick Enter or tap would add what may well be there already.
    { title: 'Add', rows: text && wantsNew.length === 0 && !search.isSearching ? withTitle : [] },
  ]
  return { groups: groups.filter(({ rows }) => rows.length > 0), ...search }
}

/** Goes to an address, starting at the top of the page even when only its filters change. */
function useGo() {
  const navigate = useNavigate()
  return (to: string) => () => {
    void navigate(to)
    window.scrollTo(0, 0)
    document.getElementById('main')?.focus({ preventScroll: true })
  }
}

/** Places to go and things to do, matched by their name. */
function useCommands(text: string): PaletteGroup[] {
  const go = useGo()
  const categories = useCategories()
  const subjects = useSubjects()
  const tasksAddress = useTasksAddress()
  const [theme, setTheme] = useTheme()
  const signOut = useSignOut()
  const assistant = useAssistant()

  const pageRow = ({ to, label, icon: PageIcon }: AppPage): PaletteRow => ({
    id: to,
    icon: <PageIcon />,
    title: label,
    run: go(to === '/tasks' ? tasksAddress() : to),
  })

  const pages = [...PAGES, ...INNER_PAGES]
  const askRow: PaletteRow = {
    id: 'assistant',
    icon: <ChatTextIcon />,
    title: 'Ask the assistant',
    run: assistant.open,
  }
  if (!text) {
    return [
      {
        title: 'Go to',
        rows: [...pages.map(pageRow), ...(assistant.isAvailable ? [askRow] : [])],
      },
    ]
  }

  const themes = (Object.keys(THEME_LABELS) as Theme[]).filter((value) => value !== theme)
  const account: (PaletteRow & { alsoKnownAs: string })[] = [
    ...themes.map((value) => {
      const ThemeIcon = themeIcons[value]
      return {
        id: `theme-${value}`,
        icon: <ThemeIcon />,
        title: `Colours: ${THEME_LABELS[value]}`,
        alsoKnownAs: 'theme mode colors appearance',
        run: () => setTheme(value),
      }
    }),
    {
      id: 'sign-out',
      icon: <SignOutIcon />,
      title: 'Sign out',
      alsoKnownAs: 'log logout',
      run: () => signOut.mutate(),
    },
  ]

  return [
    {
      title: 'Go to',
      rows: [
        ...pages
          .filter(({ label, alsoKnownAs }) => matches(text, `${label} ${alsoKnownAs}`))
          .map(pageRow),
        ...(assistant.isAvailable && matches(text, `${askRow.title} ai chat bot help question`)
          ? [askRow]
          : []),
        ...(categories.data ?? [])
          .filter(({ name }) => matches(text, name))
          .map(({ id, name, color }) => ({
            id,
            icon: <CategoryDot color={color} />,
            title: name,
            details: ['Category'],
            run: go(tasksAddress({ category: id })),
          })),
        ...(subjects.data ?? [])
          .filter(({ name }) => matches(text, name))
          .map(({ id, name }) => ({
            id,
            icon: <BookOpenIcon />,
            title: name,
            details: ['Subject'],
            run: go(`/academics?subject=${id}`),
          })),
      ],
    },
    {
      title: 'Account and display',
      rows: account.filter((row) => matches(text, `${row.title} ${row.alsoKnownAs}`)),
    },
  ]
}

/** The person's own tasks and coursework with the text in them. */
function useFound(text: string) {
  const { timeZone } = useUser()
  const today = todayIn(timeZone)
  const go = useGo()
  const tasksAddress = useTasksAddress()
  const { editTask } = useTaskSheet()
  const { editItem } = useItemSheet()

  const sent = useSettled(text)
  const tasks = useTasks(searchQuery(sent), sent !== '')
  const items = useAcademicItems(searchQuery(sent), sent !== '')
  const queries = [tasks, items]
  const failed = queries.filter((query) => query.isError)
  const isSearching =
    text !== '' &&
    (sent !== text || queries.some((query) => query.isLoading || query.isPlaceholderData))

  const pick = <T extends { title: string }>(found: T[] = [], isDone: (thing: T) => boolean) => {
    if (!text) return []
    return bestFirst(isSearching ? stillFitting(found, text) : found, text, isDone)
  }
  const taskRows = pick(tasks.data?.tasks, isTaskDone).map((task): PaletteRow => ({
    id: task.id,
    icon: <CheckSquareOffsetIcon />,
    title: task.title,
    ...taskDetails(task, today, text),
    run: () => editTask(task),
  }))
  const itemRows = pick(items.data?.items, isItemDone).map((item): PaletteRow => ({
    id: item.id,
    icon: <GraduationCapIcon />,
    title: item.title,
    ...itemDetails(item, today, text),
    run: () => editItem(item),
  }))

  /** The pages can show every result, with filters. */
  const restOn = (page: string, address: string): PaletteRow => ({
    id: `search-${page}`,
    icon: <MagnifyingGlassIcon />,
    title: `Search ${page} for “${text}”`,
    isExtra: true,
    run: go(address),
  })
  if (!isSearching && tasks.data && tasks.data.total > taskRows.length && text) {
    const search = { q: text, ...sharedView(tasks.data.tasks) }
    taskRows.push(restOn('My Tasks', tasksAddress(search)))
  }
  if (!isSearching && items.data && items.data.total > itemRows.length && text) {
    const search = new URLSearchParams({ q: text, ...sharedView(items.data.items) })
    itemRows.push(restOn('Academics', `/academics?${search.toString()}`))
  }

  return {
    tasks: taskRows,
    coursework: itemRows,
    isSearching,
    failure: text !== '' &&
      failed.length > 0 && {
        title:
          failed.length === 2
            ? 'Your tasks and coursework weren’t searched'
            : tasks.isError
              ? 'Your tasks weren’t searched'
              : 'Your coursework wasn’t searched',
        error: failed[0]?.error,
        retry: () => {
          for (const query of failed) void query.refetch()
        },
      },
  }
}

const isTaskDone = (task: Task) => task.status === 'completed'
const isItemDone = (item: AcademicItem) => isFinished(item.status)

type RowDetails = Pick<PaletteRow, 'late' | 'details' | 'isDone'>

function taskDetails(task: Task, today: string, text: string): RowDetails {
  const isDone = isTaskDone(task)
  const due = task.due && dueLabel(task.due, today)
  const isLate = task.isOverdue && !isDone
  return {
    isDone,
    late: isLate && due ? due : undefined,
    details: known([
      !isLate && !isDone && due,
      task.status !== 'todo' && STATUS_LABELS[task.status],
      task.category?.name,
      foundIn(task, text),
    ]),
  }
}

function itemDetails(item: AcademicItem, today: string, text: string): RowDetails {
  const isDone = isItemDone(item)
  const due = item.due && dueLabel(item.due, today)
  const isLate = item.isOverdue && !isDone
  return {
    isDone,
    late: isLate && due ? due : undefined,
    details: known([
      !isLate && !isDone && due,
      item.status === 'submitted' && 'Handed in',
      item.status === 'completed' && 'Completed',
      TYPE_LABELS[item.type],
      item.subject?.name,
      foundIn(item, text),
    ]),
  }
}
