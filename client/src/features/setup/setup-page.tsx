import { PlusIcon, TrashIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { dayTab } from '@/components/day-tab'
import { Button } from '@/components/ui/button'
import { Field, FieldError } from '@/components/ui/field'
import { IconButton } from '@/components/ui/icon-button'
import { Input, Select } from '@/components/ui/input'
import { Wordmark } from '@/components/wordmark'
import { errorMessage } from '@/lib/api'
import { timeZones, weekdayName, weekFrom } from '@/lib/dates'
import { useFinishSetup, useSignOut, useUser } from '@/lib/queries'
import type { Weekday } from '@/lib/types'
import { useLeaveWarning } from '@/lib/use-leave-warning'

/** A row in an editable list. `key` keeps inputs steady while rows come and go. */
interface Row {
  key: string
  name: string
}
interface CategoryRow extends Row {
  color: string
}

const newKey = () => crypto.randomUUID()

// The API's own defaults. New rows take the next colour that isn't used yet.
const STARTER_CATEGORIES = [
  { name: 'College', color: '#2563eb' },
  { name: 'Personal', color: '#9333ea' },
  { name: 'Coding', color: '#059669' },
  { name: 'Exams', color: '#dc2626' },
  { name: 'Health/Routine', color: '#d97706' },
]
const MORE_COLORS = ['#0891b2', '#db2777', '#65a30d', '#4f46e5', '#78716c']
const MAX_CATEGORIES = 20
const MAX_SUBJECTS = 30

/** The problem with each name that has one, by row key. */
function nameProblems(rows: Row[], maxLength: number, emptyMessage: string) {
  const problems = new Map<string, string>()
  const seen = new Set<string>()
  for (const { key, name } of rows) {
    const clean = name.trim().toLowerCase()
    if (!clean) problems.set(key, emptyMessage)
    else if (clean.length > maxLength) problems.set(key, `Keep it to ${maxLength} characters.`)
    else if (seen.has(clean)) problems.set(key, `You already have ${name.trim()}.`)
    seen.add(clean)
  }
  return problems
}

const STEPS = ['Your week', 'Categories', 'Subjects'] as const

export function SetupPage() {
  const user = useUser()
  const finishSetup = useFinishSetup()
  const signOut = useSignOut()
  const heading = useRef<HTMLHeadingElement>(null)

  const [step, setStep] = useState(0)
  const [studyDays, setStudyDays] = useState(user.preferences.studyDays)
  const [weekStartsOn, setWeekStartsOn] = useState(user.preferences.weekStartsOn)
  const [timeZone, setTimeZone] = useState(user.timeZone)
  const [categories, setCategories] = useState<CategoryRow[]>(() =>
    STARTER_CATEGORIES.map((category) => ({ ...category, key: newKey() })),
  )
  const [subjects, setSubjects] = useState<Row[]>([])
  const [problems, setProblems] = useState(new Map<string, string>())
  // Nothing is sent until the last step, so a reload would start over.
  useLeaveWarning(step > 0)

  // A new step replaces the screen, so keyboard and screen reader users start at its heading.
  const lastStep = useRef(step)
  useEffect(() => {
    if (lastStep.current === step) return
    lastStep.current = step
    heading.current?.focus()
    window.scrollTo(0, 0)
  }, [step])

  const goOn = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (finishSetup.isPending) return

    const filledSubjects = subjects.filter((subject) => subject.name.trim())
    const found =
      step === 1
        ? nameProblems(categories, 40, 'Name this category, or remove it.')
        : step === 2
          ? nameProblems(filledSubjects, 80, '')
          : new Map<string, string>()
    setProblems(found)
    const [firstKey] = found.keys()
    if (firstKey) {
      document.getElementById(firstKey)?.focus()
      return
    }

    if (step < STEPS.length - 1) {
      setStep(step + 1)
      return
    }
    finishSetup.mutate({
      timeZone,
      preferences: { studyDays, weekStartsOn },
      categories: categories.map(({ name, color }) => ({ name: name.trim(), color })),
      subjects: filledSubjects.map(({ name }) => ({ name: name.trim() })),
    })
  }

  const clearProblem = (key: string) =>
    setProblems((current) => new Map([...current].filter(([other]) => other !== key)))

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-5 pb-8 sm:px-8">
      <title>Set up your planner · EduTrack</title>
      <header className="flex items-center justify-between py-4">
        <Wordmark />
        <Button variant="ghost" onClick={() => signOut.mutate()}>
          Sign out
        </Button>
      </header>

      <main className="flex flex-1 flex-col pt-4 sm:pt-10">
        <p className="text-muted-foreground">
          Step {step + 1} of {STEPS.length}: {STEPS[step]}
        </p>
        <form noValidate onSubmit={goOn} className="flex flex-1 flex-col">
          {step === 0 && (
            <StepBody heading={heading} title="When do you study?">
              <StudyDays days={weekFrom(weekStartsOn)} chosen={studyDays} onChange={setStudyDays} />
              <fieldset>
                <legend className="text-sm font-semibold">My week starts on</legend>
                <div className="mt-1 flex gap-6">
                  {(['mon', 'sun'] as const).map((day) => (
                    <label key={day} className="flex min-h-11 items-center gap-2.5">
                      <input
                        type="radio"
                        name="weekStartsOn"
                        className="size-5 accent-(--focus)"
                        checked={weekStartsOn === day}
                        onChange={() => setWeekStartsOn(day)}
                      />
                      {weekdayName(day)}
                    </label>
                  ))}
                </div>
              </fieldset>
              <Field
                label="Time zone"
                hint="Decides when a day ends and when something counts as late."
              >
                {(control) => (
                  <Select
                    {...control}
                    value={timeZone}
                    onChange={(event) => setTimeZone(event.target.value)}
                  >
                    {timeZones(timeZone).map((zone) => (
                      <option key={zone} value={zone}>
                        {zone.replaceAll('_', ' ')}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </StepBody>
          )}

          {step === 1 && (
            <StepBody
              heading={heading}
              title="Sort your tasks into categories"
              intro="Here are some to start with. Rename them, change their colours or remove the ones you don’t need."
            >
              <EditableRows
                rows={categories}
                problems={problems}
                noun="category"
                canRemove={categories.length > 1}
                onRename={(key, name) => {
                  setCategories(categories.map((row) => (row.key === key ? { ...row, name } : row)))
                  clearProblem(key)
                }}
                onRemove={(key) => setCategories(categories.filter((row) => row.key !== key))}
                onAdd={
                  categories.length < MAX_CATEGORIES
                    ? (key) => {
                        const used = new Set(categories.map((category) => category.color))
                        const color =
                          [...STARTER_CATEGORIES.map((c) => c.color), ...MORE_COLORS].find(
                            (candidate) => !used.has(candidate),
                          ) ?? '#78716c'
                        setCategories([...categories, { key, name: '', color }])
                      }
                    : undefined
                }
                before={(row) => (
                  <input
                    type="color"
                    aria-label={`Colour for ${row.name || 'the new category'}`}
                    className="size-11 shrink-0 rounded-md border border-input bg-card p-1.5 hover:border-foreground"
                    value={row.color}
                    onChange={(event) =>
                      setCategories(
                        categories.map((other) =>
                          other.key === row.key ? { ...other, color: event.target.value } : other,
                        ),
                      )
                    }
                  />
                )}
              />
            </StepBody>
          )}

          {step === 2 && (
            <StepBody
              heading={heading}
              title="What are you studying?"
              intro="Add this term’s subjects, such as Data Structures or Linear Algebra. You can finish without any."
            >
              <EditableRows
                rows={subjects}
                problems={problems}
                noun="subject"
                canRemove
                onRename={(key, name) => {
                  setSubjects(subjects.map((row) => (row.key === key ? { ...row, name } : row)))
                  clearProblem(key)
                }}
                onRemove={(key) => setSubjects(subjects.filter((row) => row.key !== key))}
                onAdd={
                  subjects.length < MAX_SUBJECTS
                    ? (key) => setSubjects([...subjects, { key, name: '' }])
                    : undefined
                }
              />
            </StepBody>
          )}

          <div className="mt-auto pt-10">
            {finishSetup.isError && (
              <div className="mb-4">
                <FieldError>{errorMessage(finishSetup.error)}</FieldError>
              </div>
            )}
            <div className="flex justify-between gap-3 border-t pt-5">
              {step > 0 ? (
                <Button variant="outline" onClick={() => setStep(step - 1)}>
                  Back
                </Button>
              ) : (
                <span />
              )}
              <Button type="submit" aria-disabled={finishSetup.isPending}>
                {step === 0 && 'Next: categories'}
                {step === 1 && 'Next: subjects'}
                {step === 2 && (finishSetup.isPending ? 'Saving…' : 'Finish setup')}
              </Button>
            </div>
          </div>
        </form>
      </main>
    </div>
  )
}

function StepBody({
  heading,
  title,
  intro,
  children,
}: {
  heading: React.Ref<HTMLHeadingElement>
  title: string
  intro?: string
  children: React.ReactNode
}) {
  return (
    <>
      <h1
        ref={heading}
        tabIndex={-1}
        className="mt-1 text-3xl focus-visible:outline-none sm:text-4xl"
      >
        {title}
      </h1>
      {intro && <p className="mt-3 max-w-prose text-muted-foreground">{intro}</p>}
      <div className="mt-8 grid gap-8">{children}</div>
    </>
  )
}

function StudyDays({
  days,
  chosen,
  onChange,
}: {
  days: Weekday[]
  chosen: Weekday[]
  onChange: (days: Weekday[]) => void
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">My usual study days</legend>
      <div className="mt-3 grid h-18 grid-cols-7 items-end gap-1 border-b border-input sm:gap-1.5">
        {days.map((day) => (
          <label
            key={day}
            className={cn(
              dayTab,
              'grid h-13 content-center justify-items-center border-input bg-card text-sm transition-colors duration-150 hover:bg-secondary has-checked:h-18 has-checked:border-primary has-checked:bg-primary has-checked:font-semibold has-checked:text-primary-foreground has-focus-visible:z-10 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
            )}
          >
            <input
              type="checkbox"
              className="sr-only"
              checked={chosen.includes(day)}
              onChange={(event) =>
                onChange(
                  event.target.checked ? [...chosen, day] : chosen.filter((other) => other !== day),
                )
              }
            />
            <span aria-hidden>{weekdayName(day, 'short')}</span>
            <span className="sr-only">{weekdayName(day)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** A list of names to edit, remove and add to. A new row gets the focus. */
function EditableRows<R extends Row>({
  rows,
  problems,
  noun,
  canRemove,
  before,
  onRename,
  onRemove,
  onAdd,
}: {
  rows: R[]
  problems: Map<string, string>
  noun: 'category' | 'subject'
  canRemove: boolean
  before?: (row: R) => React.ReactNode
  onRename: (key: string, name: string) => void
  onRemove: (key: string) => void
  onAdd: ((key: string) => void) | undefined
}) {
  const [added, setAdded] = useState<string>()
  const addButton = useRef<HTMLButtonElement>(null)

  const addRow = () => {
    if (!onAdd) return
    const key = newKey()
    setAdded(key)
    onAdd(key)
  }

  return (
    <div className="grid justify-items-start gap-3">
      <ul className="grid w-full gap-3">
        {rows.map((row, index) => {
          const problem = problems.get(row.key)
          return (
            <li key={row.key} className="grid gap-1.5">
              <div className="flex gap-2">
                {before?.(row)}
                <Input
                  id={row.key}
                  aria-label={`Name of ${noun} ${index + 1}`}
                  aria-invalid={problem ? true : undefined}
                  aria-describedby={problem ? `${row.key}-problem` : undefined}
                  autoFocus={row.key === added}
                  value={row.name}
                  onChange={(event) => onRename(row.key, event.target.value)}
                  onKeyDown={(event) => {
                    // Enter moves on to the next name instead of leaving the step.
                    if (event.key !== 'Enter') return
                    event.preventDefault()
                    if (row.name.trim()) addRow()
                  }}
                />
                {canRemove && (
                  <IconButton
                    label={`Remove ${row.name || `the new ${noun}`}`}
                    onClick={() => {
                      onRemove(row.key)
                      addButton.current?.focus()
                    }}
                  >
                    <TrashIcon aria-hidden />
                  </IconButton>
                )}
              </div>
              {problem && <FieldError id={`${row.key}-problem`}>{problem}</FieldError>}
            </li>
          )
        })}
      </ul>
      {onAdd && (
        <Button ref={addButton} variant="outline" onClick={addRow}>
          <PlusIcon aria-hidden weight="bold" />
          Add a {noun}
        </Button>
      )}
    </div>
  )
}
