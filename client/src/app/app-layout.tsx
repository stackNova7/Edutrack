import {
  CalendarBlankIcon,
  CheckSquareOffsetIcon,
  GearSixIcon,
  GraduationCapIcon,
  type Icon,
  PlusIcon,
  SquaresFourIcon,
} from '@phosphor-icons/react'
import { cn } from 'cn'
import { type ReactNode, useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Wordmark } from '@/components/wordmark'
import { ItemSheetProvider } from '@/features/academics/item-sheet'
import { useItemSheet } from '@/features/academics/item-sheet-context'
import { readCalendar } from '@/features/calendar/calendar-view'
import { CategoryDot } from '@/features/tasks/task-row'
import { TaskSheetProvider } from '@/features/tasks/task-sheet'
import { useTaskSheet } from '@/features/tasks/task-sheet-context'
import { useTasksAddress } from '@/features/tasks/use-tasks-address'
import { todayIn } from '@/lib/dates'
import { useShortcutSetting } from '@/lib/device-settings'
import { onlyChoice } from '@/lib/list-filters'
import { useCategories, useSubjects, useUser } from '@/lib/queries'
import { useRoomyGrid } from '@/lib/use-media'
import { AccountMenu } from './account-menu'
import { useShortcut } from './use-shortcuts'

// Phones show the first four in the bottom bar, and keep Settings in the account menu.
const PAGES: { to: string; label: string; icon: Icon }[] = [
  { to: '/', label: 'Dashboard', icon: SquaresFourIcon },
  { to: '/tasks', label: 'My Tasks', icon: CheckSquareOffsetIcon },
  { to: '/calendar', label: 'Calendar', icon: CalendarBlankIcon },
  { to: '/academics', label: 'Academics', icon: GraduationCapIcon },
  { to: '/settings', label: 'Settings', icon: GearSixIcon },
]

const isAcademic = (pathname: string) => pathname.startsWith('/academics')

/** The day the calendar has open, if it shows one: new tasks start on it. */
function useOpenDay() {
  const { timeZone } = useUser()
  const { pathname } = useLocation()
  const [search] = useSearchParams()
  const isRoomy = useRoomyGrid()
  if (pathname !== '/calendar') return undefined
  const { view, date } = readCalendar(search, todayIn(timeZone))
  return view === 'day' || (view === 'month' && !isRoomy) ? date : undefined
}

/**
 * What the orange button and the N key add: coursework on the Academics pages, a task everywhere
 * else. It starts in the subject, category or day on screen, when there is only one.
 */
function useNewButton() {
  const { addTask } = useTaskSheet()
  const { addItem } = useItemSheet()
  const { pathname } = useLocation()
  const [search] = useSearchParams()
  const date = useOpenDay()

  return isAcademic(pathname)
    ? {
        label: 'New coursework',
        shortLabel: 'New work',
        add: () => addItem({ subjectId: onlyChoice(search, 'subject') }),
      }
    : {
        label: 'New task',
        shortLabel: 'New task',
        add: () => addTask({ categoryId: onlyChoice(search, 'category'), date }),
      }
}

/**
 * The frame around every signed-in page. Phones get a top bar and bottom navigation, tablets
 * a narrow rail, and wider screens the full sidebar with the person's categories or subjects.
 */
export function AppLayout() {
  return (
    <Sheets>
      <a
        href="#main"
        className="fixed top-2 left-2 z-50 -translate-y-20 rounded-md bg-foreground px-4 py-3 font-semibold text-background focus:translate-y-0"
      >
        Skip to content
      </a>
      <div className="md:flex">
        <MobileHeader />
        <Sidebar />
        <PageArea />
        <BottomBar />
      </div>
    </Sheets>
  )
}

const Sheets = ({ children }: { children: ReactNode }) => (
  <TaskSheetProvider>
    <ItemSheetProvider>{children}</ItemSheetProvider>
  </TaskSheetProvider>
)

function PageArea() {
  const main = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  // Moving to another page starts at its top, for the eyes and for screen readers.
  const lastPath = useRef(pathname)
  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <main
      ref={main}
      id="main"
      tabIndex={-1}
      className="min-w-0 flex-1 px-4 pt-5 pb-28 focus-visible:outline-none sm:px-6 md:px-8 md:pt-9 md:pb-12 lg:px-12"
    >
      <div className="mx-auto max-w-5xl">
        <Outlet />
      </div>
    </main>
  )
}

function Sidebar() {
  const { label, shortLabel, add } = useNewButton()
  const { pathname } = useLocation()
  const [shortcuts] = useShortcutSetting()
  const tasksAddress = useTasksAddress()
  useShortcut('n', add)

  return (
    <header className="sticky top-0 hidden h-dvh w-22 shrink-0 flex-col border-r px-2 pt-4 pb-3 md:flex lg:w-64 lg:px-4">
      <Link
        to="/"
        className="flex min-h-11 shrink-0 items-center justify-center rounded-sm lg:justify-start lg:px-3"
      >
        <Wordmark className="hidden lg:inline" />
        <span aria-hidden className="text-2xl font-semibold lg:hidden">
          E
        </span>
        <span className="sr-only lg:hidden">EduTrack</span>
      </Link>
      <Button
        className="mt-4 w-full max-lg:h-14 max-lg:flex-col max-lg:gap-0.5 max-lg:px-0 max-lg:text-xs"
        onClick={add}
        aria-keyshortcuts={shortcuts === 'on' ? 'n' : undefined}
      >
        <PlusIcon aria-hidden weight="bold" />
        <span className="lg:hidden">{shortLabel}</span>
        <span className="max-lg:hidden">{label}</span>
        {shortcuts === 'on' && (
          <kbd aria-hidden className="ml-auto font-sans text-sm font-medium max-lg:hidden">
            N
          </kbd>
        )}
      </Button>
      <nav aria-label="Main" className="mt-4 flex min-h-0 flex-1 flex-col">
        <ul className="grid gap-1">
          {PAGES.map(({ to, label, icon: PageIcon }) => (
            <li key={to}>
              <NavLink
                to={to === '/tasks' ? tasksAddress() : to}
                end={to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-11 items-center gap-3 rounded-md px-3 transition-colors duration-150 hover:bg-foreground/7 active:bg-foreground/12 max-lg:h-14 max-lg:flex-col max-lg:justify-center max-lg:gap-0.5 max-lg:px-0 max-lg:text-xs [&_svg]:size-6 [&_svg]:shrink-0',
                    isActive ? 'bg-card font-semibold ring-1 ring-border' : 'text-muted-foreground',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <PageIcon aria-hidden weight={isActive ? 'fill' : 'regular'} />
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
        {isAcademic(pathname) ? <SubjectLinks /> : <CategoryLinks />}
      </nav>
      <AccountMenu />
    </header>
  )
}

function CategoryLinks() {
  const categories = useCategories()
  const tasksAddress = useTasksAddress()
  return (
    <FilterLinks
      title="Categories"
      page="/tasks"
      filter="category"
      addressOf={(id) => tasksAddress({ category: id })}
      links={categories.data?.map(({ id, name, color, openTaskCount }) => ({
        id,
        name,
        open: openTaskCount,
        mark: <CategoryDot color={color} />,
      }))}
    />
  )
}

function SubjectLinks() {
  const subjects = useSubjects()
  return (
    <FilterLinks
      title="Subjects"
      page="/academics"
      filter="subject"
      addressOf={(id) => `/academics?subject=${id}`}
      links={subjects.data?.map(({ id, name, openItemCount }) => ({
        id,
        name,
        open: openItemCount,
      }))}
    />
  )
}

interface FilterLinksProps {
  title: string
  page: string
  /** The filter's name in the page address. */
  filter: string
  addressOf: (id: string) => string
  links: { id: string; name: string; open: number; mark?: ReactNode }[] | undefined
}

/** One-click filters with how much is open in each. Wide screens only; the pages have a menu. */
function FilterLinks({ title, page, filter, addressOf, links }: FilterLinksProps) {
  const { pathname } = useLocation()
  const [search] = useSearchParams()
  const shown = pathname === page ? search.get(filter) : null

  if (!links?.length) return null
  return (
    <div className="mt-6 flex min-h-0 flex-1 flex-col max-lg:hidden">
      <p id="sidebar-filters" className="px-3 pb-1 text-sm font-medium text-muted-foreground">
        {title}
      </p>
      <ul aria-labelledby="sidebar-filters" className="-mx-1 min-h-0 overflow-y-auto px-1 pb-2">
        {links.map(({ id, name, open, mark }) => (
          <li key={id}>
            <Link
              to={addressOf(id)}
              aria-current={shown === id ? 'true' : undefined}
              className={cn(
                'flex min-h-11 items-center gap-3 rounded-md px-3 transition-colors duration-150 hover:bg-foreground/7 active:bg-foreground/12',
                shown === id ? 'font-semibold' : 'text-muted-foreground',
              )}
            >
              {mark && <span className="grid w-6 place-items-center">{mark}</span>}
              <span className="min-w-0 flex-1 truncate">{name}</span>
              {open > 0 && (
                <span className="text-sm tabular-nums">
                  {open}
                  <span className="sr-only"> open</span>
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function MobileHeader() {
  return (
    <header className="flex items-center justify-between px-4 pt-2 sm:px-6 md:hidden">
      <Link to="/" className="flex min-h-11 items-center">
        <Wordmark />
      </Link>
      <AccountMenu compact />
    </header>
  )
}

const bottomItem =
  'grid min-h-14 content-center justify-items-center gap-0.5 rounded-md text-xs tracking-tight [&_svg]:size-6'

function BottomBar() {
  const { shortLabel, add } = useNewButton()
  const tasksAddress = useTasksAddress()
  const [dashboard, tasks, calendar, academics] = PAGES.map(({ to, label, icon: PageIcon }) => (
    <NavLink
      key={to}
      to={to === '/tasks' ? tasksAddress() : to}
      end={to === '/'}
      className={({ isActive }) =>
        cn(bottomItem, isActive ? 'font-semibold' : 'text-muted-foreground')
      }
    >
      {({ isActive }) => (
        <>
          <PageIcon aria-hidden weight={isActive ? 'fill' : 'regular'} />
          {label}
        </>
      )}
    </NavLink>
  ))

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card px-1.5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 gap-0.5">
        {dashboard}
        {tasks}
        <button
          type="button"
          onClick={add}
          className={cn(
            bottomItem,
            'bg-primary font-semibold text-primary-foreground active:bg-primary-hover',
          )}
        >
          <PlusIcon aria-hidden weight="bold" />
          {shortLabel}
        </button>
        {calendar}
        {academics}
      </div>
    </nav>
  )
}
