import { cn } from 'cn'
import { dayTab } from '@/components/day-tab'
import { Choice } from '@/components/ui/choice'
import { Field } from '@/components/ui/field'
import { Select } from '@/components/ui/input'
import { timeZones, WEEKDAYS, weekdayName, weekFrom } from '@/lib/dates'
import type { Preferences, Weekday } from '@/lib/types'

// How someone's week runs. Setup asks for these first, and Settings changes them later.

interface StudyDaysProps {
  weekStartsOn: Preferences['weekStartsOn']
  chosen: Weekday[]
  onChange: (days: Weekday[]) => void
  /** For the row of days itself. */
  className?: string
}

export const StudyDays = ({ weekStartsOn, chosen, onChange, className }: StudyDaysProps) => (
  <fieldset>
    <legend className="text-sm font-semibold">My usual study days</legend>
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

interface WeekStartProps {
  value: Preferences['weekStartsOn']
  onChange: (day: Preferences['weekStartsOn']) => void
}

export const WeekStart = ({ value, onChange }: WeekStartProps) => (
  <fieldset>
    <legend className="text-sm font-semibold">My week starts on</legend>
    <div className="mt-1 flex gap-6">
      {(['mon', 'sun'] as const).map((day) => (
        <Choice
          key={day}
          type="radio"
          name="weekStartsOn"
          checked={value === day}
          onChange={() => onChange(day)}
        >
          {weekdayName(day)}
        </Choice>
      ))}
    </div>
  </fieldset>
)

interface TimeZoneFieldProps {
  value: string
  error?: string | undefined
  onChange: (zone: string) => void
}

export const TimeZoneField = ({ value, error, onChange }: TimeZoneFieldProps) => (
  <Field
    label="Time zone"
    hint="Decides when a day ends and when something counts as late."
    error={error}
  >
    {(control) => (
      <Select
        {...control}
        name="timeZone"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {timeZones(value).map((zone) => (
          <option key={zone} value={zone}>
            {zone.replaceAll('_', ' ')}
          </option>
        ))}
      </Select>
    )}
  </Field>
)
