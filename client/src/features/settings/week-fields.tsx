import { Choice } from '@/components/ui/choice'
import { Field } from '@/components/ui/field'
import { Select } from '@/components/ui/input'
import { WeekdayPicker, type WeekdayPickerProps } from '@/components/weekday-picker'
import { timeZones, weekdayName } from '@/lib/dates'
import type { Preferences } from '@/lib/types'

// How someone's week runs. Setup asks for these first, and Settings changes them later.

export const StudyDays = (props: Omit<WeekdayPickerProps, 'legend'>) => (
  <WeekdayPicker legend="My usual study days" {...props} />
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
