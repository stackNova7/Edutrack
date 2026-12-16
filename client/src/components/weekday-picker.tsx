import { cn } from 'cn'
import { dayTab } from '@/components/day-tab'
import { WEEKDAYS, weekdayName, weekFrom } from '@/lib/dates'
import type { Preferences, Weekday } from '@/lib/types'

export interface WeekdayPickerProps {
  legend: string
  weekStartsOn: Preferences['weekStartsOn']
  chosen: Weekday[]
  onChange: (days: Weekday[]) => void
  /** For the row of days itself. */
  className?: string
}

/** Days of the week as seven tabs, of which any number can be chosen. */
export const WeekdayPicker = ({
  legend,
  weekStartsOn,
  chosen,
  onChange,
  className,
}: WeekdayPickerProps) => (
  <fieldset>
    <legend className="text-sm font-semibold">{legend}</legend>
    <div
      className={cn(
        'mt-3 grid h-18 grid-cols-7 items-end gap-1 border-b border-input sm:gap-1.5',
        className,
      )}
    >
      {weekFrom(weekStartsOn).map((day) => (
        <label
          key={day}
          className={cn(
            dayTab,
            'grid h-13 content-center justify-items-center border-input bg-card text-sm transition-colors duration-150 hover:bg-secondary has-checked:h-18 has-checked:border-primary has-checked:bg-primary has-checked:font-semibold has-checked:text-primary-foreground has-focus-visible:z-10 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
          )}
        >
          <input
            type="checkbox"
            className="sr-only"
            checked={chosen.includes(day)}
            onChange={({ target }) =>
              onChange(
                WEEKDAYS.filter((other) =>
                  other === day ? target.checked : chosen.includes(other),
                ),
              )
            }
          />
          <span aria-hidden>{weekdayName(day, 'short')}</span>
          <span className="sr-only">{weekdayName(day)}</span>
        </label>
      ))}
    </div>
  </fieldset>
)
