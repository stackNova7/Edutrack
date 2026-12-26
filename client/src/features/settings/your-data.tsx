import { DownloadSimpleIcon, TrashIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { QuestionDialog } from '@/components/ui/dialog'
import { Field, FieldError } from '@/components/ui/field'
import { PasswordInput } from '@/features/auth/password-input'
import { errorMessage } from '@/lib/api'
import { useDeleteAccount, useDownloadData, useUser } from '@/lib/queries'
import { useForm } from '@/lib/use-form'

/** A copy of everything, and a way to leave. */
export function YourData() {
  const download = useDownloadData()
  const deleteAccount = useDeleteAccount()
  const [isAsking, setIsAsking] = useState(false)

  return (
    <div className="grid gap-6">
      <div className="grid max-w-prose justify-items-start gap-3">
        <h3 className="text-base">Download your data</h3>
        <p className="text-muted-foreground">
          One file with everything EduTrack keeps about you, except your password. It’s a JSON file:
          plain text that you can read and other programs can open.
        </p>
        <Button
          variant="outline"
          aria-disabled={download.isPending}
          onClick={() => {
            if (!download.isPending) download.mutate()
          }}
        >
          <DownloadSimpleIcon aria-hidden />
          {download.isPending ? 'Preparing…' : 'Download your data'}
        </Button>
        {download.isError && <FieldError>{errorMessage(download.error)}</FieldError>}
      </div>
      <div className="grid max-w-prose justify-items-start gap-3 border-t pt-6">
        <h3 className="text-base">Delete your account</h3>
        <p className="text-muted-foreground">
          This deletes your account and everything in it. Nobody can bring it back, including us.
        </p>
        <Button variant="danger" onClick={() => setIsAsking(true)}>
          <TrashIcon aria-hidden />
          Delete account
        </Button>
      </div>
      <QuestionDialog
        open={isAsking}
        onOpenChange={(isOpen) => {
          // Closing it wouldn't stop a deletion that is on its way.
          if (!deleteAccount.isPending) setIsAsking(isOpen)
        }}
        title="Delete your account?"
        description="Your tasks, coursework, habits, goals, notes and settings go with it, on every device. If you want a copy, download your data first."
      >
        <DeleteAccountForm
          onDelete={deleteAccount.mutateAsync}
          onCancel={() => {
            if (!deleteAccount.isPending) setIsAsking(false)
          }}
        />
      </QuestionDialog>
    </div>
  )
}

interface DeleteAccountFormProps {
  onDelete: (input: { currentPassword: string }) => Promise<unknown>
  onCancel: () => void
}

function DeleteAccountForm({ onDelete, onCancel }: DeleteAccountFormProps) {
  const { email } = useUser()
  const form = useForm(
    { currentPassword: '' },
    { currentPassword: (password) => (password ? undefined : 'Enter your password.') },
  )
  return (
    <form noValidate className="mt-5 grid gap-5" onSubmit={form.submit(onDelete)}>
      {/* Tells a password manager which account to fill in. */}
      <input type="text" autoComplete="username" value={email} readOnly hidden />
      <Field label="Your password" error={form.errors.currentPassword}>
        {(control) => (
          <PasswordInput
            {...control}
            name="currentPassword"
            autoComplete="current-password"
            required
            data-autofocus
            value={form.values.currentPassword}
            onChange={(event) => form.set('currentPassword', event.target.value)}
          />
        )}
      </Field>
      {form.failure && <FieldError>{form.failure}</FieldError>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" aria-disabled={form.isSubmitting} onClick={onCancel}>
          Keep account
        </Button>
        <Button type="submit" variant="danger" aria-disabled={form.isSubmitting}>
          {form.isSubmitting ? 'Deleting…' : 'Delete account'}
        </Button>
      </div>
    </form>
  )
}
