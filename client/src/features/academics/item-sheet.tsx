import { type ReactNode, useMemo } from 'react'
import { toast } from 'sonner'
import { DeleteButton } from '@/components/delete-button'
import { FormSheet, FormSheetFooter } from '@/components/form-sheet'
import { Field } from '@/components/ui/field'
import { Input, Select, Textarea } from '@/components/ui/input'
import { momentLabel, todayIn } from '@/lib/dates'
import {
  useCreateAcademicItem,
  useDeleteAcademicItem,
  useSubjects,
  useUpdateAcademicItem,
  useUser,
} from '@/lib/queries'
import type { AcademicItem, AcademicLink, AcademicStatus, AcademicType } from '@/lib/types'
import { useForm } from '@/lib/use-form'
import { useFormSheet } from '@/lib/use-form-sheet'
import { ItemSheetContext, type ItemStart } from './item-sheet-context'
import { statusesFor, TYPE_LABELS, TYPES } from './labels'
import { LinksField } from './links-field'
import { toWebAddress } from './web-address'

/** Gives every screen inside it the sheet for adding and editing coursework. */
export function ItemSheetProvider({ children }: { children: ReactNode }) {
  const sheet = useFormSheet<{ item: AcademicItem | null; start?: ItemStart | undefined }>()
  const { open, close, setIsDirty } = sheet
  const editing = sheet.opened?.value.item
  const actions = useMemo(
    () => ({
      addItem: (start?: ItemStart) => open({ item: null, start }),
      editItem: (item: AcademicItem) => open({ item }),
    }),
    [open],
  )

  return (
    <ItemSheetContext value={actions}>
      {children}
      <FormSheet
        sheet={sheet}
        title={editing ? `Edit ${TYPE_LABELS[editing.type].toLowerCase()}` : 'New coursework'}
        discardTitle={editing ? 'Close without saving?' : 'Close without adding this?'}
        discardLabel={editing ? 'Discard changes' : 'Discard it'}
      >
        {({ item, start }) => (
          <ItemForm item={item} start={start} onDirtyChange={setIsDirty} onDone={close} />
        )}
      </FormSheet>
    </ItemSheetContext>
  )
}

interface ItemFormProps {
  item: AcademicItem | null
  start: ItemStart | undefined
  onDirtyChange: (isDirty: boolean) => void
  onDone: () => void
}

function ItemForm({ item, start, onDirtyChange, onDone }: ItemFormProps) {
  const { timeZone } = useUser()
  const subjects = useSubjects()
  const createItem = useCreateAcademicItem()
  const updateItem = useUpdateAcademicItem()
  const deleteItem = useDeleteAcademicItem()

  const form = useForm(
    {
      title: item?.title ?? start?.title ?? '',
      type: item?.type ?? ('assignment' as AcademicType),
      subjectId: item?.subjectId ?? start?.subjectId ?? '',
      date: item?.due?.date ?? start?.date ?? '',
      time: item?.due?.time ?? '',
      status: item?.status ?? ('todo' as AcademicStatus),
      instructions: item?.instructions ?? '',
      links: (item?.links ?? []).map(({ title, url }): AcademicLink => ({ title, url })),
      linkUrl: '',
      linkTitle: '',
      notes: item?.notes ?? '',
    },
    {
      title: (title) => {
        if (!title.trim()) return 'Give it a title.'
        if (title.trim().length > 200) return 'Keep the title to 200 characters or fewer.'
      },
      date: (date, { time }) =>
        !date && time ? 'Pick a date to go with the time, or clear the time.' : undefined,
      instructions: (text) =>
        text.trim().length > 5000 ? 'Keep instructions to 5,000 characters or fewer.' : undefined,
      linkUrl: (url, { linkTitle }) => {
        if (!url.trim()) return linkTitle.trim() ? 'Add the address this name is for.' : undefined
        const address = toWebAddress(url)
        if (!address) return 'Use a web address, such as classroom.google.com.'
        if (address.length > 2000) return 'Keep addresses to 2,000 characters or fewer.'
      },
      linkTitle: (title) =>
        title.trim().length > 120 ? 'Keep the name to 120 characters or fewer.' : undefined,
      notes: (text) =>
        text.trim().length > 10_000 ? 'Keep notes to 10,000 characters or fewer.' : undefined,
    },
  )
  const { values, errors } = form

  const change: typeof form.set = (name, value) => {
    form.set(name, value)
    onDirtyChange(true)
  }

  /** The links, with one that was typed but not added yet. */
  const linksWithDraft = ({ links, linkUrl, linkTitle }: typeof values) => {
    const url = toWebAddress(linkUrl)
    return url ? [...links, { title: linkTitle.trim() || null, url }] : links
  }

  const save = async (typed: typeof values) => {
    const input = {
      type: typed.type,
      title: typed.title.trim(),
      subjectId: typed.subjectId || null,
      instructions: typed.instructions.trim() || null,
      notes: typed.notes.trim() || null,
      status: typed.status,
      due: typed.date
        ? { date: typed.date, ...(typed.time && { time: typed.time.slice(0, 5) }) }
        : null,
      links: linksWithDraft(typed),
    }
    if (item) await updateItem.mutateAsync({ id: item.id, ...input })
    else await createItem.mutateAsync(input)
    toast.success(item ? 'Changes saved' : `“${input.title}” added`)
    onDone()
  }

  const noun = TYPE_LABELS[values.type].toLowerCase()

  return (
    <>
      <form
        id="item-form"
        noValidate
        onSubmit={form.submit(save)}
        className="grid flex-1 content-start gap-5 overflow-y-auto overscroll-contain px-5 py-5"
      >
        <Field label="Title" error={errors.title}>
          {(control) => (
            <Input
              {...control}
              name="title"
              data-autofocus={item ? undefined : true}
              required
              autoComplete="off"
              value={values.title}
              onChange={(event) => change('title', event.target.value)}
              onBlur={() => form.blur('title')}
            />
          )}
        </Field>
        <Field label="Type">
          {(control) => (
            <Select
              {...control}
              name="type"
              value={values.type}
              onChange={(event) => {
                const type = event.target.value as AcademicType
                change('type', type)
                // An exam can't be handed in; having sat it is the same step.
                if (type === 'exam' && values.status === 'submitted') change('status', 'completed')
              }}
            >
              {TYPES.map((type) => (
                <option key={type} value={type}>
                  {TYPE_LABELS[type]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field
          label="Subject"
          hint={
            subjects.data?.length === 0
              ? 'You can add your subjects under Academics, Subjects.'
              : undefined
          }
          error={errors.subjectId ?? (subjects.isError ? 'Your subjects didn’t load.' : undefined)}
        >
          {(control) => (
            <Select
              {...control}
              name="subjectId"
              value={values.subjectId}
              onChange={(event) => change('subjectId', event.target.value)}
            >
              <option value="">No subject</option>
              {/* Until the list loads, the item's own subject is still there to keep. */}
              {(subjects.data ?? (item?.subject ? [item.subject] : [])).map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="grid grid-cols-[3fr_2fr] items-start gap-3">
          <Field
            label={values.type === 'exam' ? 'Exam date' : 'Due date'}
            optional
            error={errors.date}
          >
            {(control) => (
              <Input
                {...control}
                name="date"
                type="date"
                value={values.date}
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
                value={values.time}
                onChange={(event) => change('time', event.target.value)}
              />
            )}
          </Field>
        </div>
        {item && (
          <Field
            label="Status"
            error={errors.status}
            hint={values.status === item.status ? history(item, timeZone) : undefined}
          >
            {(control) => (
              <Select
                {...control}
                name="status"
                value={values.status}
                onChange={(event) => change('status', event.target.value as AcademicStatus)}
              >
                {statusesFor(values.type).map(({ status, label }) => (
                  <option key={status} value={status}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <Field label="Instructions" optional error={errors.instructions}>
          {(control) => (
            <Textarea
              {...control}
              name="instructions"
              value={values.instructions}
              onChange={(event) => change('instructions', event.target.value)}
              onBlur={() => form.blur('instructions')}
            />
          )}
        </Field>
        <LinksField
          links={values.links}
          draft={values}
          errors={errors}
          onDraftChange={change}
          onBlur={form.blur}
          onAdd={() => {
            if (!values.linkUrl.trim()) {
              form.fail('linkUrl', 'Paste or type the address first.')
              return false
            }
            if (!form.check('linkUrl', 'linkTitle')) return false
            change('links', linksWithDraft(values))
            form.set('linkUrl', '')
            form.set('linkTitle', '')
            return true
          }}
          onRemove={(index) =>
            change(
              'links',
              values.links.filter((_, other) => other !== index),
            )
          }
        />
        <Field label="My notes" optional error={errors.notes}>
          {(control) => (
            <Textarea
              {...control}
              name="notes"
              value={values.notes}
              onChange={(event) => change('notes', event.target.value)}
              onBlur={() => form.blur('notes')}
            />
          )}
        </Field>
      </form>
      <FormSheetFooter
        formId="item-form"
        failure={form.failure}
        isSubmitting={form.isSubmitting}
        submitLabel={item ? 'Save changes' : `Add ${noun}`}
      >
        {item && (
          <DeleteButton
            name={item.title}
            noun={TYPE_LABELS[item.type].toLowerCase()}
            consequence={
              item.notes || item.links.length > 0
                ? 'Its notes and links go too. You can’t get them back.'
                : 'You can’t get it back.'
            }
            onDelete={() => deleteItem.mutateAsync(item.id)}
            onDeleted={onDone}
          />
        )}
      </FormSheetFooter>
    </>
  )
}

/** When it was handed in and completed, for the line under the status. */
function history({ submittedAt, completedAt }: AcademicItem, timeZone: string) {
  const today = todayIn(timeZone)
  const steps = [
    submittedAt && `Handed in: ${momentLabel(submittedAt, timeZone, today)}.`,
    completedAt && `Completed: ${momentLabel(completedAt, timeZone, today)}.`,
  ]
  return steps.filter(Boolean).join(' ') || undefined
}
