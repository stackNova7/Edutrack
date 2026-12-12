import { CaretDownIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import type { ComponentProps } from 'react'

// 16px text stops iOS from zooming the page when a field is focused.
const control =
  'w-full min-w-0 rounded-md border border-input bg-card px-4 text-base text-foreground transition-colors duration-150 placeholder:text-muted-foreground hover:border-foreground disabled:opacity-55 aria-invalid:border-2 aria-invalid:border-destructive'

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(control, 'h-11', className)} {...props} />
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(control, 'field-sizing-content min-h-24 py-2.5', className)}
      {...props}
    />
  )
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return (
    <div className="relative">
      <select className={cn(control, 'h-11 appearance-none pr-10', className)} {...props} />
      <CaretDownIcon
        aria-hidden
        weight="bold"
        className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </div>
  )
}
