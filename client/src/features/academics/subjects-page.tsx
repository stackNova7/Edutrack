import { CaretLeftIcon, CaretRightIcon, PlusIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { DeleteButton } from '@/components/delete-button'
import { FormSheet, FormSheetFooter } from '@/components/form-sheet'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Card, EmptyState, LoadError, LoadingRows } from '@/components/ui/status'
import { useCreateSubject, useDeleteSubject, useSubjects, useUpdateSubject } from '@/lib/queries'
import type { Subject } from '@/lib/types'
import { useForm } from '@/lib/use-form'
import { useFormSheet } from '@/lib/use-form-sheet'

export function SubjectsPage() {
  const subjects = useSubjects()
  const sheet = useFormSheet<Subject | null>()
  const isEditing = Boolean(sheet.opened?.value)
  const addSubject = (
    <Button variant="outline" onClick={() => sheet.open(null)}>
      <PlusIcon aria-hidden weight="bold" />
      Add a subject
    </Button>
  )

  return (
    <>
      <title>Subjects · EduTrack</title>
      <Link
        to="/academics"
        className="-ml-1 flex min-h-11 w-fit items-center gap-1 rounded-sm pr-2 font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground"
      >
        <CaretLeftIcon aria-hidden weight="bold" className="size-4" />
        Academics
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h1 className="text-3xl md:text-4xl">Subjects</h1>
        {!!subjects.data?.length && addSubject}
      </div>

      <Card aria-label="Your subjects" className="mt-5 overflow-clip">
        {subjects.isPending ? (
          <LoadingRows label="Loading your subjects" />
        ) : !subjects.data ? (
          <LoadError
            title="Your subjects didn’t load"
            error={subjects.error}
            onRetry={() => void subjects.refetch()}
          />
        ) : subjects.data.length === 0 ? (
          <EmptyState title="No subjects yet. Add the ones you take, and you can sort coursework by them.">
            {addSubject}
          </EmptyState>
        ) : (
          <ul className="divide-y">
            {subjects.data.map((subject) => (
              <SubjectRow key={subject.id} subject={subject} onEdit={() => sheet.open(subject)} />
            ))}
          </ul>
        )}
      </Card>

      <FormSheet
        sheet={sheet}
        title={isEditing ? 'Edit subject' : 'New subject'}
        discardTitle={isEditing ? 'Close without saving?' : 'Close without adding this subject?'}
        discardLabel={isEditing ? 'Discard changes' : 'Discard subject'}
      >
        {(subject) => (
          <SubjectForm subject={subject} onDirtyChange={sheet.setIsDirty} onDone={sheet.close} />
        )}
      </FormSheet>
    </>
  )
}

/** One subject: its name leads to its coursework, and Edit opens the sheet. */
function SubjectRow({ subject, onEdit }: { subject: Subject; onEdit: () => void }) {
  const { openItemCount: open } = subject
  const details = [subject.courseLabel, subject.semester].filter(Boolean)
  return (
    <li className="relative flex items-center gap-3 py-3 pr-4 pl-5 transition-colors duration-150 hover:bg-secondary/60 sm:pr-5">
      <div className="min-w-0 flex-1">
        <Link
          to={`/academics?subject=${subject.id}`}
          className="block font-medium break-words after:absolute after:inset-0"
        >
          {subject.name}
          <span className="sr-only">: see its coursework</span>
        </Link>
        <ul className="mt-0.5 flex flex-wrap gap-x-4 text-sm text-muted-foreground">
          <li className="tabular-nums">{open === 0 ? 'Nothing open' : `${open} open`}</li>
          {details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      </div>
      <Button variant="outline" size="small" className="relative z-10" onClick={onEdit}>
        Edit<span className="sr-only"> {subject.name}</span>
      </Button>
      <CaretRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    </li>
  )
}

interface SubjectFormProps {
  subject: Subject | null
  onDirtyChange: (isDirty: boolean) => void
  onDone: () => void
}

function SubjectForm({ subject, onDirtyChange, onDone }: SubjectFormProps) {
  const createSubject = useCreateSubject()
  const updateSubject = useUpdateSubject()
  const deleteSubject = useDeleteSubject()
  const form = useForm(
    {
      name: subject?.name ?? '',
      courseLabel: subject?.courseLabel ?? '',
      semester: subject?.semester ?? '',
    },
    {
      name: (name) => {
        if (!name.trim()) return 'Name the subject.'
        if (name.trim().length > 80) return 'Keep the name to 80 characters or fewer.'
      },
      courseLabel: (text) =>
        text.trim().length > 80 ? 'Keep the course to 80 characters or fewer.' : undefined,
      semester: (text) =>
        text.trim().length > 40 ? 'Keep the semester to 40 characters or fewer.' : undefined,
    },
  )
  type Name = keyof typeof form.values
  const input = (name: Name) => ({
    name,
    autoComplete: 'off',
    value: form.values[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      form.set(name, event.target.value)
      onDirtyChange(true)
    },
    onBlur: () => form.blur(name),
  })

  return (
    <>
      <form
        id="subject-form"
        noValidate
        onSubmit={form.submit(async (values) => {
          const body = {
            name: values.name.trim(),
            courseLabel: values.courseLabel.trim() || null,
            semester: values.semester.trim() || null,
          }
          if (subject) await updateSubject.mutateAsync({ id: subject.id, ...body })
          else await createSubject.mutateAsync(body)
          toast.success(subject ? 'Changes saved' : `“${body.name}” added`)
          onDone()
        })}
        className="grid flex-1 content-start gap-5 overflow-y-auto overscroll-contain px-5 py-5"
      >
        <Field label="Name" error={form.errors.name}>
          {(control) => (
            <Input
              {...control}
              {...input('name')}
              data-autofocus={subject ? undefined : true}
              required
            />
          )}
        </Field>
        <Field
          label="Course"
          optional
          hint="For example, BSc Computer Science."
          error={form.errors.courseLabel}
        >
          {(control) => <Input {...control} {...input('courseLabel')} />}
        </Field>
        <Field
          label="Semester"
          optional
          hint="For example, Semester 5."
          error={form.errors.semester}
        >
          {(control) => <Input {...control} {...input('semester')} />}
        </Field>
      </form>
      <FormSheetFooter
        formId="subject-form"
        failure={form.failure}
        isSubmitting={form.isSubmitting}
        submitLabel={subject ? 'Save changes' : 'Add subject'}
      >
        {subject && (
          <DeleteButton
            name={subject.name}
            noun="subject"
            consequence="Its coursework stays, without a subject."
            onDelete={() => deleteSubject.mutateAsync(subject.id)}
            onDeleted={onDone}
          />
        )}
      </FormSheetFooter>
    </>
  )
}
