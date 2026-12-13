import { MagnifyingGlassIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { type KeyboardEvent, useRef, useState } from 'react'
import { FinderDialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { LoadError } from '@/components/ui/status'
import { type PaletteRow, usePaletteRows } from './use-palette-rows'

interface PaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** One box to go anywhere, find anything or add something new, with or without a mouse. */
export function Palette({ open, onOpenChange }: PaletteProps) {
  // The choice waits until the palette has gone, so a sheet it opens gives the focus back to
  // where the person was before.
  const chosen = useRef<PaletteRow>(undefined)
  const runChosen = () => {
    chosen.current?.run()
    chosen.current = undefined
  }

  return (
    <FinderDialog
      open={open}
      onOpenChange={onOpenChange}
      title={<label htmlFor="palette-text">Search EduTrack</label>}
      onClosed={runChosen}
    >
      <PaletteSearch
        onChoose={(row) => {
          chosen.current = row
          onOpenChange(false)
        }}
      />
    </FinderDialog>
  )
}

const optionId = (row: PaletteRow) => `palette-${row.id}`

/**
 * The focus stays in the text box. The arrow keys move the highlight through the rows, which is
 * what `aria-activedescendant` tells screen readers.
 */
function PaletteSearch({ onChoose }: { onChoose: (row: PaletteRow) => void }) {
  const [text, setText] = useState('')
  const [movedTo, setMovedTo] = useState<string>()
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const { groups, isSearching, failure } = usePaletteRows(text)

  const rows = groups.flatMap((group) => group.rows)
  const active = rows.find((row) => row.id === movedTo) ?? rows[0]

  const onKeyDown = (event: KeyboardEvent) => {
    // Enter also confirms a word in Hindi, Japanese and other input methods.
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter') {
      event.preventDefault()
      if (active) onChoose(active)
      return
    }
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (step === 0 || !active) return
    event.preventDefault()
    const index = (rows.indexOf(active) + step + rows.length) % rows.length
    const next = rows[index]
    if (!next) return
    setMovedTo(next.id)
    // The first row brings the heading above it along.
    if (index === 0) list.current?.scrollTo(0, 0)
    else document.getElementById(optionId(next))?.scrollIntoView({ block: 'nearest' })
  }

  const found = rows.filter((row) => !row.isExtra).length
  const message = isSearching
    ? 'Searching…'
    : found === 0
      ? `Nothing matches “${text.trim()}”.`
      : `${found} ${found === 1 ? 'result' : 'results'}`

  return (
    <>
      <div className="relative mx-5 mt-1">
        <MagnifyingGlassIcon
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          ref={input}
          id="palette-text"
          data-autofocus
          role="combobox"
          aria-expanded
          aria-controls="palette-rows"
          aria-autocomplete="list"
          aria-activedescendant={active && optionId(active)}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="go"
          maxLength={100}
          placeholder="A task, subject or page"
          className="pl-12"
          value={text}
          onKeyDown={onKeyDown}
          onChange={(event) => {
            setText(event.target.value)
            setMovedTo(undefined)
            list.current?.scrollTo(0, 0)
          }}
        />
      </div>
      {/* With rows to see, only people who can't see them need to hear how many there are. */}
      <p
        role="status"
        className={cn(
          found > 0 ? 'sr-only' : 'px-5 pt-4 text-muted-foreground empty:p-0',
          isSearching && 'appears-late',
        )}
      >
        {text.trim() !== '' && !failure && message}
      </p>
      {failure && (
        <LoadError
          title={failure.title}
          error={failure.error}
          onRetry={() => {
            failure.retry()
            input.current?.focus()
          }}
        />
      )}
      {/* A phone's keyboard covers the lower half, so there the last rows can scroll above it. */}
      <div
        ref={list}
        id="palette-rows"
        role="listbox"
        aria-label="Results"
        className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain border-t px-2 pb-2 empty:border-t-0 max-sm:pb-[50dvh]"
      >
        {groups.map(({ title, rows: groupRows }, index) => (
          <div key={`${title}-${index}`} role="group" aria-labelledby={`palette-group-${index}`}>
            <p
              id={`palette-group-${index}`}
              className="px-3 pt-3 pb-1 text-sm font-medium text-muted-foreground"
            >
              {title}
            </p>
            {groupRows.map((row) => (
              <Option
                key={row.id}
                row={row}
                isActive={row === active}
                onPoint={() => setMovedTo(row.id)}
                onChoose={() => onChoose(row)}
              />
            ))}
          </div>
        ))}
      </div>
    </>
  )
}

interface OptionProps {
  row: PaletteRow
  isActive: boolean
  onPoint: () => void
  onChoose: () => void
}

function Option({ row, isActive, onPoint, onChoose }: OptionProps) {
  const hasDetails = row.late !== undefined || (row.details?.length ?? 0) > 0
  return (
    <div
      id={optionId(row)}
      role="option"
      aria-selected={isActive}
      // Moving, not entering: rows that slide under a resting mouse don't take the highlight.
      onPointerMove={() => {
        if (!isActive) onPoint()
      }}
      // Keeps the focus, and a phone's keyboard, with the text box.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onChoose}
      className={cn(
        'flex min-h-11 items-center gap-3 rounded-md px-3 py-2 select-none',
        isActive && 'bg-secondary outline-2 -outline-offset-2 outline-ring',
      )}
    >
      <span
        aria-hidden
        className="grid size-5 shrink-0 place-items-center text-muted-foreground [&>svg]:size-5"
      >
        {row.icon}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'line-clamp-2 break-words',
            row.isDone && 'text-muted-foreground line-through',
          )}
        >
          {row.title}
        </span>
        {hasDetails && (
          <span className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
            {row.late && <span className="font-semibold text-destructive">Late: {row.late}</span>}
            {row.details?.map((detail) => (
              <span key={detail}>{detail}</span>
            ))}
          </span>
        )}
      </span>
    </div>
  )
}
