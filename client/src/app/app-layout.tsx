import { CheckSquareOffsetIcon, type Icon, PlusIcon, SquaresFourIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Wordmark } from '@/components/wordmark'
import { CategoryDot } from '@/features/tasks/task-row'
import { TaskSheetProvider } from '@/features/tasks/task-sheet'
import { useTaskSheet } from '@/features/tasks/task-sheet-context'
import { useShortcutSetting } from '@/lib/device-settings'
import { useCategories } from '@/lib/queries'
import { AccountMenu } from './account-menu'
import { useShortcut } from './use-shortcuts'

// Only pages that exist. Academics, Calendar and Settings join as they are built.
const PAGES: { to: string; label: string; icon: Icon }[] = [
  { to: '/', label: 'Dashboard', icon: SquaresFourIcon },
  { to: '/tasks', label: 'My Tasks', icon: CheckSquareOffsetIcon },
]

/**
 * The frame around every signed-in page. Phones get a top bar and bottom navigation, tablets
 * a narrow rail, and wider screens the full sidebar with the person's categories.
 */
export function AppLayout() {
  return (
    <TaskSheetProvider>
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
    </TaskSheetProvider>
  )
}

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
  const { addTask } = useTaskSheet()
  const [shortcuts] = useShortcutSetting()
  useShortcut('n', () => addTask())

  return (
    <header className="sticky top-0 hidden h-dvh w-22 shrink-0 flex-col border-r px-2 pt-6 pb-3 md:flex lg:w-64 lg:px-4">
      <Link to="/" className="rounded-sm text-center lg:px-3 lg:text-left">
        <Wordmark className="hidden lg:inline" />
        <span aria-hidden className="text-2xl font-semibold lg:hidden">
          E
        </span>
        <span className="sr-only lg:hidden">EduTrack</span>
      </Link>
      <Button
        className="mt-6 w-full max-lg:h-14 max-lg:flex-col max-lg:gap-0.5 max-lg:px-0 max-lg:text-xs"
        onClick={() => addTask()}
        aria-keyshortcuts={shortcuts === 'on' ? 'n' : undefined}
      >
        <PlusIcon aria-hidden weight="bold" />
        New task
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
                to={to}
                end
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
        <CategoryLinks />
      </nav>
      <AccountMenu />
    </header>
  )
}

/** Each category with how many open tasks it has. Wide screens only; the list has a filter too. */
function CategoryLinks() {
  const categories = useCategories()
  const { pathname } = useLocation()
  const [search] = useSearchParams()
  const shown = pathname === '/tasks' ? search.get('category') : null

  if (!categories.data?.length) return null
  return (
    <div className="mt-6 flex min-h-0 flex-1 flex-col max-lg:hidden">
      <p id="sidebar-categories" className="px-3 pb-1 text-sm font-medium text-muted-foreground">
        Categories
      </p>
      <ul aria-labelledby="sidebar-categories" className="-mx-1 min-h-0 overflow-y-auto px-1 pb-2">
        {categories.data.map((category) => (
          <li key={category.id}>
            <Link
              to={`/tasks?category=${category.id}`}
              aria-current={shown === category.id ? 'true' : undefined}
              className={cn(
                'flex min-h-11 items-center gap-3 rounded-md px-3 transition-colors duration-150 hover:bg-foreground/7 active:bg-foreground/12',
                shown === category.id ? 'font-semibold' : 'text-muted-foreground',
              )}
            >
              <span className="grid w-6 place-items-center">
                <CategoryDot color={category.color} />
              </span>
              <span className="min-w-0 flex-1 truncate">{category.name}</span>
              {category.openTaskCount > 0 && (
                <span className="text-sm tabular-nums">
                  {category.openTaskCount}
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
  'grid min-h-14 content-center justify-items-center gap-0.5 rounded-md text-xs [&_svg]:size-6'

function BottomBar() {
  const { addTask } = useTaskSheet()
  const [first, last] = PAGES.map(({ to, label, icon: PageIcon }) => (
    <NavLink
      key={to}
      to={to}
      end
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
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card px-3 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-3 gap-2">
        {first}
        <button
          type="button"
          onClick={() => addTask()}
          className={cn(
            bottomItem,
            'bg-primary font-semibold text-primary-foreground active:bg-primary-hover',
          )}
        >
          <PlusIcon aria-hidden weight="bold" />
          New task
        </button>
        {last}
      </div>
    </nav>
  )
}
