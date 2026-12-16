import { type ReactNode, useMemo } from 'react'
import { toast } from 'sonner'
import { DeleteButton } from '@/components/delete-button'
import { FormSheet, FormSheetFooter } from '@/components/form-sheet'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { formatTime, isDate, timeIn, todayIn } from '@/lib/dates'
import { useAddTime, useDeleteTime, useUpdateTime, useUser } from '@/lib/queries'
import type { TimeEntry } from '@/lib/types'
import { useForm } from '@/lib/use-form'
import { useFormSheet } from '@/lib/use-form-sheet'
import { entryTitle, lastHour } from './time-labels'
import { TimeSheetContext, type TimeStart } from './time-sheet-context'

type Opened = { entry: TimeEntry } | ({ entry?: undefined } & TimeStart)

/** Gives every screen inside it the sheet for adding and fixing tracked time. */
export function TimeSheetProvider({ children }: { children: ReactNode }) {
  const sheet = useFormSheet<Opened>()
  const { open, close, setIsDirty } = sheet
  const isEditing = Boolean(sheet.opened?.value.entry)
  const actions = useMemo(
    () => ({
      addTime: (start: TimeStart = {}) => open(start),
      editTime: (entry: TimeEntry) => open({ entry }),
    }),
    [open],
  )

  return (
    <TimeSheetContext value={actions}>
      {children}
      <FormSheet
        sheet={sheet}
        title={isEditing ? 'Edit time' : 'Add time'}
        discardTitle={isEditing ? 'Close without saving?' : 'Close without adding this time?'}
        discardLabel={isEditing ? 'Discard changes' : 'Discard time'}
      >
        {(opened) => <TimeForm opened={opened} onDirtyChange={setIsDirty} onDone={close} />}
      </FormSheet>
    </TimeSheetContext>
  )
}

interface TimeFormProps {
  opened: Opened
  onDirtyChange: (isDirty: boolean) => void
  onDone: () => void
}

function TimeForm({ opened, onDirtyChange, onDone }: TimeFormProps) {
  const { timeZone } = useUser()
  const today = todayIn(timeZone)
  const addTime = useAddTime()
  const updateTime = useUpdateTime()
  const deleteTime = useDeleteTime()
  const { entry } = opened
  const isRunning = entry !== undefined && entry.end === null
  const added = opened.entry ? undefined : opened
  const task = entry ? entry.task : added?.task
  // A timer that ran past midnight ends before it starts, on the clock.
  const crossesMidnight = entry?.end != null && entry.end < entry.start
  const suggested = lastHour(timeIn(timeZone))

  const form = useForm(
    {
      label: entry?.label ?? '',
      date: entry?.date ?? added?.date ?? today,
      start: entry?.start ?? suggested.start,
      // A timer that ran past midnight keeps its end; the date is the day it started.
      end: entry?.end ?? suggested.end,
    },
    {
      label: (label) =>
        label.trim().length > 120 ? 'Keep the label to 120 characters or fewer.' : undefined,
      date: (date) => {
        if (!isDate(date)) return 'Pick the day.'
        if (date > today) return 'That day hasn’t come yet.'
      },
      start: (start) => (start ? undefined : 'Pick when it started.'),
      end: (end, { start }) => {
        if (isRunning) return
        if (!end) return 'Pick when it ended.'
        if (crossesMidnight && end === entry.end) return
        if (start && end <= start) return 'End it after it starts.'
      },
    },
  )
  const { values } = form
  const change = (field: keyof typeof values, value: string) => {
    form.set(field, value)
    onDirtyChange(true)
  }

  const save = async () => {
    const label = values.label.trim() || null
    if (entry) {
      // Only what changed goes, so a timer that ran past midnight keeps its end.
      const changed = {
        ...(label !== entry.label && { label }),
        ...(values.date !== entry.date && { date: values.date }),
        ...(values.start !== entry.start && { start: values.start }),
        ...(!isRunning && values.end !== entry.end && { end: values.end }),
      }
      if (Object.keys(changed).length > 0)
        await updateTime.mutateAsync({ id: entry.id, ...changed })
      toast.success('Changes saved')
    } else {
      await addTime.mutateAsync({ ...values, label, taskId: task?.id ?? null })
      toast.success('Time added')
    }
    onDone()
  }

  return (
    <>
      <form
        id="time-form"
        noValidate
        onSubmit={form.submit(save)}
        className="grid flex-1 content-start gap-5 overflow-y-auto overscroll-contain px-5 py-5"
      >
        {task && (
          <p className="break-words">
            <span className="text-sm font-semibold">Task</span>
            <span className="block">{task.title}</span>
          </p>
        )}
        <Field
          label={task ? 'Note' : 'What it was for'}
          optional
          hint={task ? undefined : 'Such as revision or reading. Left empty, it’s focus time.'}
          error={form.errors.label}
        >
          {(control) => (
            <Input
              {...control}
              name="label"
              autoComplete="off"
              data-autofocus={entry ? undefined : true}
              value={values.label}
              onChange={(event) => change('label', event.target.value)}
              onBlur={() => form.blur('label')}
            />
          )}
        </Field>
        <Field label="Day" error={form.errors.date}>
          {(control) => (
            <Input
              {...control}
              type="date"
              name="date"
              required
              max={today}
              value={values.date}
              onChange={(event) => change('date', event.target.value)}
              onBlur={() => form.blur('date')}
            />
          )}
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Start" error={form.errors.start}>
            {(control) => (
              <Input
                {...control}
                type="time"
                name="start"
                required
                value={values.start}
                onChange={(event) => change('start', event.target.value)}
                onBlur={() => form.blur('start')}
              />
            )}
          </Field>
          {!isRunning && (
            <Field label="End" error={form.errors.end}>
              {(control) => (
                <Input
                  {...control}
                  type="time"
                  name="end"
                  required
                  value={values.end}
                  onChange={(event) => change('end', event.target.value)}
                  onBlur={() => form.blur('end')}
                />
              )}
            </Field>
          )}
        </div>
        {isRunning && (
          <p className="text-sm text-muted-foreground">
            The timer is running. Stop it to end this time, or change when it started.
          </p>
        )}
        {crossesMidnight && entry?.end && (
          <p className="text-sm text-muted-foreground">
            This ran past midnight and ended at {formatTime(entry.end)} the next day.
          </p>
        )}
      </form>
      <FormSheetFooter
        formId="time-form"
        failure={form.failure}
        isSubmitting={form.isSubmitting}
        submitLabel={entry ? 'Save changes' : 'Add time'}
      >
        {entry && (
          <DeleteButton
            name={entryTitle(entry)}
            noun={isRunning ? 'running timer' : 'time record'}
            consequence={
              isRunning
                ? 'The timer stops and its time isn’t kept.'
                : 'Its time stops counting anywhere. You can’t get it back.'
            }
            onDelete={() => deleteTime.mutateAsync(entry.id)}
            onDeleted={onDone}
          />
        )}
      </FormSheetFooter>
    </>
  )
}
