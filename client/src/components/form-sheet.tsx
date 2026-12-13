import { Fragment, type ReactNode, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Sheet } from '@/components/ui/dialog'
import { FieldError } from '@/components/ui/field'
import type { FormSheetState } from '@/lib/use-form-sheet'

interface FormSheetProps<Opened> {
  sheet: FormSheetState<Opened>
  title: string
  /** Asked when the person closes the sheet with something typed in it. */
  discardTitle: string
  discardLabel: string
  children: (opened: Opened) => ReactNode
}

/** A side sheet with a form in it, which never drops what someone typed without asking. */
export function FormSheet<Opened>({ sheet, ...props }: FormSheetProps<Opened>) {
  const [isAsking, setIsAsking] = useState(false)
  return (
    <>
      <Sheet
        open={sheet.isOpen}
        onOpenChange={(next) => {
          if (next) return
          if (sheet.isDirty) setIsAsking(true)
          else sheet.close()
        }}
        title={props.title}
      >
        {sheet.opened && (
          <Fragment key={sheet.opened.key}>{props.children(sheet.opened.value)}</Fragment>
        )}
      </Sheet>
      <ConfirmDialog
        open={isAsking}
        onOpenChange={setIsAsking}
        title={props.discardTitle}
        description="What you typed here will be lost."
        cancelLabel="Keep editing"
        confirmLabel={props.discardLabel}
        onConfirm={sheet.close}
      />
    </>
  )
}

interface FormSheetFooterProps {
  formId: string
  /** A problem with the request as a whole rather than one field. */
  failure: string | undefined
  isSubmitting: boolean
  submitLabel: string
  /** What else can be done with something that exists already, such as deleting it. */
  children?: ReactNode
}

/** The sheet's last row, always in view: other actions on the left, saving on the right. */
export function FormSheetFooter({ children, ...props }: FormSheetFooterProps) {
  return (
    <footer className="grid gap-3 border-t px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {props.failure && <FieldError>{props.failure}</FieldError>}
      <div className="flex items-center justify-between gap-3">
        {children || <span />}
        <Button type="submit" form={props.formId} aria-disabled={props.isSubmitting}>
          {props.isSubmitting ? 'Saving…' : props.submitLabel}
        </Button>
      </div>
    </footer>
  )
}
