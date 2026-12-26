import { type RefObject, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/dialog'
import { FieldError } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { errorMessage } from '@/lib/api'
import { useAssistantState, useUpdateMe, useUser } from '@/lib/queries'
import type { Suggestion } from '@/lib/types'
import { textBlocks, type Turn } from './conversation'
import { SuggestionCard } from './suggestion-card'
import type { Conversation } from './use-conversation'
import { WhatIsSent } from './what-is-sent'

interface AssistantPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  conversation: Conversation
}

/** The assistant in a side panel. It answers, and shows changes to accept or decline. */
export function AssistantPanel({ open, onOpenChange, conversation }: AssistantPanelProps) {
  const { assistant: isOn } = useUser().preferences
  const close = () => onOpenChange(false)
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Assistant">
      {isOn ? <Chat conversation={conversation} /> : <TurnOn onLeave={close} />}
    </Sheet>
  )
}

/** Before the first question: what it does, what it sends, and the button that agrees to that. */
function TurnOn({ onLeave }: { onLeave: () => void }) {
  const updateMe = useUpdateMe()
  return (
    <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-5">
      <p className="text-lg font-semibold">Ask about your planner</p>
      <p>
        It can tell you what’s due, help you decide what to do first, and add or move work. You see
        each change before it’s saved.
      </p>
      <WhatIsSent />
      <p className="text-muted-foreground">
        It can be wrong, so check the dates that matter. You can turn it off again in Settings.
      </p>
      {updateMe.isError && <FieldError>{errorMessage(updateMe.error)}</FieldError>}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Button
          aria-disabled={updateMe.isPending}
          onClick={() => {
            if (!updateMe.isPending) updateMe.mutate({ preferences: { assistant: true } })
          }}
        >
          {updateMe.isPending ? 'Turning it on…' : 'Turn on the assistant'}
        </Button>
        <Link
          to={{ pathname: '/privacy', hash: 'assistant' }}
          onClick={onLeave}
          className="text-link inline-flex min-h-11 items-center"
        >
          Read the details
        </Link>
      </div>
    </div>
  )
}

/** A phone's keyboard would cover the answers, so there the question box waits for a tap. */
const hasMouse = () => window.matchMedia('(pointer: fine)').matches

const EXAMPLES = ['What is due this week?', 'What should I do first?', 'What is late?']

function Chat({ conversation }: { conversation: Conversation }) {
  const { turns, isAsking, ask, startOver } = conversation
  const { data } = useAssistantState()
  const noneLeft = data?.questionsLeft === 0
  const latest = useRef<HTMLLIElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const lastTurn = turns.at(-1)

  // The button that turned the assistant on has gone, and took the focus with it.
  useEffect(() => {
    if (hasMouse()) box.current?.focus()
  }, [])

  // The newest question goes to the top, with room below it for the answer.
  useEffect(() => {
    latest.current?.scrollIntoView({ block: 'start' })
  }, [lastTurn])

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {turns.length === 0 ? (
          <div className="grid justify-items-start gap-3 p-5">
            <p className="text-muted-foreground">
              Ask in your own words, or start with one of these.
            </p>
            {EXAMPLES.map((example) => (
              <Button
                key={example}
                variant="outline"
                aria-disabled={noneLeft}
                onClick={() => {
                  if (noneLeft) return
                  void ask(example)
                  if (hasMouse()) box.current?.focus()
                }}
              >
                {example}
              </Button>
            ))}
          </div>
        ) : (
          <ol role="log" aria-label="Conversation" className="grid gap-6 p-5">
            {turns.map((turn) => (
              <li
                key={turn.id}
                ref={turn === lastTurn ? latest : undefined}
                className="grid scroll-mt-5 gap-3"
              >
                <Exchange turn={turn} conversation={conversation} />
              </li>
            ))}
          </ol>
        )}
      </div>
      <footer className="grid gap-2 border-t px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Composer
          box={box}
          isAsking={isAsking}
          noneLeft={noneLeft}
          onAsk={(text) => void ask(text)}
        />
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
          <p className="text-sm text-muted-foreground">
            {data &&
              (noneLeft
                ? `You’ve asked today’s ${data.dailyQuestions} questions. You can ask more tomorrow.`
                : `${data.questionsLeft} ${data.questionsLeft === 1 ? 'question' : 'questions'} left today`)}
          </p>
          {turns.length > 0 && !isAsking && (
            <Button variant="ghost" size="small" className="-mx-3" onClick={startOver}>
              Clear chat
            </Button>
          )}
        </div>
      </footer>
    </>
  )
}

function Exchange({ turn, conversation }: { turn: Turn; conversation: Conversation }) {
  const { question, answer, failure } = turn
  return (
    <>
      <p className="ml-8 w-fit max-w-full justify-self-end rounded-lg bg-secondary px-4 py-2.5 break-words whitespace-pre-line">
        <span className="sr-only">You asked: </span>
        {question}
      </p>
      {answer ? (
        <>
          <div className="grid gap-2 break-words">
            {textBlocks(answer.text).map((block, index) =>
              block.kind === 'text' ? (
                <p key={index}>{block.text}</p>
              ) : (
                <ul key={index} className="grid list-disc gap-1 pl-5">
                  {block.items.map((item, place) => (
                    <li key={place}>{item}</li>
                  ))}
                </ul>
              ),
            )}
          </div>
          {answer.suggestions.length > 0 && (
            <Suggestions suggestions={answer.suggestions} conversation={conversation} />
          )}
        </>
      ) : failure ? (
        <div className="grid justify-items-start gap-3">
          <FieldError>{failure}</FieldError>
          <Button variant="outline" onClick={() => void conversation.ask(question)}>
            Ask again
          </Button>
        </div>
      ) : (
        <p className="appears-late text-muted-foreground">Looking through your planner…</p>
      )}
    </>
  )
}

interface SuggestionsProps {
  suggestions: Suggestion[]
  conversation: Conversation
}

function Suggestions({ suggestions, conversation }: SuggestionsProps) {
  const { outcomes, accept, acceptAll, decline } = conversation
  const list = useRef<HTMLUListElement>(null)
  const waiting = suggestions.filter(({ id }) => !outcomes[id])
  return (
    <>
      <ul ref={list} tabIndex={-1} aria-label="Suggested changes" className="grid gap-3">
        {suggestions.map((suggestion) => (
          <SuggestionCard
            key={suggestion.id}
            suggestion={suggestion}
            outcome={outcomes[suggestion.id]}
            onAccept={() => void accept(suggestion)}
            onDecline={() => decline(suggestion)}
          />
        ))}
      </ul>
      {waiting.length > 1 && (
        <Button
          className="justify-self-start"
          onClick={() => {
            // The button goes away, so the focus moves to what it changed.
            list.current?.focus()
            void acceptAll(waiting)
          }}
        >
          Accept all {waiting.length}
        </Button>
      )}
    </>
  )
}

const MOST_CHARACTERS = 1000

interface ComposerProps {
  box: RefObject<HTMLTextAreaElement | null>
  isAsking: boolean
  noneLeft: boolean
  onAsk: (question: string) => void
}

function Composer({ box, isAsking, noneLeft, onAsk }: ComposerProps) {
  const [text, setText] = useState('')
  const [needsText, setNeedsText] = useState(false)

  const send = () => {
    if (isAsking || noneLeft) return
    const question = text.trim()
    setNeedsText(!question)
    if (question) {
      onAsk(question)
      setText('')
    }
    box.current?.focus()
  }

  return (
    <form
      noValidate
      className="grid gap-1.5"
      onSubmit={(event) => {
        event.preventDefault()
        send()
      }}
    >
      <label htmlFor="assistant-question" className="w-fit text-sm font-semibold">
        Your question
      </label>
      <div className="flex items-end gap-2">
        <Textarea
          ref={box}
          id="assistant-question"
          data-autofocus={hasMouse() || undefined}
          rows={1}
          maxLength={MOST_CHARACTERS}
          enterKeyHint="send"
          className="max-h-40 min-h-11 resize-none py-[calc(0.625rem-1px)]"
          value={text}
          aria-invalid={needsText || undefined}
          aria-describedby={needsText ? 'assistant-question-error' : undefined}
          onChange={(event) => {
            setText(event.target.value)
            setNeedsText(false)
          }}
          onKeyDown={(event) => {
            // Shift+Enter starts a new line, and Enter also confirms a word in Hindi or Japanese.
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
            event.preventDefault()
            send()
          }}
        />
        <Button type="submit" aria-disabled={isAsking || noneLeft}>
          {isAsking ? 'Asking…' : 'Ask'}
        </Button>
      </div>
      {needsText && <FieldError id="assistant-question-error">Write a question first.</FieldError>}
    </form>
  )
}
