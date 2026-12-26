import { CheckCircleIcon } from '@phosphor-icons/react'
import { useId, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { useOpenEntry } from '@/features/calendar/use-open-entry'
import { todayIn } from '@/lib/dates'
import { useUser } from '@/lib/queries'
import type { Suggestion } from '@/lib/types'
import { type Outcome, suggestionKind, suggestionLines } from './conversation'

interface SuggestionCardProps {
  suggestion: Suggestion
  outcome: Outcome | undefined
  onAccept: () => void
  onDecline: () => void
}

/** One change to accept or decline, with what it was before. */
export function SuggestionCard({ suggestion, outcome, onAccept, onDecline }: SuggestionCardProps) {
  const { timeZone } = useUser()
  const { openEntry, openingId } = useOpenEntry()
  const card = useRef<HTMLLIElement>(null)
  const id = useId()
  const { action, kind, title } = suggestion
  const isSaving = outcome?.state === 'saving'

  // The buttons go away once used, so the focus moves to the card.
  const settle = (choose: () => void) => () => {
    if (isSaving) return
    card.current?.focus()
    choose()
  }

  return (
    <li
      ref={card}
      tabIndex={-1}
      aria-labelledby={`${id}-kind ${id}-title`}
      className="grid gap-3 rounded-lg border p-4"
    >
      <div>
        <p id={`${id}-kind`} className="text-sm text-muted-foreground">
          {suggestionKind(suggestion)}
        </p>
        <p id={`${id}-title`} className="font-semibold break-words">
          {title}
        </p>
      </div>
      {suggestion.fields.length > 0 && (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
          {suggestionLines(suggestion, todayIn(timeZone)).map(({ label, value, was }) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="break-words">
                {value}
                {was && (
                  <span className="block text-sm text-muted-foreground">Instead of: {was}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <div role="status" className="empty:hidden">
        {outcome?.state === 'saved' && (
          <p className="flex items-center gap-2 font-medium">
            <CheckCircleIcon aria-hidden weight="fill" className="size-5" />
            {action === 'add' ? 'Added' : 'Saved'}
          </p>
        )}
        {outcome?.state === 'declined' && (
          <p className="text-muted-foreground">
            {action === 'add' ? 'Declined. Nothing was added.' : 'Declined. Nothing was changed.'}
          </p>
        )}
      </div>
      {outcome?.state === 'failed' && <FieldError>{outcome.message}</FieldError>}
      {outcome?.state === 'saved' ? (
        <Button
          variant="outline"
          className="justify-self-start"
          aria-busy={openingId === outcome.workId || undefined}
          onClick={() => openEntry({ kind, id: outcome.workId, title })}
        >
          Open
        </Button>
      ) : (
        outcome?.state !== 'declined' && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              aria-describedby={`${id}-title`}
              aria-disabled={isSaving}
              onClick={settle(onAccept)}
            >
              {isSaving ? 'Saving…' : 'Accept'}
            </Button>
            <Button
              variant="ghost"
              aria-describedby={`${id}-title`}
              aria-disabled={isSaving}
              onClick={settle(onDecline)}
            >
              Decline
            </Button>
          </div>
        )
      )}
    </li>
  )
}
