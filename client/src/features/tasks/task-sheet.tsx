import { PlusIcon, TrashIcon, XIcon } from '@phosphor-icons/react'
import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Sheet } from '@/components/ui/dialog'
import { Field, FieldError } from '@/components/ui/field'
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
} from '@/lib/queries'
import type { Task, TaskInput, TaskPriority, TaskStatus } from '@/lib/types'
import { useForm } from '@/lib/use-form'
import { useLeaveWarning } from '@/lib/use-leave-warning'
import { PRIORITIES, PRIORITY_LABELS, STATUS_LABELS } from './labels'
import { TaskSheetContext } from './task-sheet-context'
import { TickBox } from './task-row'

const MAX_SUBTASKS = 50

type Opened = { key: number; task: Task | null; categoryId?: string | undefined }

/** Gives every screen inside it the sheet for adding and editing tasks. */
export function TaskSheetProvider({ children }: { children: ReactNode }) {
  const [opened, setOpened] = useState<Opened>()
  const [isOpen, setIsOpen] = useState(false)
  const [isDirty, setIsDirty] = useState(false)
  const [isAsking, setIsAsking] = useState(false)
  useLeaveWarning(isOpen && isDirty)

  const open = useCallback((next: Omit<Opened, 'key'>) => {
    // Messages from before would cover the sheet on a phone.
    toast.dismiss()
    // A new key starts the form afresh, even for the same task.
    setOpened((last) => ({ ...next, key: (last?.key ?? 0) + 1 }))
    setIsDirty(false)
    setIsOpen(true)
  }, [])
  const actions = useMemo(
    () => ({
      addTask: (categoryId?: string) => open({ task: null, categoryId }),
      editTask: (task: Task) => open({ task }),
    }),
    [open],
  )
  const close = () => setIsOpen(false)

  return (
    <TaskSheetContext value={actions}>
      {children}
      <Sheet
        open={isOpen}
        onOpenChange={(next) => {
          if (!next && isDirty) setIsAsking(true)
          else setIsOpen(next)
        }}
        title={opened?.task ? 'Edit task' : 'New task'}
      >
        {opened && (
          <TaskForm
            key={opened.key}
            task={opened.task}
            categoryId={opened.categoryId}
            onDirtyChange={setIsDirty}
            onDone={close}
          />
        )}
      </Sheet>
      <ConfirmDialog
        open={isAsking}
        onOpenChange={setIsAsking}
        title={opened?.task ? 'Close without saving?' : 'Close without adding this task?'}
        description="What you typed here will be lost."
        cancelLabel="Keep editing"
        confirmLabel={opened?.task ? 'Discard changes' : 'Discard task'}
        onConfirm={close}
      />
    </TaskSheetContext>
  )
}

interface TaskFormProps {
  task: Task | null
  categoryId: string | undefined
  onDirtyChange: (isDirty: boolean) => void
  onDone: () => void
}

function TaskForm({ task, categoryId, onDirtyChange, onDone }: TaskFormProps) {
  const categories = useCategories()
  const createTask = useCreateTask()
  const updateTask = useUpdateTask()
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
      title: task?.title ?? '',
      date: task?.due?.date ?? '',
      time: task?.due?.time ?? '',
      priority: task?.priority ?? ('medium' as TaskPriority),
      categoryId: task?.categoryId ?? categoryId ?? '',
      status: task?.status ?? ('todo' as TaskStatus),
      description: task?.description ?? '',
    },
    {
      title: (title) => {
        if (!title.trim()) return 'Give the task a title.'
        if (title.trim().length > 200) return 'Keep the title to 200 characters or fewer.'
      },
      date: (date, { time }) =>
        !date && time ? 'Pick a date to go with the time, or clear the time.' : undefined,
      description: (text) =>
        text.trim().length > 5000 ? 'Keep notes to 5,000 characters or fewer.' : undefined,
    },
  )

  const change: typeof form.set = (name, value) => {
    form.set(name, value)
    onDirtyChange(true)
  }

  const save = async (values: typeof form.values) => {
    const input: TaskInput = {
      title: values.title.trim(),
      description: values.description.trim() || null,
      status: values.status,
      priority: values.priority,
      categoryId: values.categoryId || null,
      due: values.date
        ? { date: values.date, ...(values.time && { time: values.time.slice(0, 5) }) }
        : null,
    }
    const draft = subtaskDraft.trim()
    if (task) {
      await updateTask.mutateAsync({ id: task.id, ...input })
      if (draft) await addSubtask.mutateAsync(draft)
    } else {
      const subtasks = draft ? [...newSubtasks, draft] : newSubtasks
      await createTask.mutateAsync({ ...input, subtasks: subtasks.map((title) => ({ title })) })
    }
    toast.success(task ? 'Changes saved' : `“${input.title}” added`)
    onDone()
  }

  return (
    <>
      <form
        id="task-form"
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
          {task && (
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
          <SavedSubtasks task={task} draft={subtaskDraft} onDraftChange={changeSubtaskDraft} />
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
      <footer className="grid gap-3 border-t px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {form.failure && <FieldError>{form.failure}</FieldError>}
        <div className="flex items-center justify-between gap-3">
          {task ? <DeleteTask task={task} onDeleted={onDone} /> : <span />}
          <Button type="submit" form="task-form" aria-disabled={form.isSubmitting}>
            {form.isSubmitting ? 'Saving…' : task ? 'Save changes' : 'Add task'}
          </Button>
        </div>
      </footer>
    </>
  )
}

function DeleteTask({ task, onDeleted }: { task: Task; onDeleted: () => void }) {
  const deleteTask = useDeleteTask()
  const [isAsking, setIsAsking] = useState(false)
  return (
    <>
      <Button variant="danger" onClick={() => setIsAsking(true)}>
        <TrashIcon aria-hidden />
        Delete
      </Button>
      <ConfirmDialog
        open={isAsking}
        onOpenChange={setIsAsking}
        title={`Delete “${task.title}”?`}
        description={
          task.subtasks.length > 0
            ? 'Its subtasks go too. You can’t get them back.'
            : 'You can’t get it back.'
        }
        cancelLabel="Keep task"
        confirmLabel="Delete task"
        onConfirm={() =>
          deleteTask.mutate(task.id, {
            onSuccess: () => {
              toast.success('Task deleted')
              onDeleted()
            },
            onError: (error) =>
              toast.error('The task wasn’t deleted', { description: errorMessage(error) }),
          })
        }
      />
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
