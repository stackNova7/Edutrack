import { Tooltip } from 'radix-ui'
import type { ComponentProps, ReactNode } from 'react'
import { Button } from './button'

type IconButtonProps = Omit<ComponentProps<typeof Button>, 'size' | 'asChild' | 'aria-label'> & {
  /** Names the button for screen readers, and shows beside it on hover and keyboard focus. */
  label: string
}

/** Goes around every screen with icon buttons, so their tooltips share one delay. */
export const Tooltips = ({ children }: { children: ReactNode }) => (
  <Tooltip.Provider delayDuration={300}>{children}</Tooltip.Provider>
)

/** A square button that shows only an icon. Needs `Tooltips` somewhere around it. */
export function IconButton({ label, variant = 'ghost', ...props }: IconButtonProps) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <Button size="icon" variant={variant} aria-label={label} {...props} />
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          sideOffset={4}
          collisionPadding={8}
          className="z-50 max-w-64 rounded-sm bg-foreground px-2 py-1 text-sm font-medium break-words text-background"
        >
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
