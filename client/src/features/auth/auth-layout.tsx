import { cn } from 'cn'
import { Link, Outlet } from 'react-router'
import { dayTab, WeekStrip } from '@/components/day-tab'
import { Tooltips } from '@/components/ui/icon-button'
import { Wordmark } from '@/components/wordmark'
import { browserTimeZone, dayNumber, formatDate, longDate, todayIn, weekOf } from '@/lib/dates'
import { useStartAtTop } from '@/lib/use-start-at-top'

/**
 * The front door. The dark-to-orange glow belongs to the pages outside the app only; inside,
 * the screens stay calm. The strip shows the real current week.
 */
export function AuthLayout() {
  useStartAtTop()
  const today = todayIn(browserTimeZone())
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[1.1fr_1fr]">
      <header className="front-door flex flex-col gap-6 px-5 pt-6 text-[#f8f4ee] sm:px-10 lg:m-3 lg:mr-0 lg:justify-between lg:rounded-xl lg:px-12 lg:pt-10">
        <Link to="/" className="-my-2.5 w-fit rounded-sm py-2.5">
          <Wordmark className="lg:text-2xl" />
        </Link>
        <div className="max-w-lg lg:mb-auto lg:pt-[12vh]">
          <p className="text-[clamp(1.75rem,1.2rem+2.6vw,3.5rem)] leading-[1.05] font-semibold tracking-[-0.04em] text-balance">
            Know what’s due before it’s late.
          </p>
          <p className="mt-5 hidden max-w-md text-lg text-[#f0dccb] lg:block">
            Write down your tasks and their due dates. EduTrack shows you what’s for today, what’s
            next and what’s late.
          </p>
        </div>
        <div>
          <p className="mb-3 font-medium">Today is {longDate(today)}</p>
          <WeekStrip aria-hidden className="border-0">
            {weekOf(today, 'mon').map((date) => (
              <li
                key={date}
                className={cn(
                  dayTab,
                  'border-0 py-2 lg:py-3',
                  date === today
                    ? 'bg-[#ff5b14] pb-5 font-semibold text-[#1a0e08] lg:pb-8'
                    : 'bg-[#43210f]',
                )}
              >
                <span className="block text-xs lg:text-sm">
                  {formatDate(date, { weekday: 'short' })}
                </span>
                <span className="block text-lg leading-tight font-semibold lg:text-2xl">
                  {dayNumber(date)}
                </span>
              </li>
            ))}
          </WeekStrip>
        </div>
      </header>
      <main
        id="main"
        tabIndex={-1}
        className="grid content-start justify-items-center px-5 py-10 sm:px-10 lg:content-center focus-visible:outline-none"
      >
        <div className="w-full max-w-sm">
          <Tooltips>
            <Outlet />
          </Tooltips>
        </div>
      </main>
    </div>
  )
}
