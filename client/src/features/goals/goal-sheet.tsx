import { PlusIcon, XIcon } from '@phosphor-icons/react'
import { type ReactNode, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { DeleteButton } from '@/components/delete-button'
import { FormSheet, FormSheetFooter } from '@/components/form-sheet'
import { TickBox } from '@/components/tick-box'
import { Button } from '@/components/ui/button'
import { Choice } from '@/components/ui/choice'
import { Field } from '@/components/ui/field'
import { IconButton } from '@/components/ui/icon-button'
import { Input, Select } from '@/components/ui/input'
import { errorMessage } from '@/lib/api'
import { rangeLabel, todayIn } from '@/lib/dates'
import {
  useAddMilestone,
  useCreateGoal,
  useDeleteGoal,
  useDeleteMilestone,
  useGoals,
  useSemesters,
  useUpdateGoal,
  useUpdateMilestone,
  useUser,
} from '@/lib/queries'
import type { Goal, GoalInput, Semester } from '@/lib/types'
import { useForm } from '@/lib/use-form'
import { useFormSheet } from '@/lib/use-form-sheet'
import { monthChoices, monthLabel } from './goal-periods'
import { GoalSheetContext } from './goal-sheet-context'

const MAX_MILESTONES = 30

/** Gives every screen inside it the sheet for adding and editing goals. */
export function GoalSheetProvider({ children }: { children: ReactNode }) {
  const sheet = useFormSheet<{ goal?: Goal; title?: string | undefined }>()
  const { open, close, setIsDirty } = sheet
  const isEditing = Boolean(sheet.opened?.value.goal)
  const actions = useMemo(
    () => ({
      addGoal: ({ title }: { title?: string | undefined } = {}) => open({ title }),
      editGoal: (goal: Goal) => open({ goal }),
    }),
    [open],
  )

  return (
    <GoalSheetContext value={actions}>
      {children}
      <FormSheet
        sheet={sheet}
        title={isEditing ? 'Edit goal' : 'New goal'}
        discardTitle={isEditing ? 'Close without saving?' : 'Close without adding this goal?'}
        discardLabel={isEditing ? 'Discard changes' : 'Discard goal'}
      >
        {(opened) => <GoalForm {...opened} onDirtyChange={setIsDirty} onDone={close} />}
      </FormSheet>
    </GoalSheetContext>
  )
}

/** "4.5" or "4,5" as typed, or NaN. */
const parseAmount = (text: string) => (text.trim() ? Number(text.trim().replace(',', '.')) : NaN)

/** The semester today is in, or else the next one to start. */
const semesterFor = (semesters: Semester[], today: string) =>
  semesters.find(({ startsOn, endsOn }) => startsOn <= today && today <= endsOn) ??
  semesters.find(({ startsOn }) => startsOn > today)

function startValues(goal: Goal | undefined, title: string, today: string, semesters: Semester[]) {
  const period = goal?.period
  const measure = goal?.measure
  return {
    title: goal?.title ?? title,
    isMonth: !period || period.kind === 'month',
    month: period?.kind === 'month' ? period.month : today.slice(0, 7),
    semesterId:
      period?.kind === 'semester' ? period.semesterId : (semesterFor(semesters, today)?.id ?? ''),
    isNumber: measure?.kind === 'number',
    target: measure?.kind === 'number' ? String(measure.target) : '',
    current: measure?.kind === 'number' ? String(measure.current) : '0',
    unit: measure?.kind === 'number' ? (measure.unit ?? '') : '',
  }
}

interface GoalFormProps {
  goal?: Goal
  title?: string | undefined
  onDirtyChange: (isDirty: boolean) => void
  onDone: () => void
}

function GoalForm({ goal, title = '', onDirtyChange, onDone }: GoalFormProps) {
  const { timeZone } = useUser()
  const today = todayIn(timeZone)
  const semesters = useSemesters()
  const createGoal = useCreateGoal()
  const updateGoal = useUpdateGoal()
  const deleteGoal = useDeleteGoal()
  const addMilestone = useAddMilestone(goal?.id ?? '')
  const [milestones, setMilestones] = useState<string[]>([])
  // Held here so a milestone typed but not added yet is saved with the goal.
  const [draft, setDraft] = useState('')

  const form = useForm(startValues(goal, title, today, semesters.data ?? []), {
    title: (text) => {
      if (!text.trim()) return 'Give the goal a title.'
      if (text.trim().length > 120) return 'Keep the title to 120 characters or fewer.'
    },
    semesterId: (id, { isMonth }) => (!isMonth && !id ? 'Choose a semester.' : undefined),
    target: (text, { isNumber }) => {
      if (!isNumber) return
      const value = parseAmount(text)
      if (!(value > 0)) return 'Use a number above 0.'
      if (value > 1_000_000_000) return 'Use a number up to 1,000,000,000.'
    },
    current: (text, { isNumber }) =>
      isNumber && !(parseAmount(text) >= 0) ? 'Use 0 or a number above it.' : undefined,
    unit: (text) =>
      text.trim().length > 30 ? 'Keep the unit to 30 characters or fewer.' : undefined,
  })
  const { values } = form

  const change: typeof form.set = (field, value) => {
    form.set(field, value)
    onDirtyChange(true)
  }
  const changeDraft = (text: string) => {
    setDraft(text)
    onDirtyChange(true)
  }

  const save = async () => {
    const period = values.isMonth ? { month: values.month } : { semesterId: values.semesterId }
    const number = values.isNumber && {
      target: parseAmount(values.target),
      current: parseAmount(values.current),
      unit: values.unit.trim() || null,
    }
    const details = { title: values.title.trim(), ...period, ...number }
    if (goal) {
      await updateGoal.mutateAsync({ id: goal.id, ...details })
      if (draft.trim()) await addMilestone.mutateAsync(draft.trim())
      toast.success('Changes saved')
    } else {
      const typed = draft.trim() ? [...milestones, draft.trim()] : milestones
      const body: GoalInput = values.isNumber ? details : { ...details, milestones: typed }
      await createGoal.mutateAsync(body)
      toast.success(`“${details.title}” added`)
    }
    onDone()
  }

  const semesterList = semesters.data ?? []
  const months = monthChoices(today, goal?.period.kind === 'month' ? goal.period.month : undefined)

  return (
    <>
      <form
        id="goal-form"
        noValidate
        onSubmit={form.submit(save)}
        className="flex-1 overflow-y-auto overscroll-contain px-5 py-5"
      >
        <div className="grid gap-5">
          <Field label="Title" error={form.errors.title}>
            {(control) => (
              <Input
                {...control}
                name="title"
                data-autofocus={goal ? undefined : true}
                required
                autoComplete="off"
                value={values.title}
                onChange={(event) => change('title', event.target.value)}
                onBlur={() => form.blur('title')}
              />
            )}
          </Field>
          <fieldset>
            <legend className="text-sm font-semibold">For</legend>
            <div className="mt-1">
              <Choice
                type="radio"
                name="period"
                checked={values.isMonth}
                onChange={() => change('isMonth', true)}
              >
                A month
              </Choice>
              <Choice
                type="radio"
                name="period"
                checked={!values.isMonth}
                onChange={() => {
                  change('isMonth', false)
                  // The semesters may have loaded after the sheet opened.
                  const current = semesterFor(semesters.data ?? [], today)
                  if (!values.semesterId && current) form.set('semesterId', current.id)
                }}
              >
                A semester
              </Choice>
            </div>
          </fieldset>
          {values.isMonth ? (
            <Field label="Month">
              {(control) => (
                <Select
                  {...control}
                  name="month"
                  value={values.month}
                  onChange={(event) => change('month', event.target.value)}
                >
                  {months.map((month) => (
                    <option key={month} value={month}>
                      {monthLabel(month)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          ) : semesterList.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {semesters.isPending
                ? 'Loading your semesters…'
                : 'You haven’t added a semester yet. '}
              {!semesters.isPending && (
                <Link to="/settings#semesters" onClick={onDone} className="text-link">
                  Add one in Settings
                </Link>
              )}
            </p>
          ) : (
            <Field label="Semester" error={form.errors.semesterId}>
              {(control) => (
                <Select
                  {...control}
                  name="semesterId"
                  value={values.semesterId}
                  onChange={(event) => change('semesterId', event.target.value)}
                  onBlur={() => form.blur('semesterId')}
                >
                  {!values.semesterId && <option value="">Choose a semester</option>}
                  {semesterList.map((semester) => (
                    <option key={semester.id} value={semester.id}>
                      {semester.name}, {rangeLabel(semester.startsOn, semester.endsOn)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}
          {goal ? (
            <p className="text-sm text-muted-foreground">
              {values.isNumber ? 'Measured by a number.' : 'Measured by its milestones.'}
            </p>
          ) : (
            <fieldset>
              <legend className="text-sm font-semibold">Measure it by</legend>
              <div className="mt-1">
                <Choice
                  type="radio"
                  name="measure"
                  checked={!values.isNumber}
                  onChange={() => change('isNumber', false)}
                >
                  Milestones to tick off
                </Choice>
                <Choice
                  type="radio"
                  name="measure"
                  checked={values.isNumber}
                  onChange={() => change('isNumber', true)}
                >
                  A number to reach
                </Choice>
              </div>
            </fieldset>
          )}
          {values.isNumber ? (
            <NumberFields form={form} change={change} />
          ) : goal ? (
            <SavedMilestones goal={goal} draft={draft} onDraftChange={changeDraft} />
          ) : (
            <MilestoneList
              draft={draft}
              onDraftChange={changeDraft}
              items={milestones.map((text, index) => ({ id: String(index), title: text }))}
              onAdd={(text) => setMilestones([...milestones, text])}
              onRemove={(id) =>
                setMilestones(milestones.filter((_, index) => String(index) !== id))
              }
            />
          )}
        </div>
      </form>
      <FormSheetFooter
        formId="goal-form"
        failure={form.failure}
        isSubmitting={form.isSubmitting}
        submitLabel={goal ? 'Save changes' : 'Add goal'}
      >
        {goal && (
          <DeleteButton
            name={goal.title}
            noun="goal"
            consequence={
              goal.milestones.length > 0
                ? 'Its milestones go with it. You can’t get them back.'
                : 'You can’t get it back.'
            }
            onDelete={() => deleteGoal.mutateAsync(goal.id)}
            onDeleted={onDone}
          />
        )}
      </FormSheetFooter>
    </>
  )
}

type GoalFormState = ReturnType<typeof useForm<ReturnType<typeof startValues>>>

function NumberFields({ form, change }: { form: GoalFormState; change: GoalFormState['set'] }) {
  const { values } = form
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Target" error={form.errors.target}>
        {(control) => (
          <Input
            {...control}
            name="target"
            inputMode="decimal"
            autoComplete="off"
            required
            value={values.target}
            onChange={(event) => change('target', event.target.value)}
            onBlur={() => form.blur('target')}
          />
        )}
      </Field>
      <Field label="Done so far" error={form.errors.current}>
        {(control) => (
          <Input
            {...control}
            name="current"
            inputMode="decimal"
            autoComplete="off"
            value={values.current}
            onChange={(event) => change('current', event.target.value)}
            onBlur={() => form.blur('current')}
          />
        )}
      </Field>
      <div className="sm:col-span-2">
        <Field
          label="Counted in"
          optional
          hint="Such as books, km or hours."
          error={form.errors.unit}
        >
          {(control) => (
            <Input
              {...control}
              name="unit"
              autoComplete="off"
              value={values.unit}
              onChange={(event) => change('unit', event.target.value)}
              onBlur={() => form.blur('unit')}
            />
          )}
        </Field>
      </div>
    </div>
  )
}

interface MilestoneDraft {
  draft: string
  onDraftChange: (title: string) => void
}

/** Milestones of a goal that exists already: each change is saved straight away. */
function SavedMilestones({ goal, ...draft }: { goal: Goal } & MilestoneDraft) {
  // The list on screen follows the saved goal as it reloads.
  const goals = useGoals()
  const saved = goals.data?.find(({ id }) => id === goal.id) ?? goal
  const addMilestone = useAddMilestone(goal.id)
  const updateMilestone = useUpdateMilestone(goal.id)
  const deleteMilestone = useDeleteMilestone(goal.id)
  const onError = (error: Error) =>
    toast.error('That milestone wasn’t saved', { description: errorMessage(error) })

  return (
    <MilestoneList
      {...draft}
      items={saved.milestones}
      onAdd={(title) => addMilestone.mutate(title, { onError })}
      onToggle={(id, isCompleted) => updateMilestone.mutate({ id, isCompleted }, { onError })}
      onRemove={(id) => deleteMilestone.mutate(id, { onError })}
    />
  )
}

function MilestoneList({
  draft,
  onDraftChange,
  items,
  onAdd,
  onToggle,
  onRemove,
}: MilestoneDraft & {
  items: { id: string; title: string; isCompleted?: boolean }[]
  onAdd: (title: string) => void
  onToggle?: (id: string, isCompleted: boolean) => void
  onRemove: (id: string) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const add = () => {
    input.current?.focus()
    if (!draft.trim()) return
    onAdd(draft.trim())
    onDraftChange('')
  }

  return (
    <fieldset>
      <legend className="text-sm font-semibold">Milestones</legend>
      <ul className="mt-1 mb-2 empty:hidden">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-1">
            {onToggle && (
              <div className="-ml-2.5">
                <TickBox
                  label={`Mark “${item.title}” as done`}
                  checked={item.isCompleted ?? false}
                  onChange={() => onToggle(item.id, !item.isCompleted)}
                />
              </div>
            )}
            <span
              className={`min-w-0 flex-1 break-words ${item.isCompleted ? 'text-muted-foreground line-through' : ''}`}
            >
              {item.title}
            </span>
            <IconButton
              label={`Remove “${item.title}”`}
              className="text-muted-foreground"
              onClick={() => onRemove(item.id)}
            >
              <XIcon aria-hidden />
            </IconButton>
          </li>
        ))}
      </ul>
      {items.length < MAX_MILESTONES && (
        <Field
          label="Add a milestone"
          hint={
            items.length === 0 ? 'The steps on the way, such as “Draft the report”.' : undefined
          }
        >
          {(control) => (
            <div className="flex gap-2">
              <Input
                {...control}
                ref={input}
                maxLength={200}
                autoComplete="off"
                value={draft}
                onChange={(event) => onDraftChange(event.target.value)}
                onKeyDown={(event) => {
                  // Enter adds the milestone instead of saving the whole goal.
                  if (event.key !== 'Enter') return
                  event.preventDefault()
                  add()
                }}
              />
              <Button variant="outline" onClick={add}>
                <PlusIcon aria-hidden weight="bold" />
                Add
              </Button>
            </div>
          )}
        </Field>
      )}
    </fieldset>
  )
}
