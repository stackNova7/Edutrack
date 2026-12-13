import { GearSixIcon, SignOutIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { Link } from 'react-router'
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from '@/components/ui/menu'
import { type Theme, THEME_LABELS, useShortcutSetting, useTheme } from '@/lib/device-settings'
import { useSignOut, useUser } from '@/lib/queries'

const initials = (name: string) => {
  const words = name.trim().split(/\s+/)
  const letters = [words[0], words.length > 1 ? words.at(-1) : undefined]
  return letters
    .map((word) => [...(word ?? '')][0] ?? '')
    .join('')
    .toUpperCase()
}

/** Who is signed in, how the app looks on this device, and signing out. */
export function AccountMenu({ compact = false }: { compact?: boolean }) {
  const user = useUser()
  const signOut = useSignOut()
  const [theme, setTheme] = useTheme()
  const [shortcuts, setShortcuts] = useShortcutSetting()

  return (
    <Menu>
      <MenuTrigger
        className={cn(
          'flex min-h-11 items-center gap-3 rounded-md text-left transition-colors duration-150 hover:bg-foreground/7 data-[state=open]:bg-foreground/7',
          compact ? 'w-11 justify-center' : 'w-full p-2 max-lg:justify-center',
        )}
      >
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-full bg-foreground text-sm font-semibold text-background"
        >
          {initials(user.name)}
        </span>
        <span
          className={cn('min-w-0 truncate font-medium', compact ? 'sr-only' : 'max-lg:sr-only')}
        >
          {user.name}
          <span className="sr-only">: account and display</span>
        </span>
      </MenuTrigger>
      <MenuContent align={compact ? 'end' : 'start'} className="w-72">
        <div className="px-3 py-2">
          <p className="truncate font-semibold">{user.name}</p>
          <p className="truncate text-sm text-muted-foreground">{user.email}</p>
        </div>
        <MenuSeparator />
        <MenuLabel>Colours</MenuLabel>
        <MenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as Theme)}>
          {(Object.keys(THEME_LABELS) as Theme[]).map((value) => (
            <MenuRadioItem key={value} value={value} onSelect={(event) => event.preventDefault()}>
              {THEME_LABELS[value]}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        {!compact && (
          <>
            <MenuLabel>Keyboard</MenuLabel>
            <MenuCheckboxItem
              checked={shortcuts === 'on'}
              onCheckedChange={(on) => setShortcuts(on ? 'on' : 'off')}
              onSelect={(event) => event.preventDefault()}
            >
              N adds something new, / searches the list
            </MenuCheckboxItem>
          </>
        )}
        <MenuSeparator />
        <MenuItem asChild>
          <Link to="/settings">
            <GearSixIcon aria-hidden />
            Settings
          </Link>
        </MenuItem>
        <MenuItem onSelect={() => signOut.mutate()}>
          <SignOutIcon aria-hidden />
          Sign out
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}
