import { toast } from 'sonner'
import { Field } from '@/components/ui/field'
import { PasswordInput } from '@/features/auth/password-input'
import { newPasswordRule } from '@/features/auth/rules'
import { useChangePassword, useUser } from '@/lib/queries'
import { useForm } from '@/lib/use-form'
import { SaveRow } from './section'

const EMPTY = { currentPassword: '', newPassword: '' }

/** What happened to the person's other devices, when there were any. */
const signedOutOf = (others: number) =>
  others === 0
    ? undefined
    : others === 1
      ? 'You’re signed out on your other device.'
      : `You’re signed out on your ${others} other devices.`

export function PasswordForm() {
  const { email } = useUser()
  const changePassword = useChangePassword()
  const form = useForm(EMPTY, {
    currentPassword: (password) => (password ? undefined : 'Enter your current password.'),
    newPassword: (password, { currentPassword }) =>
      newPasswordRule(password) ??
      (password === currentPassword
        ? 'Choose a password different from your current one.'
        : undefined),
  })

  return (
    <form
      noValidate
      className="grid max-w-md gap-5"
      onSubmit={form.submit(async (values) => {
        const { otherSessionsEnded } = await changePassword.mutateAsync(values)
        form.reset(EMPTY)
        toast.success('Password changed', { description: signedOutOf(otherSessionsEnded) })
      })}
    >
      {/* Tells a password manager which account to update. */}
      <input type="text" autoComplete="username" value={email} readOnly hidden />
      <Field label="Current password" error={form.errors.currentPassword}>
        {(control) => (
          <PasswordInput
            {...control}
            name="currentPassword"
            autoComplete="current-password"
            required
            value={form.values.currentPassword}
            onChange={(event) => form.set('currentPassword', event.target.value)}
            onBlur={() => form.blur('currentPassword')}
          />
        )}
      </Field>
      <Field label="New password" hint="At least 8 characters." error={form.errors.newPassword}>
        {(control) => (
          <PasswordInput
            {...control}
            name="newPassword"
            autoComplete="new-password"
            required
            value={form.values.newPassword}
            onChange={(event) => form.set('newPassword', event.target.value)}
            onBlur={() => form.blur('newPassword')}
          />
        )}
      </Field>
      <SaveRow label="Change password" form={form} />
    </form>
  )
}
