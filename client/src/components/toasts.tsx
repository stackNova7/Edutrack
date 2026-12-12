import { CheckCircleIcon, WarningCircleIcon } from '@phosphor-icons/react'
import type { CSSProperties } from 'react'
import { Toaster } from 'sonner'
import { useTheme } from '@/lib/device-settings'

/** Short confirmations. On a phone they sit above the bottom navigation. */
export function Toasts() {
  const [theme] = useTheme()
  return (
    <Toaster
      theme={theme}
      position="bottom-right"
      mobileOffset={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom))' }}
      icons={{
        success: <CheckCircleIcon aria-hidden weight="fill" className="size-5" />,
        error: <WarningCircleIcon aria-hidden weight="fill" className="size-5 text-destructive" />,
      }}
      toastOptions={{
        classNames: {
          toast: 'font-sans! text-sm!',
          actionButton:
            'h-11! rounded-md! bg-secondary! px-3! text-sm! font-semibold! text-foreground!',
        },
      }}
      style={
        {
          '--normal-bg': 'var(--card)',
          '--normal-text': 'var(--ink)',
          '--normal-border': 'var(--hairline)',
          '--border-radius': '16px',
        } as CSSProperties
      }
    />
  )
}
