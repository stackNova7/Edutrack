import { ArchiveIcon, ArrowUUpLeftIcon, PlusIcon, XIcon } from '@phosphor-icons/react'
import { type ReactNode, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { DeleteButton } from '@/components/delete-button'
import { FormSheet, FormSheetFooter } from '@/components/form-sheet'
import { TickBox } from '@/components/tick-box'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { IconButton } from '@/components/ui/icon-button'
import { Input, Select, Textarea } from '@/components/ui/input'
import { errorMessage } from '@/lib/api'
import {
  useAddSubtask,
  useCategories,
  useCreateTask,
  useDeleteSubtask,
  useDeleteTask,
  useTask,
  useUpdateSubtask,
  useUpdateTask,
  useUser,
} from '@/lib/queries'
import type { Task, TaskInput, TaskPriority, TaskStatus } from '@/lib/types'
import { TaskTime } from '@/features/time/task-time'
import { useForm } from '@/lib/use-form'
import { useFormSheet } from '@/lib/use-form-sheet'
import { PRIORITIES, PRIORITY_LABELS, STATUS_LABELS } from './labels'
import { draftOf, repeatOf, repeatProblem } from './repeat'
import { RepeatFields } from './repeat-fields'
import { TaskSheetContext, type TaskStart } from './task-sheet-context'
import { useArchiveTask } from './use-archive-task'
import { useNextTaskNote } from './use-task-status'

const MAX_SUBTASKS = 50

/** Gives every screen inside it the sheet for adding and editing tasks. */
export function TaskSheetProvider({ children }: { children: ReactNode }) {
  const sheet = useFormSheet<{ task: Task | null; start?: TaskStart | undefined }>()
  const { open, close, setIsDirty } = sheet
  const isEditing = Boolean(sheet.opened?.value.task)
  const actions = useMemo(
    () => ({
      addTask: (start?: TaskStart) => open({ task: null, start }),
      editTask: (task: Task) => open({ task }),
    }),
    [open],
  )

  return (
    <TaskSheetContext value={actions}>
      {children}
      <FormSheet
        sheet={sheet}
        title={isEditing ? 'Edit task' : 'New task'}
        discardTitle={isEditing ? 'Close without saving?' : 'Close without adding this task?'}
        discardLabel={isEditing ? 'Discard changes' : 'Discard task'}
      >
        {({ task, start }) => (
          <TaskForm task={task} start={start} onDirtyChange={setIsDirty} onDone={close} />
        )}
      </FormSheet>
    </TaskSheetContext>
  )
}

interface TaskFormProps {
  task: Task | null
  start: TaskStart | undefined
  onDirtyChange: (isDirty: boolean) => void
  onDone: () => void
}

function TaskForm({ task, start, onDirtyChange, onDone }: TaskFormProps) {
  const { weekStartsOn } = useUser().preferences
  const nextNote = useNextTaskNote()
  // A finished task has passed its repeat on to the next one.
  const canRepeat = task?.status !== 'completed'
  const categories = useCategories()
  const createTask = useCreateTask()
  const updateTask = useUpdateTask()
  const deleteTask = useDeleteTask()
  const { saveArchived } = useArchiveTask()
  const addSubtask = useAddSubtask(task?.id ?? '')
  const [newSubtasks, setNewSubtasks] = useState<string[]>([])
  // Held here so a subtask that was typed but not added yet is saved with the task.
  const [subtaskDraft, setSubtaskDraft] = useState('')
  const changeSubtaskDraft = (title: string) => {
    setSubtaskDraft(title)
    if (title) onDirtyChange(true)
  }

  const form = useForm(
    {
      title: task?.title ?? start?.title ?? '',
      date: task?.due?.date ?? start?.date ?? '',
      time: task?.due?.time ?? '',
      repeat: draftOf(canRepeat ? task?.repeat : null),
      priority: task?.priority ?? ('medium' as TaskPriority),
      categoryId: task?.categoryId ?? start?.categoryId ?? '',
      status: task?.status ?? start?.status ?? ('todo' as TaskStatus),
      description: task?.description ?? '',
    },
    {
      title: (title) => {
        if (!title.trim()) return 'Give the task a title.'
        if (title.trim().length > 200) return 'Keep the title to 200 characters or fewer.'
      },
      date: (date, { time, repeat }) => {
        if (date) return
        if (repeat.every !== 'never') {
          return 'Pick a due date, so it’s clear when the next one is due.'
        }
        if (time) return 'Pick a date to go with the time, or clear the time.'
      },
      repeat: (repeat, { date }) => repeatProblem(repeat, date),
      description: (text) =>
        text.trim().length > 5000 ? 'Keep notes to 5,000 characters or fewer.' : undefined,
    },
  )

  const change: typeof form.set = (name, value) => {
    form.set(name, value)
    onDirtyChange(true)
  }

  /** Archiving saves what was typed too. */
  const save = async (values: typeof form.values, archived = task?.archived) => {
    const input: TaskInput = {
      title: values.title.trim(),
      description: values.description.trim() || null,
      status: values.status,
      priority: values.priority,
      categoryId: values.categoryId || null,
      due: values.date
        ? { date: values.date, ...(values.time && { time: values.time.slice(0, 5) }) }
        : null,
      ...(canRepeat && { repeat: repeatOf(values.repeat, values.date) }),
    }
    const draft = subtaskDraft.trim()
    if (!task) {
      const subtasks = draft ? [...newSubtasks, draft] : newSubtasks
      await createTask.mutateAsync({ ...input, subtasks: subtasks.map((title) => ({ title })) })
      toast.success(`“${input.title}” added`)
    } else {
      if (draft) await addSubtask.mutateAsync(draft)
      setSubtaskDraft('')
      if (archived !== undefined && archived !== task.archived) {
        await saveArchived(task, archived, input)
      } else {
        const { next } = await updateTask.mutateAsync({ id: task.id, ...input })
        toast.success('Changes saved', { description: nextNote(next) })
      }
    }
    onDone()
  }

  return (
    <>
      <form
        id="task-form"
        noValidate
        onSubmit={form.submit((values) => save(values))}
        className="flex-1 overflow-y-auto overscroll-contain px-5 py-5"
      >
        <div className="grid gap-5">
          <Field label="Title" error={form.errors.title}>
            {(control) => (
              <Input
                {...control}
                name="title"
                data-autofocus={task ? undefined : true}
                required
                autoComplete="off"
                value={form.values.title}
                onChange={(event) => change('title', event.target.value)}
                onBlur={() => form.blur('title')}
              />
            )}
          </Field>
          <div className="grid grid-cols-[3fr_2fr] items-start gap-3">
            <Field label="Due date" optional error={form.errors.date}>
              {(control) => (
                <Input
                  {...control}
                  name="date"
                  type="date"
                  value={form.values.date}
                  onChange={(event) => change('date', event.target.value)}
                />
              )}
            </Field>
            <Field label="Time" optional>
              {(control) => (
                <Input
                  {...control}
                  name="time"
                  type="time"
                  value={form.values.time}
                  onChange={(event) => change('time', event.target.value)}
                />
              )}
            </Field>
          </div>
          {canRepeat && (
            <RepeatFields
              value={form.values.repeat}
              dueDate={form.values.date}
              error={form.errors.repeat}
              weekStartsOn={weekStartsOn}
              onChange={(repeat) => {
                change('repeat', repeat)
                // The date may have been asked for only because the task repeated.
                if (repeat.every === 'never') change('date', form.values.date)
              }}
            />
          )}
          <Field label="Priority">
            {(control) => (
              <Select
                {...control}
                name="priority"
                value={form.values.priority}
                onChange={(event) => change('priority', event.target.value as TaskPriority)}
              >
                {PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {PRIORITY_LABELS[priority]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field
            label="Category"
            error={categories.isError ? 'Your categories didn’t load.' : undefined}
          >
            {(control) => (
              <Select
                {...control}
                name="categoryId"
                value={form.values.categoryId}
                onChange={(event) => change('categoryId', event.target.value)}
              >
                <option value="">No category</option>
                {/* Until the list loads, the task's own category is still there to keep. */}
                {(categories.data ?? (task?.category ? [task.category] : [])).map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {(task || start?.status) && (
            <Field label="Status">
              {(control) => (
                <Select
                  {...control}
                  name="status"
                  value={form.values.status}
                  onChange={(event) => change('status', event.target.value as TaskStatus)}
                >
                  {(Object.keys(STATUS_LABELS) as TaskStatus[]).map((status) => (
                    <option key={status} value={status}>
                      {STATUS_LABELS[status]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}
          <Field label="Notes" optional error={form.errors.description}>
            {(control) => (
              <Textarea
                {...control}
                name="description"
                value={form.values.description}
                onChange={(event) => change('description', event.target.value)}
                onBlur={() => form.blur('description')}
              />
            )}
          </Field>
        </div>
        {task ? (
          <>
            <SavedSubtasks task={task} draft={subtaskDraft} onDraftChange={changeSubtaskDraft} />
            <TaskTime task={task} />
          </>
        ) : (
          <Subtasks
            draft={subtaskDraft}
            onDraftChange={changeSubtaskDraft}
            items={newSubtasks.map((title, index) => ({ id: String(index), title }))}
            onAdd={(title) => {
              setNewSubtasks([...newSubtasks, title])
              onDirtyChange(true)
            }}
            onRemove={(id) =>
              setNewSubtasks(newSubtasks.filter((_, index) => String(index) !== id))
            }
          />
        )}
      </form>
      <FormSheetFooter
        formId="task-form"
        failure={form.failure}
        isSubmitting={form.isSubmitting}
        submitLabel={task ? 'Save changes' : 'Add task'}
      >
        {task && (
          <div className="flex gap-2">
            <DeleteButton
              isCompact
              name={task.title}
              noun="task"
              consequence={[
                canRepeat && task.repeat && 'It stops repeating.',
                task.subtasks.length > 0
                  ? 'Its subtasks go too. You can’t get them back.'
                  : 'You can’t get it back.',
              ]
                .filter(Boolean)
                .join(' ')}
              onDelete={() => deleteTask.mutateAsync(task.id)}
              onDeleted={onDone}
            />
            <Button
              variant="outline"
              form="task-form"
              aria-disabled={form.isSubmitting}
              onClick={(event) => {
                const element = event.currentTarget.form
                if (element) void form.send((values) => save(values, !task.archived), element)
              }}
            >
              {task.archived ? <ArrowUUpLeftIcon aria-hidden /> : <ArchiveIcon aria-hidden />}
              <span className="max-sm:sr-only">{task.archived ? 'Restore' : 'Archive'}</span>
            </Button>
          </div>
        )}
      </FormSheetFooter>
    </>
  )
}

interface SubtaskDraft {
  draft: string
  onDraftChange: (title: string) => void
}

/** Subtasks of a task that exists already: each change is saved straight away. */
function SavedSubtasks({ task, ...draft }: { task: Task } & SubtaskDraft) {
  const { data } = useTask(task)
  const addSubtask = useAddSubtask(task.id)
  const updateSubtask = useUpdateSubtask(task.id)
  const deleteSubtask = useDeleteSubtask(task.id)
  const onError = (error: Error) =>
    toast.error('That subtask wasn’t saved', { description: errorMessage(error) })

  return (
    <Subtasks
      {...draft}
      items={data.subtasks}
      onAdd={(title) => addSubtask.mutate(title, { onError })}
      onToggle={(id, isCompleted) => updateSubtask.mutate({ id, isCompleted }, { onError })}
      onRemove={(id) => deleteSubtask.mutate(id, { onError })}
    />
  )
}

function Subtasks({
  draft,
  onDraftChange,
  items,
  onAdd,
  onToggle,
  onRemove,
}: SubtaskDraft & {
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
    <fieldset className="mt-6 border-t pt-5">
      <legend className="sr-only">Subtasks</legend>
      <ul className="mb-2 empty:hidden">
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
      {items.length < MAX_SUBTASKS && (
        <Field label="Add a subtask">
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
                  // Enter adds the subtask instead of saving the whole task.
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
