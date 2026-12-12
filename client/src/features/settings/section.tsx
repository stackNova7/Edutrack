import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { Card } from '@/components/ui/status'

interface SectionProps {
  /** Its place in the page address, after the #. */
  id: string
  title: string
  intro?: string
  children: ReactNode
}

/** One group of settings under its own heading. */
export const Section = ({ id, title, intro, children }: SectionProps) => (
  <Card
    id={id}
    tabIndex={-1}
    aria-labelledby={`${id}-heading`}
    className="scroll-mt-5 p-5 md:scroll-mt-9"
  >
    <h2 id={`${id}-heading`} className="text-xl">
      {title}
    </h2>
    {intro && <p className="mt-1 text-muted-foreground">{intro}</p>}
    <div className="mt-5">{children}</div>
  </Card>
)

interface SaveRowProps {
  label: string
  form: { isDirty: boolean; isSubmitting: boolean; failure: string | undefined }
}

/** The end of a settings form. Its button turns orange once there is something to save. */
export const SaveRow = ({ label, form }: SaveRowProps) => (
  <div className="grid gap-3">
    {form.failure && <FieldError>{form.failure}</FieldError>}
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button
        type="submit"
        variant={form.isDirty ? 'primary' : 'outline'}
        aria-disabled={form.isSubmitting}
      >
        {form.isSubmitting ? 'Saving…' : label}
      </Button>
      {form.isDirty && !form.isSubmitting && (
        <p className="text-sm text-muted-foreground">Not saved yet</p>
      )}
    </div>
  </div>
)
