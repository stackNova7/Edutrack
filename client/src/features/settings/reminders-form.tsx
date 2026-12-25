import type { ReactNode } from 'react'
import { toast } from 'sonner'
import { Choice } from '@/components/ui/choice'
import { Field } from '@/components/ui/field'
import { Input, Select } from '@/components/ui/input'
import { useUpdateMe, useUser } from '@/lib/queries'
import { useForm } from '@/lib/use-form'
import { leadOptions } from './reminder-leads'
import { SaveRow } from './section'
import { type SettingsFormProps, useReportDirty } from './use-report-dirty'

const WORK_LEADS = [15, 30, 60, 120, 1440, 2880, 10080]
const BLOCK_LEADS = [0, 5, 10, 15, 30, 60]

/** Which reminders someone gets, and when. */
export function RemindersForm({ onDirtyChange }: SettingsFormProps) {
  const updateMe = useUpdateMe()
  const { notifications } = useUser().preferences
  const form = useForm(notifications, {
    summaryTime: (time) => (time ? undefined : 'Pick a time, like 8:00.'),
  })
  useReportDirty(form.isDirty, onDirtyChange)
  const { values } = form

  const toggle = (name: 'taskReminders' | 'lateReminders' | 'dailySummary' | 'blockReminders') => ({
    checked: values[name],
    onChange: (on: boolean) => form.set(name, on),
  })

  return (
    <form
      noValidate
      className="grid max-w-md gap-6"
      onSubmit={form.submit(async () => {
        const { user } = await updateMe.mutateAsync({ preferences: { notifications: values } })
        form.reset(user.preferences.notifications)
        toast.success('Your reminders are saved')
      })}
    >
      <fieldset>
        <legend className="mb-1 text-sm font-semibold">Remind me</legend>
        <Kind label="Before something is due" {...toggle('taskReminders')}>
          <Lead
            label="How long before it’s due"
            name="reminderMinutesBefore"
            minutes={values.reminderMinutesBefore}
            choices={WORK_LEADS}
            onChange={(minutes) => form.set('reminderMinutesBefore', minutes)}
          />
        </Kind>
        <Kind label="When something is late" {...toggle('lateReminders')} />
        <Kind label="Each morning, with what’s due and what’s late" {...toggle('dailySummary')} />
        <Kind label="Before a planned block starts" {...toggle('blockReminders')}>
          <Lead
            label="How long before it starts"
            name="blockMinutesBefore"
            minutes={values.blockMinutesBefore}
            choices={BLOCK_LEADS}
            onChange={(minutes) => form.set('blockMinutesBefore', minutes)}
          />
        </Kind>
      </fieldset>
      {(values.taskReminders || values.dailySummary) && (
        <Field
          label="Time for morning reminders"
          hint="Work due on a day without a time is announced then too."
          error={form.errors.summaryTime}
        >
          {(control) => (
            <Input
              {...control}
              name="summaryTime"
              type="time"
              required
              className="max-w-40"
              value={values.summaryTime}
              onChange={(event) => form.set('summaryTime', event.target.value)}
              onBlur={() => form.blur('summaryTime')}
            />
          )}
        </Field>
      )}
      <SaveRow label="Save your reminders" form={form} />
    </form>
  )
}

interface KindProps {
  label: string
  checked: boolean
  onChange: (on: boolean) => void
  /** What else there is to choose while it's on. */
  children?: ReactNode
}

const Kind = ({ label, checked, onChange, children }: KindProps) => (
  <div>
    <Choice type="checkbox" checked={checked} onChange={({ target }) => onChange(target.checked)}>
      {label}
    </Choice>
    {checked && children && <div className="mt-1 mb-3 pl-7.5">{children}</div>}
  </div>
)

interface LeadProps {
  label: string
  name: string
  minutes: number
  choices: number[]
  onChange: (minutes: number) => void
}

const Lead = ({ label, name, minutes, choices, onChange }: LeadProps) => (
  <Field label={label}>
    {(control) => (
      <Select
        {...control}
        name={name}
        value={minutes}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        {leadOptions(choices, minutes).map((option) => (
          <option key={option.minutes} value={option.minutes}>
            {option.label}
          </option>
        ))}
      </Select>
    )}
  </Field>
)
