import { Link, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, FieldError } from '@/components/ui/field'
import { useResetPassword } from '@/lib/queries'
import { useForm } from '@/lib/use-form'
import { PasswordInput } from './password-input'
import { newPasswordRule } from './rules'

const AskForLink = () => (
  <p className="mt-6">
    <Link to="/forgot-password" className="text-link">
      Ask for a new link
    </Link>
  </p>
)

/** Where the link in the "forgot password" email leads. Its secret is the part after the #. */
export function ResetPasswordPage() {
  const token = useLocation().hash.slice(1)
  const navigate = useNavigate()
  const reset = useResetPassword()
  const form = useForm({ password: '' }, { password: newPasswordRule })

  return (
    <>
      <title>Choose a new password · EduTrack</title>
      <h1 className="text-3xl">Choose a new password</h1>
      {token ? (
        <>
          <p className="mt-4 text-muted-foreground">
            You’ll be signed out everywhere and can sign in with the new one.
          </p>
          <form
            noValidate
            className="mt-6 grid gap-5"
            onSubmit={form.submit(async ({ password }) => {
              await reset.mutateAsync({ token, password })
              toast.success('Your password is changed', {
                description: 'Sign in with the new one.',
              })
              await navigate('/signin', { replace: true })
            })}
          >
            <Field label="New password" hint="At least 8 characters." error={form.errors.password}>
              {(control) => (
                <PasswordInput
                  {...control}
                  name="password"
                  autoComplete="new-password"
                  required
                  value={form.values.password}
                  onChange={(event) => form.set('password', event.target.value)}
                  onBlur={() => form.blur('password')}
                />
              )}
            </Field>
            {form.failure && <FieldError>{form.failure}</FieldError>}
            <Button type="submit" aria-disabled={form.isSubmitting}>
              {form.isSubmitting ? 'Saving…' : 'Save new password'}
            </Button>
          </form>
          {form.failure && <AskForLink />}
        </>
      ) : (
        <>
          <p className="mt-4 text-muted-foreground">
            Part of the link is missing. Open it from the email again, or copy all of it.
          </p>
          <AskForLink />
        </>
      )}
    </>
  )
}
