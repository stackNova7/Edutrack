import { WeekdayPicker } from '@/components/weekday-picker'
import { Field, FieldError } from '@/components/ui/field'
import { Input, Select } from '@/components/ui/input'
import type { Preferences } from '@/lib/types'
import { daysOf, monthDayOf, type RepeatDraft } from './repeat'

interface RepeatFieldsProps {
  value: RepeatDraft
  dueDate: string
  error: string | undefined
  weekStartsOn: Preferences['weekStartsOn']
  onChange: (repeat: RepeatDraft) => void
}

const MONTH_DAYS = Array.from({ length: 31 }, (_, index) => index + 1)

/** Whether a task comes back once it's done, and on which days. */
export const RepeatFields = ({
  value,
  dueDate,
  error,
  weekStartsOn,
  onChange,
}: RepeatFieldsProps) => (
  <div className="grid gap-5">
    <Field
      label="Repeat"
      hint={value.every === 'never' ? undefined : 'Finishing this one adds the next.'}
    >
      {(control) => (
        <Select
          {...control}
          name="repeat"
          value={value.every}
          onChange={(event) =>
            onChange({ ...value, every: event.target.value as RepeatDraft['every'] })
          }
        >
          <option value="never">Never</option>
          <option value="week">Every week</option>
          <option value="month">Every month</option>
        </Select>
      )}
    </Field>
    {value.every === 'week' && (
      <WeekdayPicker
        legend="On these days"
        weekStartsOn={weekStartsOn}
        chosen={daysOf(value, dueDate)}
        onChange={(days) => onChange({ ...value, days })}
      />
    )}
    {value.every === 'month' && (
      <Field label="Day of the month" hint="Shorter months use their last day.">
        {(control) => (
          <Select
            {...control}
            value={monthDayOf(value, dueDate)}
            onChange={(event) => onChange({ ...value, monthDay: Number(event.target.value) })}
          >
            {MONTH_DAYS.map((day) => (
              <option key={day} value={day}>
                {day}
              </option>
            ))}
          </Select>
        )}
      </Field>
    )}
    {value.every !== 'never' && (
      <Field label="Last day" optional hint="Such as the end of the semester.">
        {(control) => (
          <Input
            {...control}
            type="date"
            value={value.until}
            onChange={(event) => onChange({ ...value, until: event.target.value })}
          />
        )}
      </Field>
    )}
    {error && <FieldError>{error}</FieldError>}
  </div>
)
