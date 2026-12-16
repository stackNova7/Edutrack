import { type ReactNode, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { DeleteButton } from '@/components/delete-button'
import { FormSheet, FormSheetFooter } from '@/components/form-sheet'
import { Choice } from '@/components/ui/choice'
import { Field, FieldError } from '@/components/ui/field'
import { Input, Select } from '@/components/ui/input'
import { WeekdayPicker } from '@/components/weekday-picker'
import { longDate, repeatLabel, timeIn, todayIn, toMinutes, toTime, weekdayOf } from '@/lib/dates'
import {
  useCategories,
  useCreateBlock,
  useDeleteBlock,
  useKnownBlocks,
  useTasks,
  useUpdateBlock,
  useUser,
} from '@/lib/queries'
import type { Block, BlockScope, Weekday } from '@/lib/types'
import { useForm } from '@/lib/use-form'
import { useFormSheet } from '@/lib/use-form-sheet'
import { BlockSheetContext, type BlockStart } from './block-sheet-context'
import { soon, suggestTime } from './timeline'

type NewBlock = BlockStart & { date: string; time: { start: string; end: string } }

/** Gives every screen inside it the sheet for adding and editing time blocks. */
export function BlockSheetProvider({ children }: { children: ReactNode }) {
  const { timeZone } = useUser()
  const knownBlocks = useKnownBlocks()
  const sheet = useFormSheet<{ block?: Block; start?: NewBlock }>()
  const { open, close, setIsDirty } = sheet
  const isEditing = Boolean(sheet.opened?.value.block)
  const actions = useMemo(
    () => ({
      addBlock: (start: BlockStart = {}) => {
        const today = todayIn(timeZone)
        const date = start.date ?? today
        const from = date === today ? soon(timeIn(timeZone)) : undefined
        const time = start.time ?? suggestTime(knownBlocks(date), from)
        open({ start: { ...start, date, time } })
      },
      editBlock: (block: Block) => open({ block }),
    }),
    [open, timeZone, knownBlocks],
  )

  return (
    <BlockSheetContext value={actions}>
      {children}
      <FormSheet
        sheet={sheet}
        title={isEditing ? 'Edit time block' : 'New time block'}
        discardTitle={isEditing ? 'Close without saving?' : 'Close without adding this block?'}
        discardLabel={isEditing ? 'Discard changes' : 'Discard block'}
      >
        {(opened) => <BlockForm {...opened} onDirtyChange={setIsDirty} onDone={close} />}
      </FormSheet>
    </BlockSheetContext>
  )
}

const OPEN_TASKS = new URLSearchParams({ status: 'todo,in_progress', sort: 'due', limit: '100' })

interface Repeat {
  isOn: boolean
  days: Weekday[]
  /** The last day, or '' for no end. */
  until: string
}

/** What the form starts with: a saved block, or the suggestion for a new one. */
function startValues(block: Block | undefined, start: NewBlock | undefined) {
  const date = block?.date ?? start?.date ?? ''
  const repeat: Repeat = {
    isOn: Boolean(block?.repeat),
    days: block?.repeat?.days ?? [weekdayOf(date)],
    until: block?.repeat?.until ?? '',
  }
  return {
    scope: 'day' as BlockScope,
    title: block?.title ?? start?.title ?? start?.task?.title ?? '',
    date,
    start: block?.start ?? start?.time.start ?? '',
    end: block?.end ?? start?.time.end ?? '',
    repeat,
    categoryId: block ? (block.category?.id ?? '') : (start?.task?.categoryId ?? ''),
    taskId: block ? (block.task?.id ?? '') : (start?.task?.id ?? ''),
  }
}

interface BlockFormProps {
  block?: Block
  start?: NewBlock
  onDirtyChange: (isDirty: boolean) => void
  onDone: () => void
}

function BlockForm({ block, start, onDirtyChange, onDone }: BlockFormProps) {
  const { weekStartsOn } = useUser().preferences
  const categories = useCategories()
  const tasks = useTasks(OPEN_TASKS)
  const createBlock = useCreateBlock()
  const updateBlock = useUpdateBlock()
  const deleteBlock = useDeleteBlock()
  const [hasChanged, setHasChanged] = useState(false)

  const form = useForm(startValues(block, start), {
    title: (title) => {
      if (!title.trim()) return 'Give the block a title.'
      if (title.trim().length > 200) return 'Keep the title to 200 characters or fewer.'
    },
    date: (date) => (date ? undefined : 'Pick a day.'),
    start: (time) => (time ? undefined : 'Pick a start time.'),
    end: (time, values) => {
      if (!time) return 'Pick an end time.'
      if (values.start && toMinutes(time, true) <= toMinutes(values.start)) {
        return 'Choose an end after the start. A block ends by midnight.'
      }
    },
    repeat: ({ isOn, days, until }, { date }) => {
      if (!isOn) return
      if (days.length === 0) return 'Choose at least one day.'
      if (until && date && until < date) return 'Choose a last day after the first one.'
    },
  })
  const { values } = form
  // One day of a repeating block can move to another date; the rest move by weekday.
  const isOneOfMany = Boolean(block?.repeat) && values.scope === 'day'
  const isRest = Boolean(block?.repeat) && values.scope === 'following'

  const change: typeof form.set = (name, value) => {
    form.set(name, value)
    setHasChanged(true)
    onDirtyChange(true)
  }

  /** The end follows, so the block keeps its length. */
  const changeStart = (next: string) => {
    const length = toMinutes(values.end, true) - toMinutes(values.start)
    change('start', next)
    if (next && values.start && values.end && length > 0) {
      form.set('end', toTime(toMinutes(next) + length))
    }
  }

  /** The task fills in what hasn't been chosen yet. */
  const changeTask = (id: string) => {
    change('taskId', id)
    const task = tasks.data?.tasks.find((other) => other.id === id)
    if (task && !values.title.trim()) form.set('title', task.title)
    if (task?.categoryId && !values.categoryId) form.set('categoryId', task.categoryId)
  }

  const save = async () => {
    // Saving one day of a repeating block takes it out of the repeat, so only for a real change.
    if (block && !hasChanged) return onDone()
    const { isOn, days, until } = values.repeat
    const details = {
      title: values.title.trim(),
      start: values.start.slice(0, 5),
      end: values.end.slice(0, 5),
      categoryId: values.categoryId || null,
      taskId: values.taskId || null,
    }
    const repeat = isOn ? { days, until: until || null } : null
    if (!block) {
      const { date } = values
      const saved = await createBlock.mutateAsync({ ...details, date, repeat })
      toast.success(`“${details.title}” added`, {
        description:
          saved.block.date === date ? undefined : `It starts on ${longDate(saved.block.date)}.`,
      })
    } else {
      await updateBlock.mutateAsync({
        id: block.id,
        on: block.date,
        scope: values.scope,
        ...details,
        ...(!isRest && { date: values.date }),
        ...(!isOneOfMany && { repeat }),
      })
      toast.success('Changes saved')
    }
    onDone()
  }

  const openTasks = tasks.data?.tasks ?? []
  const linked = block?.task ?? start?.task
  const taskChoices =
    linked && !openTasks.some((task) => task.id === linked.id) ? [linked, ...openTasks] : openTasks

  return (
    <>
      <form
        id="block-form"
        noValidate
        onSubmit={form.submit(save)}
        className="flex-1 overflow-y-auto overscroll-contain px-5 py-5"
      >
        <div className="grid gap-5">
          {block?.repeat && (
            <fieldset>
              <legend className="text-sm font-semibold">
                {repeatLabel(block.repeat.days, weekStartsOn)}. What are you changing?
              </legend>
              <div className="mt-1">
                <Choice
                  type="radio"
                  name="scope"
                  checked={values.scope === 'day'}
                  onChange={() => form.set('scope', 'day')}
                >
                  Only {longDate(block.date)}
                </Choice>
                <Choice
                  type="radio"
                  name="scope"
                  checked={values.scope === 'following'}
                  onChange={() => form.set('scope', 'following')}
                >
                  This day and every later one
                </Choice>
              </div>
            </fieldset>
          )}
          <Field label="Title" error={form.errors.title}>
            {(control) => (
              <Input
                {...control}
                name="title"
                data-autofocus={block ? undefined : true}
                required
                autoComplete="off"
                value={values.title}
                onChange={(event) => change('title', event.target.value)}
                onBlur={() => form.blur('title')}
              />
            )}
          </Field>
          {!isRest && (
            <Field
              label={values.repeat.isOn && !isOneOfMany ? 'From' : 'Day'}
              error={form.errors.date}
            >
              {(control) => (
                <Input
                  {...control}
                  name="date"
                  type="date"
                  required
                  value={values.date}
                  onChange={(event) => change('date', event.target.value)}
                  onBlur={() => form.blur('date')}
                />
              )}
            </Field>
          )}
          <div className="grid grid-cols-2 items-start gap-3">
            <Field label="Start" error={form.errors.start}>
              {(control) => (
                <Input
                  {...control}
                  name="start"
                  type="time"
                  required
                  value={values.start}
                  onChange={(event) => changeStart(event.target.value)}
                  onBlur={() => form.blur('start')}
                />
              )}
            </Field>
            <Field label="End" error={form.errors.end}>
              {(control) => (
                <Input
                  {...control}
                  name="end"
                  type="time"
                  required
                  value={values.end}
                  onChange={(event) => change('end', event.target.value)}
                  onBlur={() => form.blur('end')}
                />
              )}
            </Field>
          </div>
          {!isOneOfMany && (
            <RepeatFields
              value={values.repeat}
              error={form.errors.repeat}
              weekStartsOn={weekStartsOn}
              onChange={(repeat) => change('repeat', repeat)}
            />
          )}
          <Field
            label="Category"
            error={categories.isError ? 'Your categories didn’t load.' : undefined}
          >
            {(control) => (
              <Select
                {...control}
                name="categoryId"
                value={values.categoryId}
                onChange={(event) => change('categoryId', event.target.value)}
              >
                <option value="">No category</option>
                {(categories.data ?? (block?.category ? [block.category] : [])).map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field
            label="Task"
            optional
            hint="For time you set aside to work on something."
            error={
              form.errors.taskId ?? (tasks.isError ? 'Your open tasks didn’t load.' : undefined)
            }
          >
            {(control) => (
              <Select
                {...control}
                name="taskId"
                value={values.taskId}
                onChange={(event) => changeTask(event.target.value)}
              >
                <option value="">No task</option>
                {taskChoices.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
      </form>
      <FormSheetFooter
        formId="block-form"
        failure={form.failure}
        isSubmitting={form.isSubmitting}
        submitLabel={block ? 'Save changes' : 'Add block'}
      >
        {block && (
          <DeleteButton
            name={block.title}
            noun="block"
            consequence={deleteConsequence(block, values.scope)}
            onDelete={() =>
              deleteBlock.mutateAsync({ id: block.id, on: block.date, scope: values.scope })
            }
            onDeleted={onDone}
          />
        )}
      </FormSheetFooter>
    </>
  )
}

function deleteConsequence({ date, repeat }: Block, scope: BlockScope) {
  if (!repeat) return 'You can’t get it back.'
  return scope === 'day'
    ? `Only on ${longDate(date)}. The other days stay planned.`
    : `On ${longDate(date)} and every later day. Earlier days stay as they are.`
}

interface RepeatFieldsProps {
  value: Repeat
  error: string | undefined
  weekStartsOn: 'mon' | 'sun'
  onChange: (repeat: Repeat) => void
}

const RepeatFields = ({ value, error, weekStartsOn, onChange }: RepeatFieldsProps) => (
  <div>
    <Choice
      type="checkbox"
      name="repeat"
      checked={value.isOn}
      onChange={({ target }) => onChange({ ...value, isOn: target.checked })}
    >
      Repeat every week
    </Choice>
    {value.isOn && (
      <div className="mt-2 grid gap-5">
        <WeekdayPicker
          legend="On these days"
          weekStartsOn={weekStartsOn}
          chosen={value.days}
          onChange={(days) => onChange({ ...value, days })}
        />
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
      </div>
    )}
    {error && (
      <div className="mt-2">
        <FieldError>{error}</FieldError>
      </div>
    )}
  </div>
)
