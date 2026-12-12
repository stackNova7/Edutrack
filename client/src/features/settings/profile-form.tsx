import { toast } from 'sonner'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/features/auth/password-input'
import { emailRule, nameRule } from '@/features/auth/rules'
import { useUpdateMe, useUser } from '@/lib/queries'
import type { User } from '@/lib/types'
import { useForm } from '@/lib/use-form'
import { SaveRow } from './section'
import { type SettingsFormProps, useReportDirty } from './use-report-dirty'

const savedValues = ({ name, email }: User) => ({ name, email, currentPassword: '' })

/** The name and email. A new email needs the current password, asked for only then. */
export function ProfileForm({ onDirtyChange }: SettingsFormProps) {
  const user = useUser()
  const updateMe = useUpdateMe()
  const isNewEmail = (email: string) => email.trim().toLowerCase() !== user.email

  const form = useForm(savedValues(user), {
    name: nameRule,
    email: emailRule,
    currentPassword: (password, { email }) =>
      isNewEmail(email) && !password
        ? 'Enter your current password to change your email.'
        : undefined,
  })
  useReportDirty(form.isDirty, onDirtyChange)

  return (
    <form
      noValidate
      className="grid max-w-md gap-5"
      onSubmit={form.submit(async ({ name, email, currentPassword }) => {
        const { user: saved } = await updateMe.mutateAsync({
          name: name.trim(),
          ...(isNewEmail(email) && { email: email.trim(), currentPassword }),
        })
        form.reset(savedValues(saved))
        toast.success('Profile saved')
      })}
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
      <Field label="Email" hint="You sign in with this address." error={form.errors.email}>
        {(control) => (
          <Input
            {...control}
            name="email"
            type="email"
            autoComplete="email"
            required
            value={form.values.email}
            onChange={({ target }) => {
              form.set('email', target.value)
              if (!isNewEmail(target.value)) form.set('currentPassword', '')
            }}
            onBlur={() => form.blur('email')}
          />
        )}
      </Field>
      {isNewEmail(form.values.email) && (
        <Field
          label="Current password"
          hint="Needed to change your email."
          error={form.errors.currentPassword}
        >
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
      )}
      <SaveRow label="Save profile" form={form} />
    </form>
  )
}
