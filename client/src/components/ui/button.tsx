import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'
import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'

const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-semibold whitespace-nowrap transition-colors duration-150 ease-out disabled:opacity-55 aria-disabled:opacity-55 [&_svg]:size-5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        // Orange marks the one main action on a screen.
        primary: 'bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary',
        outline:
          'border border-input bg-card text-foreground hover:border-foreground active:bg-secondary',
        ghost: 'text-foreground hover:bg-foreground/7 active:bg-foreground/12',
        danger:
          'border border-destructive bg-card text-destructive hover:bg-destructive/10 active:bg-destructive/15',
      },
      // Every size keeps a 44px target for thumbs.
      size: {
        default: 'h-11 px-4 text-base',
        small: 'h-11 px-3 text-sm',
        icon: 'size-11',
      },
    },
    defaultVariants: { variant: 'primary', size: 'default' },
  },
)

type ButtonProps = ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }

/** A button, or with `asChild` the link inside it. `type` is "button" unless you say otherwise. */
export function Button({ className, variant, size, asChild, ...props }: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), className)
  return asChild ? (
    <Slot.Root className={classes} {...props} />
  ) : (
    <button type="button" className={classes} {...props} />
  )
}
