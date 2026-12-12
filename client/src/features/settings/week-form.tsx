import { toast } from 'sonner'
import { useUpdateMe, useUser } from '@/lib/queries'
import type { User } from '@/lib/types'
import { useForm } from '@/lib/use-form'
import { SaveRow } from './section'
import { type SettingsFormProps, useReportDirty } from './use-report-dirty'
import { StudyDays, TimeZoneField, WeekStart } from './week-fields'

const savedValues = ({ timeZone, preferences: { studyDays, weekStartsOn } }: User) => ({
  studyDays,
  weekStartsOn,
  timeZone,
})

export function WeekForm({ onDirtyChange }: SettingsFormProps) {
  const updateMe = useUpdateMe()
  const form = useForm(savedValues(useUser()), {})
  useReportDirty(form.isDirty, onDirtyChange)
  const { studyDays, weekStartsOn, timeZone } = form.values

  return (
    <form
      noValidate
      className="grid max-w-md gap-6"
      onSubmit={form.submit(async () => {
        const { user } = await updateMe.mutateAsync({
          timeZone,
          preferences: { studyDays, weekStartsOn },
        })
        form.reset(savedValues(user))
        toast.success('Your week is saved')
      })}
    >
      <StudyDays
        weekStartsOn={weekStartsOn}
        chosen={studyDays}
        onChange={(days) => form.set('studyDays', days)}
        // Inside a card on a phone, seven thumb-wide days need the card's padding too.
        className="max-sm:-mx-3 max-sm:gap-0.5"
      />
      <WeekStart value={weekStartsOn} onChange={(day) => form.set('weekStartsOn', day)} />
      <TimeZoneField
        value={timeZone}
        error={form.errors.timeZone}
        onChange={(zone) => form.set('timeZone', zone)}
      />
      <SaveRow label="Save your week" form={form} />
    </form>
  )
}
