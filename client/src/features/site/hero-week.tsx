import { cn } from 'cn'
import { dayTab, WeekStrip } from '@/components/day-tab'
import { kindOf } from '@/features/calendar/calendar-view'
import { KindMark } from '@/features/calendar/entry'
import { addDays, dayNumber, formatDate, formatTime, longDate } from '@/lib/dates'
import type { CalendarEntry } from '@/lib/types'

// Two days back and four ahead, so the strip always has something late and an exam to come.
const DAYS_BACK = 2

/**
 * Seven days of the example planner as tabs along the foot of the hero. A tab is as tall as the
 * day is full. Wide windows have room for the titles; smaller ones get the calendar's marks.
 */
export function HeroWeek({ today, entries }: { today: string; entries: CalendarEntry[] }) {
  const days = Array.from({ length: 7 }, (_, day) => addDays(today, day - DAYS_BACK))
  return (
    <WeekStrip aria-label="An example week in EduTrack" className="border-0 lg:gap-2">
      {days.map((date, index) => {
        const isToday = date === today
        return (
          <li
            key={date}
            // The tabs stand up one after another when the page opens. Nothing else does that.
            style={{ animationDelay: `${200 + index * 60}ms` }}
            className={cn(
              dayTab,
              'border-0 px-1 pt-2 pb-4 motion-safe:animate-in motion-safe:duration-700 motion-safe:ease-out motion-safe:fill-mode-backwards motion-safe:slide-in-from-bottom-72 lg:rounded-t-lg lg:px-3 lg:pt-3 lg:pb-6 lg:text-left',
              isToday ? 'bg-[#ff5b14] pb-8 text-[#1a0e08] lg:pb-12' : 'bg-[#43210f] text-[#f8f4ee]',
            )}
          >
            <p aria-hidden className={cn('text-xs sm:text-sm', isToday && 'font-semibold')}>
              <span className={cn(isToday && 'max-lg:hidden')}>
                {isToday ? 'Today' : formatDate(date, { weekday: 'short' })}
              </span>
              {isToday && (
                <span className="lg:hidden">{formatDate(date, { weekday: 'short' })}</span>
              )}
            </p>
            <p className="text-lg leading-tight font-semibold tracking-[-0.03em] sm:text-2xl lg:text-4xl">
              <span aria-hidden>{dayNumber(date)}</span>
              <span className="sr-only">{isToday ? 'Today' : longDate(date)}</span>
            </p>
            <ul className="mt-2 grid gap-1.5 empty:hidden lg:mt-4 lg:gap-3">
              {entries
                .filter((entry) => entry.due.date === date)
                .map((entry) => (
                  <HeroEntry key={entry.id} entry={entry} />
                ))}
            </ul>
          </li>
        )
      })}
    </WeekStrip>
  )
}

function HeroEntry({ entry }: { entry: CalendarEntry }) {
  const isExam = entry.kind === 'academic' && entry.type === 'exam'
  const details = [
    entry.isDone && 'Handed in',
    entry.isOverdue && 'Late',
    isExam && 'Exam',
    entry.due.time && formatTime(entry.due.time),
  ].filter(Boolean)
  return (
    <li>
      <span className="grid justify-center lg:hidden">
        {/* In the tab's own ink: category colours would get lost on the orange. */}
        <KindMark kind={kindOf(entry)} color="currentColor" />
      </span>
      <div
        className={cn(
          'leading-snug max-lg:sr-only',
          isExam && '-mx-1.5 rounded-sm bg-[#f8f4ee] px-2 py-1.5 text-[#1a0e08]',
        )}
      >
        <p className={cn('text-sm font-medium', entry.isDone && 'text-[#cfbcab] line-through')}>
          {entry.title}
        </p>
        {details.length > 0 && (
          <p
            className={cn(
              'mt-0.5 text-sm',
              entry.isDone && 'text-[#cfbcab]',
              entry.isOverdue && 'font-semibold text-[#ffa98f]',
            )}
          >
            {details.join(', ')}
          </p>
        )}
      </div>
    </li>
  )
}
