import { EyeIcon, EyeSlashIcon } from '@phosphor-icons/react'
import { type ComponentProps, useState } from 'react'
import { IconButton } from '@/components/ui/icon-button'
import { Input } from '@/components/ui/input'

/** A password field people can check before they send it. */
export function PasswordInput(props: ComponentProps<typeof Input>) {
  const [isShown, setIsShown] = useState(false)
  const Icon = isShown ? EyeSlashIcon : EyeIcon
  return (
    <div className="relative">
      <Input {...props} type={isShown ? 'text' : 'password'} className="pr-12" />
      <IconButton
        label={isShown ? 'Hide password' : 'Show password'}
        className="absolute top-0 right-0 text-muted-foreground"
        onClick={() => setIsShown(!isShown)}
      >
        <Icon aria-hidden />
      </IconButton>
    </div>
  )
}
