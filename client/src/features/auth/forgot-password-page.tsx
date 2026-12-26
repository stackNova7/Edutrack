import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { Field, FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ContactEmail } from '@/features/site/legal-page'
import { useCanResetPassword, useForgotPassword } from '@/lib/queries'
import { useForm } from '@/lib/use-form'
import { emailRule } from './rules'

const BackToSignIn = () => (
  <p className="mt-6">
    <Link to="/signin" className="text-link">
      Back to sign in
    </Link>
  </p>
)

export function ForgotPasswordPage() {
  const canReset = useCanResetPassword()
  const forgot = useForgotPassword()
  const [sentTo, setSentTo] = useState<string>()
  const typed = (useLocation().state as { email?: unknown } | null)?.email
  const form = useForm({ email: typeof typed === 'string' ? typed : '' }, { email: emailRule })

  if (sentTo) return <EmailSent to={sentTo} onAgain={() => setSentTo(undefined)} />

  return (
    <>
      <title>Forgot your password? · EduTrack</title>
      <h1 className="text-3xl">Forgot your password?</h1>
      {canReset.data === false ? (
        <p className="mt-4 text-muted-foreground">
          EduTrack can’t send emails here yet. Write to <ContactEmail /> from the address you signed
          up with, and we’ll help you back in.
        </p>
      ) : (
        <>
          <p className="mt-4 text-muted-foreground">
            We’ll email you a link for choosing a new one.
          </p>
          <form
            noValidate
            className="mt-6 grid gap-5"
            onSubmit={form.submit(async ({ email }) => {
              await forgot.mutateAsync({ email })
              setSentTo(email.trim())
            })}
          >
            <Field label="Email" error={form.errors.email}>
              {(control) => (
                <Input
                  {...control}
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={form.values.email}
                  onChange={(event) => form.set('email', event.target.value)}
                  onBlur={() => form.blur('email')}
                />
              )}
            </Field>
            {form.failure && <FieldError>{form.failure}</FieldError>}
            <Button type="submit" aria-disabled={form.isSubmitting}>
              {form.isSubmitting ? 'Sending the link…' : 'Email me a link'}
            </Button>
          </form>
        </>
      )}
      <BackToSignIn />
    </>
  )
}

/** Says "if": the API doesn't tell whether an address has an account. */
function EmailSent({ to, onAgain }: { to: string; onAgain: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])
  return (
    <>
      <title>Check your email · EduTrack</title>
      <h1 ref={heading} tabIndex={-1} className="text-3xl focus-visible:outline-none">
        Check your email
      </h1>
      <p className="mt-4">
        If <strong className="break-words">{to}</strong> has an account, a link is on its way. It
        works once, for an hour.
      </p>
      <p className="mt-3 text-muted-foreground">
        If nothing comes within a few minutes, look in your spam folder and check the address.
      </p>
      <Button variant="outline" className="mt-6" onClick={onAgain}>
        Send it again
      </Button>
      <BackToSignIn />
    </>
  )
}
