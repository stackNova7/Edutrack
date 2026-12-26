import { Link, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { Field, FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useCanResetPassword, useSignIn } from '@/lib/queries'
import { useForm } from '@/lib/use-form'
import { PasswordInput } from './password-input'
import { emailRule, passwordRule } from './rules'

export function SignInPage() {
  const signIn = useSignIn()
  const canReset = useCanResetPassword()
  const { state } = useLocation()
  const form = useForm({ email: '', password: '' }, { email: emailRule, password: passwordRule })

  return (
    <>
      <title>Sign in · EduTrack</title>
      <h1 className="text-3xl">Sign in</h1>
      <form
        noValidate
        className="mt-8 grid gap-5"
        onSubmit={form.submit((values) => signIn.mutateAsync(values))}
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
        <Field label="Password" error={form.errors.password}>
          {(control) => (
            <PasswordInput
              {...control}
              name="password"
              autoComplete="current-password"
              required
              value={form.values.password}
              onChange={(event) => form.set('password', event.target.value)}
              onBlur={() => form.blur('password')}
            />
          )}
        </Field>
        {form.failure && <FieldError>{form.failure}</FieldError>}
        <Button type="submit" aria-disabled={form.isSubmitting}>
          {form.isSubmitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
      <p className="mt-6 text-muted-foreground">
        New to EduTrack?{' '}
        <Link to="/signup" state={state} className="text-link">
          Create an account
        </Link>
      </p>
      {canReset.data && (
        <p className="mt-2">
          <Link to="/forgot-password" state={{ email: form.values.email }} className="text-link">
            Forgot your password?
          </Link>
        </p>
      )}
    </>
  )
}
