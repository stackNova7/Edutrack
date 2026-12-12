import { CheckIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { DropdownMenu } from 'radix-ui'
import type { ComponentProps, ReactNode } from 'react'

export const Menu = DropdownMenu.Root
export const MenuTrigger = DropdownMenu.Trigger
export const MenuRadioGroup = DropdownMenu.RadioGroup

export function MenuContent({ className, ...props }: ComponentProps<typeof DropdownMenu.Content>) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        sideOffset={6}
        collisionPadding={12}
        className={cn(
          'z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-56 overflow-y-auto rounded-lg border bg-popover p-1.5 text-popover-foreground shadow-lift duration-150 ease-out data-[state=closed]:animate-out data-[state=closed]:ease-in data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0',
          className,
        )}
        {...props}
      />
    </DropdownMenu.Portal>
  )
}

const item =
  'relative flex min-h-11 items-center gap-3 rounded-md px-3 select-none data-[highlighted]:bg-secondary data-[highlighted]:outline-2 data-[highlighted]:-outline-offset-2 data-[highlighted]:outline-ring [&_svg]:size-5 [&_svg]:shrink-0'

export const MenuItem = ({ className, ...props }: ComponentProps<typeof DropdownMenu.Item>) => (
  <DropdownMenu.Item className={cn(item, className)} {...props} />
)

const Tick = ({ children }: { children: ReactNode }) => (
  <>
    <span className="min-w-0 flex-1">{children}</span>
    <DropdownMenu.ItemIndicator>
      <CheckIcon aria-hidden weight="bold" />
    </DropdownMenu.ItemIndicator>
  </>
)

export const MenuRadioItem = ({
  children,
  ...props
}: ComponentProps<typeof DropdownMenu.RadioItem>) => (
  <DropdownMenu.RadioItem className={item} {...props}>
    <Tick>{children}</Tick>
  </DropdownMenu.RadioItem>
)

export const MenuCheckboxItem = ({
  children,
  ...props
}: ComponentProps<typeof DropdownMenu.CheckboxItem>) => (
  <DropdownMenu.CheckboxItem className={item} {...props}>
    <Tick>{children}</Tick>
  </DropdownMenu.CheckboxItem>
)

export const MenuLabel = (props: ComponentProps<typeof DropdownMenu.Label>) => (
  <DropdownMenu.Label className="px-3 pt-2.5 pb-1 text-sm text-muted-foreground" {...props} />
)

export const MenuSeparator = () => (
  <DropdownMenu.Separator className="-mx-1.5 my-1.5 h-px bg-border" />
)
