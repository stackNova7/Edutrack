import { PlusIcon } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { DeleteButton } from '@/components/delete-button'
import { FormSheet, FormSheetFooter } from '@/components/form-sheet'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { EmptyState, LoadError, LoadingRows } from '@/components/ui/status'
import { daysBetween, isDate, rangeLabel } from '@/lib/dates'
import {
  useCreateSemester,
  useDeleteSemester,
  useSemesters,
  useUpdateSemester,
} from '@/lib/queries'
import type { Semester } from '@/lib/types'
import { useForm } from '@/lib/use-form'
import { useFormSheet } from '@/lib/use-form-sheet'

const goalCount = (count: number) =>
  count === 0 ? 'No goals' : `${count} ${count === 1 ? 'goal' : 'goals'}`

/** The semesters goals can be set for, named and dated once. */
export function SemestersEditor() {
  const semesters = useSemesters()
  const sheet = useFormSheet<Semester | null>()
  const isEditing = Boolean(sheet.opened?.value)

  return (
    <>
      <div className="-mx-5 border-y">
        {semesters.isPending ? (
          <LoadingRows label="Loading your semesters" rows={2} />
        ) : !semesters.data ? (
          <LoadError
            title="Your semesters didn’t load"
            error={semesters.error}
            onRetry={() => void semesters.refetch()}
          />
        ) : semesters.data.length === 0 ? (
          <EmptyState title="No semesters yet. Add one, and you can set goals for all of it." />
        ) : (
          <ul className="divide-y">
            {semesters.data.map((semester) => (
              <li
                key={semester.id}
                className="flex flex-wrap items-center gap-x-3 py-2.5 pr-3 pl-5 sm:pr-4"
              >
                <div className="min-w-0 flex-1 basis-40">
                  <p className="font-medium break-words">{semester.name}</p>
                  <p className="text-sm text-muted-foreground tabular-nums">
                    {rangeLabel(semester.startsOn, semester.endsOn)} ·{' '}
                    {goalCount(semester.goalCount)}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="small"
                  className="ml-auto"
                  onClick={() => sheet.open(semester)}
                >
                  Edit<span className="sr-only"> {semester.name}</span>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {semesters.data && (
        <Button variant="outline" className="mt-5" onClick={() => sheet.open(null)}>
          <PlusIcon aria-hidden weight="bold" />
          Add a semester
        </Button>
      )}

      <FormSheet
        sheet={sheet}
        title={isEditing ? 'Edit semester' : 'New semester'}
        discardTitle={isEditing ? 'Close without saving?' : 'Close without adding this semester?'}
        discardLabel={isEditing ? 'Discard changes' : 'Discard semester'}
      >
        {(semester) => (
          <SemesterForm semester={semester} onDirtyChange={sheet.setIsDirty} onDone={sheet.close} />
        )}
      </FormSheet>
    </>
  )
}

interface SemesterFormProps {
  semester: Semester | null
  onDirtyChange: (isDirty: boolean) => void
  onDone: () => void
}

function SemesterForm({ semester, onDirtyChange, onDone }: SemesterFormProps) {
  const createSemester = useCreateSemester()
  const updateSemester = useUpdateSemester()
  const deleteSemester = useDeleteSemester()
  const form = useForm(
    {
      name: semester?.name ?? '',
      startsOn: semester?.startsOn ?? '',
      endsOn: semester?.endsOn ?? '',
    },
    {
      name: (name) => {
        if (!name.trim()) return 'Give the semester a name.'
        if (name.trim().length > 40) return 'Keep the name to 40 characters or fewer.'
      },
      startsOn: (date) => (isDate(date) ? undefined : 'Pick the first day.'),
      endsOn: (date, { startsOn }) => {
        if (!isDate(date)) return 'Pick the last day.'
        if (!isDate(startsOn)) return
        if (date < startsOn) return 'End it on or after the day it starts.'
        if (daysBetween(startsOn, date) > 366) return 'A semester can be up to a year long.'
      },
    },
  )
  const change = (field: 'name' | 'startsOn' | 'endsOn', value: string) => {
    form.set(field, value)
    onDirtyChange(true)
  }

  return (
    <>
      <form
        id="semester-form"
        noValidate
        onSubmit={form.submit(async (values) => {
          const body = { ...values, name: values.name.trim() }
          if (semester) await updateSemester.mutateAsync({ id: semester.id, ...body })
          else await createSemester.mutateAsync(body)
          toast.success(semester ? 'Changes saved' : `“${body.name}” added`)
          onDone()
        })}
        className="grid flex-1 content-start gap-5 overflow-y-auto overscroll-contain px-5 py-5"
      >
        <Field label="Name" hint="Such as Spring 2027 or Semester 3." error={form.errors.name}>
          {(control) => (
            <Input
              {...control}
              name="name"
              autoComplete="off"
              data-autofocus={semester ? undefined : true}
              required
              value={form.values.name}
              onChange={(event) => change('name', event.target.value)}
              onBlur={() => form.blur('name')}
            />
          )}
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="First day" error={form.errors.startsOn}>
            {(control) => (
              <Input
                {...control}
                type="date"
                name="startsOn"
                required
                value={form.values.startsOn}
                onChange={(event) => change('startsOn', event.target.value)}
                onBlur={() => form.blur('startsOn')}
              />
            )}
          </Field>
          <Field label="Last day" error={form.errors.endsOn}>
            {(control) => (
              <Input
                {...control}
                type="date"
                name="endsOn"
                required
                min={form.values.startsOn || undefined}
                value={form.values.endsOn}
                onChange={(event) => change('endsOn', event.target.value)}
                onBlur={() => form.blur('endsOn')}
              />
            )}
          </Field>
        </div>
        {semester && semester.goalCount > 0 && (
          <p className="text-sm text-muted-foreground">
            Changing the dates changes them for its {goalCount(semester.goalCount).toLowerCase()}{' '}
            too. To delete it, move them to another month or semester first.
          </p>
        )}
      </form>
      <FormSheetFooter
        formId="semester-form"
        failure={form.failure}
        isSubmitting={form.isSubmitting}
        submitLabel={semester ? 'Save changes' : 'Add semester'}
      >
        {semester && semester.goalCount === 0 && (
          <DeleteButton
            name={semester.name}
            noun="semester"
            consequence="It has no goals, so nothing else goes with it."
            onDelete={() => deleteSemester.mutateAsync(semester.id)}
            onDeleted={onDone}
          />
        )}
      </FormSheetFooter>
    </>
  )
}
