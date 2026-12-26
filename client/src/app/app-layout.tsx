import { ChatTextIcon, DotsThreeIcon, MagnifyingGlassIcon, PlusIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { IconButton, Tooltips } from '@/components/ui/icon-button'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu'
import { SkipLink } from '@/components/skip-link'
import { Wordmark } from '@/components/wordmark'
import { ItemSheetProvider } from '@/features/academics/item-sheet'
import { useAssistant } from '@/features/assistant/assistant-context'
import { AssistantProvider } from '@/features/assistant/assistant-provider'
import { GoalSheetProvider } from '@/features/goals/goal-sheet'
import { HabitSheetProvider } from '@/features/habits/habit-sheet'
import { ReminderBell } from '@/features/reminders/reminder-bell'
import { RemindersPanel } from '@/features/reminders/reminders-panel'
import { FocusTimer } from '@/features/time/focus-timer'
import { TimeSheetProvider } from '@/features/time/time-sheet'
import { BlockSheetProvider } from '@/features/planner/block-sheet'
import { CategoryDot } from '@/features/tasks/task-details'
import { TaskSheetProvider } from '@/features/tasks/task-sheet'
import { useTasksAddress } from '@/features/tasks/use-tasks-address'
import { useShortcutSetting } from '@/lib/device-settings'
import { useCategories, useSubjects } from '@/lib/queries'
import { AccountMenu } from './account-menu'
import { type AppPage, PAGES } from './pages'
import { Palette } from './palette'
import { useAddNew } from './use-add-new'
import { PALETTE_KEYS, usePaletteShortcut, useShortcut } from './use-shortcuts'

const isAcademic = (pathname: string) => pathname.startsWith('/academics')

/**
 * What the orange button and the N key add: coursework on the Academics pages, a time block in the
 * planner, a habit on the Habits page, a goal on the Goals page, a task everywhere else.
 */
function useNewButton() {
  const { newTask, newCoursework, newBlock, newHabit, newGoal } = useAddNew()
  const { pathname } = useLocation()
  if (isAcademic(pathname)) {
    return { label: 'New coursework', shortLabel: 'New work', add: () => newCoursework() }
  }
  if (pathname === '/planner') {
    return { label: 'New time block', shortLabel: 'New block', add: () => newBlock() }
  }
  if (pathname === '/habits') {
    return { label: 'New habit', shortLabel: 'New habit', add: () => newHabit() }
  }
  if (pathname === '/goals') {
    return { label: 'New goal', shortLabel: 'New goal', add: () => newGoal() }
  }
  return { label: 'New task', shortLabel: 'New task', add: () => newTask() }
}

/**
 * The frame around every signed-in page. Phones get a top bar and bottom navigation, tablets
 * a narrow rail, and wider screens the full sidebar with the person's categories or subjects.
 */
export function AppLayout() {
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [areRemindersOpen, setAreRemindersOpen] = useState(false)
  const openSearch = () => setIsSearchOpen(true)
  const openReminders = () => setAreRemindersOpen(true)
  usePaletteShortcut(isSearchOpen, () => setIsSearchOpen(!isSearchOpen))

  return (
    <Sheets>
      <SkipLink />
      <div className="md:flex">
        <MobileHeader onSearch={openSearch} onReminders={openReminders} />
        <Sidebar onSearch={openSearch} onReminders={openReminders} />
        <PageArea />
        <BottomBar />
      </div>
      <Palette open={isSearchOpen} onOpenChange={setIsSearchOpen} />
      <RemindersPanel open={areRemindersOpen} onOpenChange={setAreRemindersOpen} />
    </Sheets>
  )
}

const Sheets = ({ children }: { children: ReactNode }) => (
  <Tooltips>
    {/* Outermost, so the task sheet can open it on top of itself. */}
    <TimeSheetProvider>
      <TaskSheetProvider>
        <ItemSheetProvider>
          <BlockSheetProvider>
            <HabitSheetProvider>
              <GoalSheetProvider>
                <AssistantProvider>{children}</AssistantProvider>
              </GoalSheetProvider>
            </HabitSheetProvider>
          </BlockSheetProvider>
        </ItemSheetProvider>
      </TaskSheetProvider>
    </TimeSheetProvider>
  </Tooltips>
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

// The two buttons at the top of the sidebar: icon above the word on tablets, beside it on wider
// screens.
const sidebarButton = 'w-full max-lg:h-14 max-lg:flex-col max-lg:gap-0.5 max-lg:px-0 max-lg:text-xs'
const sidebarKey = 'ml-auto font-sans text-sm font-medium max-lg:hidden'

interface ShellProps {
  onSearch: () => void
  onReminders: () => void
}

function Sidebar({ onSearch, onReminders }: ShellProps) {
  const { label, shortLabel, add } = useNewButton()
  const { pathname } = useLocation()
  const [shortcuts] = useShortcutSetting()
  const tasksAddress = useTasksAddress()
  const assistant = useAssistant()
  useShortcut('n', add)

  return (
    <header className="sticky top-0 hidden h-dvh w-22 shrink-0 flex-col border-r px-2 pt-4 pb-3 md:flex lg:w-64 lg:px-4">
      <div className="flex shrink-0 items-center justify-between max-lg:flex-col">
        <Link
          to="/"
          className="flex min-h-11 items-center justify-center rounded-sm max-lg:w-full lg:px-3"
        >
          <Wordmark className="hidden lg:inline" />
          <span aria-hidden className="text-2xl font-semibold lg:hidden">
            E
          </span>
          <span className="sr-only lg:hidden">EduTrack</span>
        </Link>
        <div className="flex max-lg:flex-col">
          {assistant.isAvailable && (
            <IconButton label="Ask the assistant" onClick={assistant.open} aria-haspopup="dialog">
              <ChatTextIcon aria-hidden weight="bold" />
            </IconButton>
          )}
          <ReminderBell onClick={onReminders} />
        </div>
      </div>
      <Button
        className={cn('mt-4', sidebarButton)}
        onClick={add}
        aria-keyshortcuts={shortcuts === 'on' ? 'n' : undefined}
      >
        <PlusIcon aria-hidden weight="bold" />
        <span className="lg:hidden">{shortLabel}</span>
        <span className="max-lg:hidden">{label}</span>
        {shortcuts === 'on' && (
          <kbd aria-hidden className={sidebarKey}>
            N
          </kbd>
        )}
      </Button>
      <Button
        variant="outline"
        className={cn('mt-2', sidebarButton)}
        onClick={onSearch}
        aria-keyshortcuts={PALETTE_KEYS.name}
        aria-haspopup="dialog"
      >
        <MagnifyingGlassIcon aria-hidden />
        Search
        <kbd aria-hidden className={cn('text-muted-foreground', sidebarKey)}>
          {PALETTE_KEYS.label}
        </kbd>
      </Button>
      <FocusTimer place="sidebar" className="mt-2" />
      <nav
        aria-label="Main"
        className="-mx-1 mt-3 mb-2 min-h-0 flex-1 [scrollbar-width:thin] overflow-y-auto px-1 pt-1"
      >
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
    <div className="mt-6 max-lg:hidden">
      <p id="sidebar-filters" className="px-3 pb-1 text-sm font-medium text-muted-foreground">
        {title}
      </p>
      <ul aria-labelledby="sidebar-filters" className="pb-2">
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

function MobileHeader({ onSearch, onReminders }: ShellProps) {
  return (
    <header className="group flex items-center justify-between px-4 pt-2 sm:px-6 md:hidden">
      <Link to="/" className="flex min-h-11 min-w-8 items-center">
        {/* A running timer needs the room on a narrow phone. */}
        <Wordmark className="max-[26rem]:group-has-[[role=group]]:sr-only" />
        <span
          aria-hidden
          className="hidden text-2xl font-semibold max-[26rem]:group-has-[[role=group]]:inline"
        >
          E
        </span>
      </Link>
      <div className="flex items-center gap-1 max-[22rem]:gap-0">
        <FocusTimer place="header" />
        <IconButton label="Search" onClick={onSearch} aria-haspopup="dialog">
          <MagnifyingGlassIcon aria-hidden weight="bold" />
        </IconButton>
        <ReminderBell onClick={onReminders} />
        <AccountMenu compact />
      </div>
    </header>
  )
}

const bottomItem =
  'grid min-h-14 content-center justify-items-center gap-0.5 rounded-md text-xs tracking-tight [&_svg]:size-6'

const IN_BOTTOM_BAR = PAGES.slice(0, 3)
const UNDER_MORE = PAGES.slice(3)

function BottomBar() {
  const { shortLabel, add } = useNewButton()
  const tasksAddress = useTasksAddress()
  const [dashboard, tasks, calendar] = IN_BOTTOM_BAR.map(({ to, label, icon: PageIcon }) => (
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
        <MorePages pages={UNDER_MORE} />
      </div>
    </nav>
  )
}

/** The pages that don't fit in the bottom bar. On one of them, the button carries its name. */
function MorePages({ pages }: { pages: AppPage[] }) {
  const { pathname } = useLocation()
  const assistant = useAssistant()
  const open = pages.find(({ to }) => pathname.startsWith(to))
  const OpenIcon = open?.icon
  return (
    <Menu>
      <MenuTrigger
        className={cn(
          bottomItem,
          'data-[state=open]:bg-foreground/7',
          open ? 'font-semibold' : 'text-muted-foreground',
        )}
      >
        {OpenIcon ? (
          <OpenIcon aria-hidden weight="fill" />
        ) : (
          <DotsThreeIcon aria-hidden weight="bold" />
        )}
        <span>
          {open && <span className="sr-only">{open.label}, </span>}
          More
        </span>
      </MenuTrigger>
      <MenuContent side="top" align="end" sideOffset={12}>
        {pages.map(({ to, label, icon: PageIcon }) => (
          <MenuItem key={to} asChild>
            <Link
              to={to}
              aria-current={open?.to === to ? 'page' : undefined}
              className={cn(open?.to === to && 'font-semibold')}
            >
              <PageIcon aria-hidden weight={open?.to === to ? 'fill' : 'regular'} />
              {label}
            </Link>
          </MenuItem>
        ))}
        {assistant.isAvailable && (
          <MenuItem onSelect={assistant.open}>
            <ChatTextIcon aria-hidden />
            Ask the assistant
          </MenuItem>
        )}
      </MenuContent>
    </Menu>
  )
}
