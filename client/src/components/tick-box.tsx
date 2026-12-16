import { CheckIcon } from '@phosphor-icons/react'
import { cn } from 'cn'

interface TickBoxProps {
  label: string
  checked: boolean
  onChange: () => void
  /** For a label elsewhere that ticks it too. */
  id?: string
  className?: string
}

/** A round tick box with a 44px target. */
export const TickBox = ({ label, checked, onChange, id, className }: TickBoxProps) => (
  <label className={cn('relative z-10 grid size-11 shrink-0 place-items-center', className)}>
    <input
      id={id}
      type="checkbox"
      aria-label={label}
      checked={checked}
      onChange={onChange}
      className="peer size-6 appearance-none rounded-full border-2 border-input bg-card transition-colors duration-150 checked:border-primary checked:bg-primary hover:border-foreground checked:hover:border-primary"
    />
    <CheckIcon
      aria-hidden
      weight="bold"
      className="pointer-events-none absolute size-3.5 text-primary-foreground opacity-0 peer-checked:opacity-100"
    />
  </label>
)
