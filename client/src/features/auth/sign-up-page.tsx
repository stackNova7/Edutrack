import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { Field, FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { browserTimeZone } from '@/lib/dates'
import { useSignUp } from '@/lib/queries'
import { useForm } from '@/lib/use-form'
import { PasswordInput } from './password-input'
import { emailRule, nameRule, newPasswordRule } from './rules'

/** Opens beside the form, so what has been typed into it stays. */
const NewTabLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} target="_blank" className="text-link">
    {children}
    <span className="sr-only"> (opens in a new tab)</span>
  </Link>
)

export function SignUpPage() {
  const signUp = useSignUp()
  const { state } = useLocation()
  const form = useForm(
    { name: '', email: '', password: '' },
    { name: nameRule, email: emailRule, password: newPasswordRule },
  )

  return (
    <>
      <title>Create your account · EduTrack</title>
      <h1 className="text-3xl">Create your account</h1>
      <form
        noValidate
        className="mt-8 grid gap-5"
        onSubmit={form.submit((values) =>
          signUp.mutateAsync({ ...values, timeZone: browserTimeZone() }),
        )}
      >
        <Field label="Name" error={form.errors.name}>
          {(control) => (
            <Input
              {...control}
              name="name"
              autoComplete="name"
              required
              value={form.values.name}
              onChange={(event) => form.set('name', event.target.value)}
              onBlur={() => form.blur('name')}
            />
          )}
        </Field>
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
        <Field label="Password" hint="At least 8 characters." error={form.errors.password}>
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
        <p className="text-sm text-muted-foreground">
          By creating an account you agree to the{' '}
          <NewTabLink to="/terms">Terms of Service</NewTabLink>. The{' '}
          <NewTabLink to="/privacy">Privacy Policy</NewTabLink> says what we keep about you.
        </p>
        <Button type="submit" aria-disabled={form.isSubmitting}>
          {form.isSubmitting ? 'Creating your account…' : 'Create account'}
        </Button>
      </form>
      <p className="mt-6 text-muted-foreground">
        Already have an account?{' '}
        <Link to="/signin" state={state} className="text-link">
          Sign in
        </Link>
      </p>
    </>
  )
}
