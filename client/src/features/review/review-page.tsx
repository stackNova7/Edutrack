import { type FormEvent, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { PeriodHeader } from '@/components/period-header'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { Card, LoadError, LoadingRows } from '@/components/ui/status'
import { errorMessage } from '@/lib/api'
import { addDays, durationLabel } from '@/lib/dates'
import { useAnalytics, useReviews, useSaveReview, useUser, useWeekReview } from '@/lib/queries'
import type { ReviewNotes, WeeklyReview } from '@/lib/types'
import { useClock } from '@/lib/use-clock'
import {
  focusFor,
  lookBack,
  readWeek,
  snippet,
  toAddress,
  weekName,
  weekStart,
  weekTitle,
} from './review-view'
import { SlippedWork } from './slipped-work'

const MAX_NOTE = 2000

/** A look back on one week: how it went, what slipped, and what to do about the next one. */
export function ReviewPage() {
  const { timeZone, preferences } = useUser()
  const { weekStartsOn } = preferences
  const { today } = useClock(timeZone)
  const [search, setSearch] = useSearchParams()
  const week = readWeek(search, today, weekStartsOn)
  const thisWeek = weekStart(today, weekStartsOn)
  const name = weekName(week, today, weekStartsOn)
  const reviews = useReviews()
  const current = useWeekReview(week)
  const go = (to: string) => setSearch(toAddress(to, today, weekStartsOn))
  const title = weekTitle(week)
  const slippedCount =
    current.data && current.data.slipped.tasks.length + current.data.slipped.academicItems.length

  return (
    <>
      <title>{`${title} · Weekly review · EduTrack`}</title>
      <PeriodHeader
        page="Weekly review"
        title={title}
        period="week"
        onToday={() => go(thisWeek)}
        onStep={(direction) => {
          const next = addDays(week, 7 * direction)
          if (next <= thisWeek) go(next)
          else toast('Next week can be reviewed once it has started.')
        }}
        summary={
          slippedCount === undefined
            ? undefined
            : `${name}. ${slippedCount === 0 ? 'Nothing slipped.' : `${slippedCount} still open from it.`}`
        }
        isLoading={current.isPending}
      />
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="grid min-w-0 gap-4">
          <LookBack week={week} name={name} focus={focusFor(week, reviews.data ?? [])} />
          <Card aria-labelledby="slipped-heading" className="p-5">
            <h2 id="slipped-heading" className="text-xl">
              What slipped
            </h2>
            {current.isPending ? (
              <LoadingRows label="Finding what slipped" rows={2} />
            ) : !current.data ? (
              <LoadError
                className="px-0"
                title="What slipped didn’t load"
                error={current.error}
                onRetry={() => void current.refetch()}
              />
            ) : (
              <SlippedWork slipped={current.data.slipped} today={today} />
            )}
          </Card>
          <Card aria-labelledby="notes-heading" className="p-5">
            <h2 id="notes-heading" className="text-xl">
              Your notes
            </h2>
            {current.data ? (
              <NotesForm key={week} week={week} review={current.data.review} />
            ) : current.isPending ? (
              <LoadingRows label="Loading your notes" rows={2} />
            ) : (
              <p className="mt-1 text-muted-foreground">
                Your notes load with the rest of the week.
              </p>
            )}
          </Card>
        </div>
        <EarlierReviews reviews={reviews} shown={week} today={today} startsOn={weekStartsOn} />
      </div>
    </>
  )
}

interface LookBackProps {
  week: string
  name: string
  /** What the person meant to focus on, from the week before's review. */
  focus: string | null
}

/** The week in a few numbers, with Analytics a click away for the rest. */
function LookBack({ week, name, focus }: LookBackProps) {
  const analytics = useAnalytics(week, addDays(week, 6))
  return (
    <Card aria-labelledby="look-back-heading" className="p-5">
      <h2 id="look-back-heading" className="text-xl">
        {name} in numbers
      </h2>
      {focus && (
        <p className="mt-3 rounded-md bg-secondary px-4 py-3">
          <span className="block text-sm text-muted-foreground">Your focus for it</span>
          <span className="break-words whitespace-pre-line">{focus}</span>
        </p>
      )}
      {analytics.isPending ? (
        <LoadingRows label="Adding up the week" rows={2} />
      ) : !analytics.data ? (
        <LoadError
          className="px-0"
          title="The week’s numbers didn’t load"
          error={analytics.error}
          onRetry={() => void analytics.refetch()}
        />
      ) : (
        <Numbers {...lookBack(analytics.data)} />
      )}
      <Link
        to={{ pathname: '/analytics', search: `?date=${week}` }}
        className="text-link mt-2 inline-block py-2.5"
      >
        See the week in Analytics
      </Link>
    </Card>
  )
}

const Numbers = ({ finished, due, time, habits }: ReturnType<typeof lookBack>) => (
  <ul className="mt-3 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
    <li>
      <strong className="tabular-nums">{finished}</strong> {finished === 1 ? 'thing' : 'things'}{' '}
      finished
    </li>
    <li>
      {due ? (
        <>
          <strong className="tabular-nums">
            {due.done} of {due.total}
          </strong>{' '}
          due that week done
        </>
      ) : (
        'Nothing was due'
      )}
    </li>
    <li>
      {time.trackedMinutes === 0 ? (
        'No time tracked'
      ) : (
        <>
          <strong className="tabular-nums">{durationLabel(time.trackedMinutes)}</strong> tracked
        </>
      )}
      {time.plannedMinutes > 0
        ? ` of ${durationLabel(time.plannedMinutes)} planned`
        : ', nothing planned'}
    </li>
    <li>
      {habits ? (
        <>
          <strong className="tabular-nums">
            {habits.kept} of {habits.asked}
          </strong>{' '}
          habit check-ins
        </>
      ) : (
        'No habits were due'
      )}
    </li>
  </ul>
)

const PROMPTS: { field: keyof ReviewNotes; label: string; hint: string }[] = [
  {
    field: 'wentWell',
    label: 'What went well',
    hint: 'Something you finished, or a habit you kept.',
  },
  {
    field: 'toChange',
    label: 'What to change',
    hint: 'What got in the way, and what you’d do instead.',
  },
  {
    field: 'nextFocus',
    label: 'Focus for next week',
    hint: 'It shows at the top of next week’s review.',
  },
]

const notesOf = (review: WeeklyReview | null): ReviewNotes => ({
  wentWell: review?.wentWell ?? '',
  toChange: review?.toChange ?? '',
  nextFocus: review?.nextFocus ?? '',
})

/** Three short notes. Saving them all empty removes the review. */
function NotesForm({ week, review }: { week: string; review: WeeklyReview | null }) {
  const [notes, setNotes] = useState(() => notesOf(review))
  const save = useSaveReview()
  const saved = notesOf(review)
  const isChanged = PROMPTS.some(({ field }) => notes[field].trim() !== saved[field])
  const tooLong = PROMPTS.filter(({ field }) => notes[field].length > MAX_NOTE)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (save.isPending) return
    if (tooLong.length > 0) {
      const first = event.currentTarget.querySelector<HTMLElement>(`[name="${tooLong[0]?.field}"]`)
      first?.focus()
      return
    }
    save.mutate(
      { weekOf: week, ...notes },
      {
        onSuccess: ({ review: next }) => {
          setNotes(notesOf(next))
          toast.success(next ? 'Review saved' : 'Review cleared')
        },
        onError: (error) =>
          toast.error('Your review wasn’t saved', { description: errorMessage(error) }),
      },
    )
  }

  return (
    <form onSubmit={submit} className="mt-3 grid gap-5">
      {PROMPTS.map(({ field, label, hint }) => (
        <Field
          key={field}
          label={label}
          optional
          hint={hint}
          error={
            notes[field].length > MAX_NOTE
              ? `Keep it to ${MAX_NOTE} characters; it has ${notes[field].length}.`
              : undefined
          }
        >
          {(control) => (
            <Textarea
              {...control}
              name={field}
              value={notes[field]}
              onChange={(event) => setNotes({ ...notes, [field]: event.target.value })}
            />
          )}
        </Field>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit">{save.isPending ? 'Saving…' : 'Save review'}</Button>
        <p role="status" className="text-sm text-muted-foreground">
          {isChanged ? 'Not saved yet' : review ? 'Saved' : ''}
        </p>
      </div>
    </form>
  )
}

interface EarlierReviewsProps {
  reviews: ReturnType<typeof useReviews>
  shown: string
  today: string
  startsOn: 'mon' | 'sun'
}

/** Every week the person wrote about, newest first. */
function EarlierReviews({ reviews, shown, today, startsOn }: EarlierReviewsProps) {
  return (
    <Card aria-labelledby="earlier-heading" className="p-5">
      <h2 id="earlier-heading" className="text-xl">
        Your reviews
      </h2>
      {reviews.isPending ? (
        <LoadingRows label="Loading your reviews" rows={3} />
      ) : !reviews.data ? (
        <LoadError
          className="px-0"
          title="Your reviews didn’t load"
          error={reviews.error}
          onRetry={() => void reviews.refetch()}
        />
      ) : reviews.data.length === 0 ? (
        <p className="mt-1 text-muted-foreground">
          Weeks you write notes for are listed here, so you can read them again.
        </p>
      ) : (
        <ul className="mt-2 grid">
          {reviews.data.map((review) => (
            <li key={review.weekOf}>
              <Link
                to={{ search: toAddress(review.weekOf, today, startsOn).toString() }}
                aria-current={review.weekOf === shown ? 'page' : undefined}
                className="-mx-2 grid rounded-md px-2 py-2.5 hover:bg-foreground/7 aria-[current=page]:bg-secondary"
              >
                <span className="font-medium">{weekTitle(review.weekOf)}</span>
                <span className="truncate text-sm text-muted-foreground">{snippet(review)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
