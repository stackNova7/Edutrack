import { ArrowSquareOutIcon, PlusIcon, XIcon } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { IconButton } from '@/components/ui/icon-button'
import { Input } from '@/components/ui/input'
import type { AcademicLink } from '@/lib/types'
import { siteOf } from './web-address'

const MAX_LINKS = 20

/** A link that was typed but not added yet. It is saved with the form all the same. */
export interface LinkDraft {
  linkUrl: string
  linkTitle: string
}

interface LinksFieldProps {
  links: AcademicLink[]
  draft: LinkDraft
  errors: Partial<LinkDraft>
  onDraftChange: (name: keyof LinkDraft, value: string) => void
  onBlur: (name: keyof LinkDraft) => void
  /** Adds the draft to the links. False when it needs fixing first. */
  onAdd: () => boolean
  onRemove: (index: number) => void
}

/** Where the brief, the slides or the submission page live. */
export function LinksField(props: LinksFieldProps) {
  const { links, draft, errors } = props
  const [isAdding, setIsAdding] = useState(false)
  const url = useRef<HTMLInputElement>(null)
  const opener = useRef<HTMLButtonElement>(null)

  // The button and the fields swap places, so the keyboard focus moves along with them.
  const wasAdding = useRef(isAdding)
  useEffect(() => {
    if (wasAdding.current === isAdding) return
    wasAdding.current = isAdding
    ;(isAdding ? url : opener).current?.focus()
  }, [isAdding])

  // Removing a link takes its button away, so the focus goes to where the next one is added.
  const count = useRef(links.length)
  useEffect(() => {
    if (links.length < count.current) (opener.current ?? url.current)?.focus()
    count.current = links.length
  }, [links.length])

  const add = () => {
    if (props.onAdd()) setIsAdding(false)
    else url.current?.focus()
  }
  const addOnEnter = (event: React.KeyboardEvent) => {
    // Enter adds the link instead of saving the whole form.
    if (event.key !== 'Enter') return
    event.preventDefault()
    add()
  }

  return (
    <fieldset className="grid justify-items-start gap-2">
      <legend className="mb-1.5 text-sm font-semibold">
        Links <span className="font-normal text-muted-foreground">(optional)</span>
      </legend>
      <ul className="w-full empty:hidden">
        {links.map((link, index) => {
          const site = siteOf(link.url)
          return (
            <li key={`${index} ${link.url}`} className="flex items-center gap-1">
              <p className="min-w-0 flex-1">
                <a
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-link flex min-h-11 w-fit max-w-full items-center gap-1.5"
                >
                  <span className="truncate">{link.title ?? site}</span>
                  <ArrowSquareOutIcon aria-hidden className="size-4 shrink-0" />
                  <span className="sr-only">{link.title && `on ${site}`} (opens in a new tab)</span>
                </a>
              </p>
              <IconButton
                label={`Remove the link to ${link.title ?? site}`}
                className="text-muted-foreground"
                onClick={() => props.onRemove(index)}
              >
                <XIcon aria-hidden />
              </IconButton>
            </li>
          )
        })}
      </ul>
      {isAdding ? (
        <div className="grid w-full gap-4 rounded-md border p-4">
          <Field label="Web address" error={errors.linkUrl}>
            {(control) => (
              <Input
                {...control}
                ref={url}
                name="linkUrl"
                type="url"
                autoComplete="off"
                value={draft.linkUrl}
                onChange={(event) => props.onDraftChange('linkUrl', event.target.value)}
                onBlur={() => props.onBlur('linkUrl')}
                onKeyDown={addOnEnter}
              />
            )}
          </Field>
          <Field label="Name" optional error={errors.linkTitle}>
            {(control) => (
              <Input
                {...control}
                name="linkTitle"
                autoComplete="off"
                value={draft.linkTitle}
                onChange={(event) => props.onDraftChange('linkTitle', event.target.value)}
                onBlur={() => props.onBlur('linkTitle')}
                onKeyDown={addOnEnter}
              />
            )}
          </Field>
          <div className="flex gap-2">
            <Button variant="outline" onClick={add}>
              Add link
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                props.onDraftChange('linkUrl', '')
                props.onDraftChange('linkTitle', '')
                setIsAdding(false)
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        links.length < MAX_LINKS && (
          <Button ref={opener} variant="outline" onClick={() => setIsAdding(true)}>
            <PlusIcon aria-hidden weight="bold" />
            Add a link
          </Button>
        )
      )}
    </fieldset>
  )
}
