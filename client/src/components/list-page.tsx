import { FunnelSimpleIcon, MagnifyingGlassIcon, XIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { type FocusEvent, type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router'
import { useShortcut } from '@/app/use-shortcuts'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Menu, MenuCheckboxItem, MenuContent, MenuLabel, MenuTrigger } from '@/components/ui/menu'
import { Card, EmptyState, LoadError, LoadingRows } from '@/components/ui/status'
import { PAGE_SIZE } from '@/lib/list-filters'

// The parts My Tasks and Academics are both built from, from the views down to the page buttons.

const bringIntoView = (tab: HTMLElement | null) =>
  tab?.scrollIntoView({ block: 'nearest', inline: 'center' })

interface ViewTabsProps<View extends string> {
  label: string
  views: Record<View, { label: string }>
  current: View
  addressOf: (view: View) => URLSearchParams
}

export function ViewTabs<View extends string>(props: ViewTabsProps<View>) {
  return (
    // Phones swipe this row sideways; the cut-off last view shows that there is more.
    <nav
      aria-label={props.label}
      className="-mx-4 mt-5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0"
    >
      <ul className="flex w-max min-w-full gap-1 border-b">
        {(Object.keys(props.views) as View[]).map((view) => {
          const isCurrent = props.current === view
          return (
            <li key={view}>
              <Link
                ref={isCurrent ? bringIntoView : undefined}
                to={{ search: props.addressOf(view).toString() }}
                aria-current={isCurrent ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center rounded-t-md border border-b-0 px-3 sm:px-4 -outline-offset-3 whitespace-nowrap transition-colors duration-150',
                  isCurrent
                    ? 'bg-card font-semibold'
                    : 'border-transparent text-muted-foreground hover:bg-foreground/7 active:bg-foreground/12',
                )}
              >
                {props.views[view].label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

interface SearchBoxProps {
  label: string
  /** The search in the page address. */
  applied: string
  onSearch: (text: string) => void
}

/** Searches shortly after the person stops typing. */
export function SearchBox({ label, applied, onSearch }: SearchBoxProps) {
  const input = useRef<HTMLInputElement>(null)
  useShortcut('/', () => input.current?.focus())

  const [text, setText] = useState(applied)
  const [sent, setSent] = useState(applied)
  const [lastApplied, setLastApplied] = useState(applied)
  // The address can change from elsewhere: the back button, a sidebar link, "Clear all".
  // Then the box follows it. When the change is this box's own search, typing carries on.
  if (applied !== lastApplied) {
    setLastApplied(applied)
    if (applied !== sent) {
      setSent(applied)
      setText(applied)
    }
  }

  const search = useEffectEvent(() => {
    setSent(text)
    onSearch(text)
  })
  useEffect(() => {
    if (text === applied) return
    const timer = setTimeout(() => search(), 250)
    return () => clearTimeout(timer)
  }, [text, applied])

  return (
    <div role="search" className="flex-1 sm:max-w-sm">
      <Field label={label}>
        {(control) => (
          <div className="relative">
            <MagnifyingGlassIcon
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              {...control}
              ref={input}
              type="search"
              maxLength={100}
              className="pl-12"
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </div>
        )}
      </Field>
    </div>
  )
}

interface FilterGroup {
  label: string
  options: { value: string; label: string; checked: boolean; onToggle: () => void }[]
}

/** A menu of tick boxes that stays open while the person picks several. */
export function FilterMenu({ groups }: { groups: FilterGroup[] }) {
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="outline">
          <FunnelSimpleIcon aria-hidden />
          Filter
        </Button>
      </MenuTrigger>
      <MenuContent align="end" className="max-w-80">
        {groups
          .filter((group) => group.options.length > 0)
          .map((group) => (
            <div key={group.label}>
              <MenuLabel>{group.label}</MenuLabel>
              {group.options.map((option) => (
                <MenuCheckboxItem
                  key={option.value}
                  checked={option.checked}
                  onSelect={(event) => event.preventDefault()}
                  onCheckedChange={option.onToggle}
                >
                  {option.label}
                </MenuCheckboxItem>
              ))}
            </div>
          ))}
      </MenuContent>
    </Menu>
  )
}

interface Chip {
  key: string
  label: string
  onRemove: () => void
}

/** The filters in use, each with a way to take it off. */
export function FilterChips({ chips, onClear }: { chips: Chip[]; onClear: () => void }) {
  if (chips.length === 0) return null
  return (
    <ul aria-label="Active filters" className="mt-3 flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <li key={chip.key} className="min-w-0">
          <Button
            variant="outline"
            size="small"
            className="max-w-full"
            aria-label={`Remove filter: ${chip.label}`}
            onClick={chip.onRemove}
          >
            <span className="truncate">{chip.label}</span>
            <XIcon aria-hidden weight="bold" className="size-4!" />
          </Button>
        </li>
      ))}
      <li>
        <Button variant="ghost" size="small" onClick={onClear}>
          Clear all
        </Button>
      </li>
    </ul>
  )
}

interface ListCardProps<Data> {
  label: string
  query: {
    data: Data | undefined
    error: unknown
    isPending: boolean
    isPlaceholderData: boolean
    refetch: () => unknown
  }
  loadingLabel: string
  errorTitle: string
  /** Set when a search or filter is on, so an empty list can offer to clear it. */
  onClear: (() => void) | undefined
  noMatch: string
  empty: ReactNode
  children: (data: Data) => ReactNode
}

/**
 * Keeps a keyboard user's place when the row they were on leaves the list, as a ticked-off one
 * does: the focus goes to the row that took its place, or to the list once it's empty.
 */
function useKeepPlace(data: unknown) {
  const list = useRef<HTMLElement>(null)
  const row = useRef(-1)
  const rows = () => [...(list.current?.querySelectorAll(':scope > ul > li') ?? [])]

  useEffect(() => {
    if (row.current < 0 || document.activeElement !== document.body) return
    const next = rows()[Math.min(row.current, rows().length - 1)]
    const target = next?.querySelector<HTMLElement>('input, button, a') ?? list.current
    target?.focus()
  }, [data])

  return {
    ref: list,
    tabIndex: -1,
    onFocus: (event: FocusEvent<HTMLElement>) => {
      row.current = rows().findIndex((item) => item.contains(event.target))
    },
    onBlur: (event: FocusEvent<HTMLElement>) => {
      // Leaving on purpose. A row that was removed isn't in the page any more.
      if (event.target.isConnected) row.current = -1
    },
  }
}

/** The list itself, or why there isn't one: loading, failed, nothing matching, nothing yet. */
export function ListCard<Data extends { total: number }>(props: ListCardProps<Data>) {
  const { query } = props
  const keepPlace = useKeepPlace(query.data)
  return (
    <Card
      {...keepPlace}
      aria-label={props.label}
      aria-busy={query.isPlaceholderData}
      className={cn(
        'mt-5 overflow-clip',
        query.isPlaceholderData && 'opacity-60 transition-opacity delay-200',
      )}
    >
      {query.isPending ? (
        <LoadingRows label={props.loadingLabel} rows={6} />
      ) : !query.data ? (
        <LoadError
          title={props.errorTitle}
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      ) : query.data.total > 0 ? (
        <ul className="divide-y">{props.children(query.data)}</ul>
      ) : props.onClear ? (
        <EmptyState title={props.noMatch}>
          <Button variant="outline" onClick={props.onClear}>
            Clear search and filters
          </Button>
        </EmptyState>
      ) : (
        props.empty
      )}
    </Card>
  )
}

interface PagerProps {
  query: { data: { total: number } | undefined; isSuccess: boolean; isPlaceholderData: boolean }
  page: number
  /** What is being counted: one, then several. */
  nouns: readonly [string, string]
  addressOf: (page: number) => URLSearchParams
  onPage: (page: number) => void
}

/** How many there are, and the buttons for moving between pages. */
export function Pager({ query, page, nouns, addressOf, onPage }: PagerProps) {
  const total = query.data?.total ?? 0
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))
  // Happens when the last page's only row is ticked off or deleted.
  if (query.isSuccess && !query.isPlaceholderData && page > lastPage) {
    return <Navigate replace to={{ search: addressOf(lastPage).toString() }} />
  }
  if (total === 0) return null
  return (
    <nav aria-label="Pages" className="mt-4 flex min-h-11 items-center justify-between gap-3">
      <p role="status" className="text-sm text-muted-foreground tabular-nums">
        {lastPage === 1
          ? `${total} ${total === 1 ? nouns[0] : nouns[1]}`
          : `${(page - 1) * PAGE_SIZE + 1} to ${Math.min(page * PAGE_SIZE, total)} of ${total}`}
      </p>
      {lastPage > 1 && (
        <div className="flex gap-2">
          <Button variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            Previous
          </Button>
          <Button variant="outline" disabled={page >= lastPage} onClick={() => onPage(page + 1)}>
            Next
          </Button>
        </div>
      )}
    </nav>
  )
}
