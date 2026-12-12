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
          // Starts on the field marked data-autofocus, or on the panel itself, never on Close.
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            focusReturn.remember()
            const panel = event.currentTarget as HTMLElement
            ;(panel.querySelector<HTMLElement>('[data-autofocus]') ?? panel).focus()
          }}
          onCloseAutoFocus={(event) => focusReturn.restore(event, document.getElementById('main'))}
          onInteractOutside={(event) => {
            if ((event.target as Element).closest('[data-sonner-toaster]')) event.preventDefault()
          }}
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

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
}

/** Asks before something that can't be undone. Focus starts on the safe answer. */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const focusReturn = useFocusReturn()
  return (
    <AlertDialog.Root open={props.open} onOpenChange={props.onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={overlay} />
        <AlertDialog.Content
          onOpenAutoFocus={focusReturn.remember}
          onCloseAutoFocus={(event) => focusReturn.restore(event)}
          className={`fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-1/2 rounded-xl border bg-card p-6 shadow-lift ${fade}`}
        >
          <AlertDialog.Title className="text-lg leading-tight break-words">
            {props.title}
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-muted-foreground">
            {props.description}
          </AlertDialog.Description>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button variant="ghost">{props.cancelLabel}</Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button variant="danger" onClick={props.onConfirm}>
                {props.confirmLabel}
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
