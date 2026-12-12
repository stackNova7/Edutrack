import type { ComponentProps } from 'react'

/** A radio button or tick box with its words beside it, all one target. */
export const Choice = ({
  type,
  children,
  ...props
}: ComponentProps<'input'> & { type: 'radio' | 'checkbox' }) => (
  <label className="flex min-h-11 w-fit items-center gap-2.5">
    <input type={type} className="size-5 shrink-0 accent-(--focus)" {...props} />
    {children}
  </label>
)
