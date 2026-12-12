import { CheckIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { CATEGORY_COLORS } from './category-colors'

const swatch =
  'grid size-11 place-items-center rounded-full border-4 border-card text-white ring-1 ring-foreground/25 hover:ring-2 has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring'
const chosen = 'ring-3 ring-foreground hover:ring-3'

interface ColorFieldProps {
  value: string
  onChange: (color: string) => void
}

/** Ten colours to pick from, and a way to mix another. */
export function ColorField({ value, onChange }: ColorFieldProps) {
  const isMixed = !CATEGORY_COLORS.some((color) => color.value === value)
  return (
    <fieldset>
      <legend className="text-sm font-semibold">Colour</legend>
      <div className="mt-3 grid w-fit grid-cols-5 gap-3 px-1">
        {CATEGORY_COLORS.map((color) => (
          <label
            key={color.value}
            title={color.name}
            className={cn(swatch, value === color.value && chosen)}
            style={{ backgroundColor: color.value }}
          >
            <input
              type="radio"
              name="color"
              className="sr-only"
              checked={value === color.value}
              onChange={() => onChange(color.value)}
            />
            <span className="sr-only">{color.name}</span>
            {value === color.value && <CheckIcon aria-hidden weight="bold" className="size-5" />}
          </label>
        ))}
      </div>
      <label className="mt-3 flex min-h-11 w-fit items-center gap-3">
        <input
          type="color"
          className="size-11 shrink-0 rounded-md border border-input bg-card p-1.5 hover:border-foreground"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        {isMixed ? 'Your own colour' : 'Mix your own'}
      </label>
    </fieldset>
  )
}
