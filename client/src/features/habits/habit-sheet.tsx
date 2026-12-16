import { type ReactNode, useMemo } from 'react'
import { toast } from 'sonner'
import { DeleteButton } from '@/components/delete-button'
import { FormSheet, FormSheetFooter } from '@/components/form-sheet'
import { Choice } from '@/components/ui/choice'
import { Field, FieldError } from '@/components/ui/field'
import { Input, Select } from '@/components/ui/input'
import { WeekdayPicker } from '@/components/weekday-picker'
import { WEEKDAYS } from '@/lib/dates'
import { useCreateHabit, useDeleteHabit, useUpdateHabit, useUser } from '@/lib/queries'
import type { Habit, HabitInput } from '@/lib/types'
import { useForm } from '@/lib/use-form'
import { useFormSheet } from '@/lib/use-form-sheet'
import { HabitSheetContext } from './habit-sheet-context'

/** Gives every screen inside it the sheet for adding and editing habits. */
export function HabitSheetProvider({ children }: { children: ReactNode }) {
  const sheet = useFormSheet<{ habit?: Habit; name?: string | undefined }>()
  const { open, close, setIsDirty } = sheet
  const isEditing = Boolean(sheet.opened?.value.habit)
  const actions = useMemo(
    () => ({
      addHabit: ({ name }: { name?: string | undefined } = {}) => open({ name }),
      editHabit: (habit: Habit) => open({ habit }),
    }),
    [open],
  )

  return (
    <HabitSheetContext value={actions}>
      {children}
      <FormSheet
        sheet={sheet}
        title={isEditing ? 'Edit habit' : 'New habit'}
        discardTitle={isEditing ? 'Close without saving?' : 'Close without adding this habit?'}
        discardLabel={isEditing ? 'Discard changes' : 'Discard habit'}
      >
        {(opened) => <HabitForm {...opened} onDirtyChange={setIsDirty} onDone={close} />}
      </FormSheet>
    </HabitSheetContext>
  )
}

/** What the form starts with: a saved habit, or a new one for every day. */
const startValues = (habit: Habit | undefined, name = '') => ({
  name: habit?.name ?? name,
  target: habit?.target ?? '',
  isOnDays: !habit || habit.timesPerWeek === null,
  days: habit?.days.length ? habit.days : [...WEEKDAYS],
  timesPerWeek: String(habit?.timesPerWeek ?? 3),
})

interface HabitFormProps {
  habit?: Habit
  name?: string | undefined
  onDirtyChange: (isDirty: boolean) => void
  onDone: () => void
}

function HabitForm({ habit, name, onDirtyChange, onDone }: HabitFormProps) {
  const { weekStartsOn } = useUser().preferences
  const createHabit = useCreateHabit()
  const updateHabit = useUpdateHabit()
  const deleteHabit = useDeleteHabit()

  const form = useForm(startValues(habit, name), {
    name: (text) => {
      if (!text.trim()) return 'Give the habit a name.'
      if (text.trim().length > 80) return 'Keep the name to 80 characters or fewer.'
    },
    target: (text) =>
      text.trim().length > 60 ? 'Keep the target to 60 characters or fewer.' : undefined,
    days: (days, { isOnDays }) =>
      isOnDays && days.length === 0 ? 'Choose at least one day.' : undefined,
  })
  const { values } = form

  const change: typeof form.set = (field, value) => {
    form.set(field, value)
    onDirtyChange(true)
  }

  const frequency = values.isOnDays
    ? { days: values.days }
    : { timesPerWeek: Number(values.timesPerWeek) }
  const isNewFrequency =
    habit &&
    (values.isOnDays
      ? habit.days.join() !== values.days.join()
      : habit.timesPerWeek !== Number(values.timesPerWeek))

  const save = async () => {
    const details: HabitInput = {
      name: values.name.trim(),
      target: values.target.trim() || null,
      ...frequency,
    }
    if (habit) {
      await updateHabit.mutateAsync({ id: habit.id, ...details })
      toast.success('Changes saved')
    } else {
      await createHabit.mutateAsync(details)
      toast.success(`“${details.name}” added`)
    }
    onDone()
  }

  return (
    <>
      <form
        id="habit-form"
        noValidate
        onSubmit={form.submit(save)}
        className="flex-1 overflow-y-auto overscroll-contain px-5 py-5"
      >
        <div className="grid gap-5">
          <Field label="Name" error={form.errors.name}>
            {(control) => (
              <Input
                {...control}
                name="name"
                data-autofocus={habit ? undefined : true}
                required
                autoComplete="off"
                value={values.name}
                onChange={(event) => change('name', event.target.value)}
                onBlur={() => form.blur('name')}
              />
            )}
          </Field>
          <Field
            label="Target"
            optional
            hint="How much to do each time, such as 20 pages or 8 glasses."
            error={form.errors.target}
          >
            {(control) => (
              <Input
                {...control}
                name="target"
                autoComplete="off"
                value={values.target}
                onChange={(event) => change('target', event.target.value)}
                onBlur={() => form.blur('target')}
              />
            )}
          </Field>
          <fieldset>
            <legend className="text-sm font-semibold">How often</legend>
            <div className="mt-1">
              <Choice
                type="radio"
                name="frequency"
                checked={values.isOnDays}
                onChange={() => change('isOnDays', true)}
              >
                On chosen days
              </Choice>
              <Choice
                type="radio"
                name="frequency"
                checked={!values.isOnDays}
                onChange={() => change('isOnDays', false)}
              >
                A number of times a week, on any days
              </Choice>
            </div>
          </fieldset>
          {values.isOnDays ? (
            <div className="grid gap-2">
              <WeekdayPicker
                legend="On these days"
                weekStartsOn={weekStartsOn}
                chosen={values.days}
                onChange={(days) => change('days', days)}
              />
              {form.errors.days && <FieldError>{form.errors.days}</FieldError>}
            </div>
          ) : (
            <Field label="Times a week">
              {(control) => (
                <Select
                  {...control}
                  name="timesPerWeek"
                  value={values.timesPerWeek}
                  onChange={(event) => change('timesPerWeek', event.target.value)}
                >
                  {WEEKDAYS.map((_, index) => (
                    <option key={index} value={index + 1}>
                      {index === 0 ? 'Once a week' : `${index + 1} times a week`}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}
          {isNewFrequency && (
            <p role="status" className="text-sm text-muted-foreground">
              Your check-ins stay. Streaks are counted again to match.
            </p>
          )}
        </div>
      </form>
      <FormSheetFooter
        formId="habit-form"
        failure={form.failure}
        isSubmitting={form.isSubmitting}
        submitLabel={habit ? 'Save changes' : 'Add habit'}
      >
        {habit && (
          <DeleteButton
            name={habit.name}
            noun="habit"
            consequence="Its check-ins and streaks go with it. You can’t get them back."
            onDelete={() => deleteHabit.mutateAsync(habit.id)}
            onDeleted={onDone}
          />
        )}
      </FormSheetFooter>
    </>
  )
}
