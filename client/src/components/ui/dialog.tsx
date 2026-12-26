import { XIcon } from '@phosphor-icons/react'
import { AlertDialog, Dialog } from 'radix-ui'
import { type ReactNode, useRef } from 'react'
import { Button } from './button'
import { IconButton } from './icon-button'

// Dialogs arrive fast and settle (ease-out), then leave the other way round (ease-in).
const motion =
  'duration-200 ease-out data-[state=closed]:animate-out data-[state=closed]:ease-in data-[state=open]:animate-in'
const fade = `${motion} data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0`
const slide = `${motion} data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right`

const overlay = `fixed inset-0 z-50 bg-[#1a0e08]/55 ${fade}`

/** The element with the focus or, for an item in a menu that is closing, the menu's button. */
function focusedControl() {
  const focused = document.activeElement
  // The body has the focus when nothing does, as after a click on a button in Safari.
  if (!focused || focused === document.body) return undefined
  const menuButton = focused.closest('[role="menu"]')?.getAttribute('aria-labelledby')
  return (menuButton && document.getElementById(menuButton)) || focused
}

/**
 * Puts the keyboard focus back where it was before a dialog opened. Radix only does this for
 * dialogs opened by its own trigger button, and ours open from code.
 */
function useFocusReturn() {
  const opener = useRef<Element | undefined>(undefined)
  return {
    remember: () => {
      opener.current = focusedControl()
    },
    /** Uses `fallback` when the opener is gone, such as the row of a task just deleted. */
    restore: (event: Event, fallback?: HTMLElement | null) => {
      event.preventDefault()
      const target = opener.current?.isConnected ? opener.current : fallback
      if (target instanceof HTMLElement) target.focus({ preventScroll: true })
    },
  }
}

/** Starts on the field marked data-autofocus, or on the panel itself, never on Close. */
function focusStart(event: Event) {
  event.preventDefault()
  const panel = event.currentTarget as HTMLElement
  ;(panel.querySelector<HTMLElement>('[data-autofocus]') ?? panel).focus()
}

/** Messages sit on top of everything, so using one, such as its Undo, isn't a click outside. */
function ignoreToasts(event: { target: EventTarget | null; preventDefault: () => void }) {
  if ((event.target as Element).closest('[data-sonner-toaster]')) event.preventDefault()
}

interface SheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: ReactNode
}

/** A panel that slides in from the right; on a phone it fills the screen. */
export function Sheet({ open, onOpenChange, title, children }: SheetProps) {
  const focusReturn = useFocusReturn()
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={overlay} />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            focusReturn.remember()
            focusStart(event)
          }}
          onCloseAutoFocus={(event) => focusReturn.restore(event, document.getElementById('main'))}
          onInteractOutside={ignoreToasts}
          className={`fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-card shadow-lift focus-visible:outline-none sm:max-w-md ${slide}`}
        >
          <header className="flex items-center justify-between gap-4 border-b py-3 pr-3 pl-5">
            <Dialog.Title className="text-lg leading-tight">{title}</Dialog.Title>
            <IconButton label="Close" onClick={() => onOpenChange(false)}>
              <XIcon aria-hidden weight="bold" />
            </IconButton>
          </header>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

interface FinderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  /** Runs once the panel has gone and the focus is back where it was. */
  onClosed: () => void
  children: ReactNode
}

/**
 * A panel near the top of the page for finding something; on a phone it fills the screen.
 * It goes away at once, without the usual slide or fade, because the choice opens right after.
 */
export function FinderDialog({ open, onOpenChange, title, onClosed, children }: FinderDialogProps) {
  const focusReturn = useFocusReturn()
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-in bg-[#1a0e08]/55 duration-200 ease-out fade-in-0" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            focusReturn.remember()
            focusStart(event)
          }}
          onCloseAutoFocus={(event) => {
            focusReturn.restore(event, document.getElementById('main'))
            onClosed()
          }}
          onInteractOutside={ignoreToasts}
          className="fixed inset-0 z-50 flex animate-in flex-col bg-card shadow-lift duration-200 ease-out fade-in-0 focus-visible:outline-none sm:inset-x-4 sm:top-[12vh] sm:bottom-auto sm:mx-auto sm:max-h-[min(36rem,76vh)] sm:max-w-xl sm:overflow-hidden sm:rounded-xl sm:border"
        >
          <header className="flex items-center justify-between gap-4 pt-2 pr-2 pl-5">
            <Dialog.Title className="text-lg leading-tight">{title}</Dialog.Title>
            <IconButton label="Close" onClick={() => onOpenChange(false)}>
              <XIcon aria-hidden weight="bold" />
            </IconButton>
          </header>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

interface QuestionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  /** The answers, and anything to fill in first. */
  children: ReactNode
}

/** A small box in the middle that needs an answer. A click outside doesn't close it. */
export function QuestionDialog({ children, ...props }: QuestionDialogProps) {
  const focusReturn = useFocusReturn()
  return (
    <AlertDialog.Root open={props.open} onOpenChange={props.onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={overlay} />
        <AlertDialog.Content
          onOpenAutoFocus={(event) => {
            focusReturn.remember()
            // Without a field to start in, Radix puts the focus on the safe answer.
            if ((event.currentTarget as HTMLElement).querySelector('[data-autofocus]')) {
              focusStart(event)
            }
          }}
          onCloseAutoFocus={(event) => focusReturn.restore(event)}
          className={`fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm -translate-1/2 overflow-y-auto rounded-xl border bg-card p-6 shadow-lift ${fade}`}
        >
          <AlertDialog.Title className="text-lg leading-tight break-words">
            {props.title}
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-muted-foreground">
            {props.description}
          </AlertDialog.Description>
          {children}
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}

interface ConfirmDialogProps extends Omit<QuestionDialogProps, 'children'> {
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
}

/** Asks before something that can't be undone. Focus starts on the safe answer. */
export function ConfirmDialog({
  confirmLabel,
  cancelLabel,
  onConfirm,
  ...question
}: ConfirmDialogProps) {
  return (
    <QuestionDialog {...question}>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <AlertDialog.Cancel asChild>
          <Button variant="ghost">{cancelLabel}</Button>
        </AlertDialog.Cancel>
        <AlertDialog.Action asChild>
          <Button variant="danger" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </AlertDialog.Action>
      </div>
    </QuestionDialog>
  )
}
