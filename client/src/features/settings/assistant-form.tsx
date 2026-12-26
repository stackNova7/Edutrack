import { Link } from 'react-router'
import { WhatIsSent } from '@/features/assistant/what-is-sent'
import { Choice } from '@/components/ui/choice'
import { FieldError } from '@/components/ui/field'
import { errorMessage } from '@/lib/api'
import { useUpdateMe, useUser } from '@/lib/queries'

/** Turns the assistant on or off, as soon as it's ticked. */
export function AssistantForm() {
  const { preferences } = useUser()
  const updateMe = useUpdateMe()
  const isOn = updateMe.isPending
    ? (updateMe.variables.preferences?.assistant ?? preferences.assistant)
    : preferences.assistant

  return (
    <div className="grid max-w-prose gap-2">
      <Choice
        type="checkbox"
        checked={isOn}
        onChange={({ target }) => updateMe.mutate({ preferences: { assistant: target.checked } })}
      >
        Use the assistant
      </Choice>
      {updateMe.isError && <FieldError>{errorMessage(updateMe.error)}</FieldError>}
      <WhatIsSent />
      <p>
        <Link to={{ pathname: '/privacy', hash: 'assistant' }} className="text-link">
          How the assistant uses your data
        </Link>
      </p>
    </div>
  )
}
