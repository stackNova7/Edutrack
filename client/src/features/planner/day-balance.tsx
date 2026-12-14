import { CategoryDot } from '@/features/tasks/task-details'
import { durationLabel } from '@/lib/dates'
import type { Block } from '@/lib/types'
import { type Balance, dayBalance } from './timeline'

/** Answers "how much of what I planned did I get done?", in all and by category. */
export function DayBalance({ blocks }: { blocks: Block[] }) {
  const { parts, ...total } = dayBalance(blocks)
  return (
    <section aria-labelledby="balance-heading">
      <h2 id="balance-heading" className="text-xl">
        Planned and done
      </h2>
      <ul className="mt-3 grid gap-4">
        <li>
          <Amounts name="Whole day" {...total} />
        </li>
        {parts.length > 1 &&
          parts.map(({ category, ...part }) => (
            <li key={category?.id ?? 'none'}>
              <Amounts name={category?.name ?? 'No category'} color={category?.color} {...part} />
            </li>
          ))}
      </ul>
    </section>
  )
}

interface AmountsProps extends Balance {
  name: string
  color?: string | undefined
}

const Amounts = ({ name, color, planned, done }: AmountsProps) => (
  <>
    <p className="flex items-baseline justify-between gap-3">
      <span className="flex min-w-0 items-center gap-2 font-medium">
        {color && <CategoryDot color={color} />}
        <span className="truncate">{name}</span>
      </span>
      <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
        {durationLabel(done)} of {durationLabel(planned)}
      </span>
    </p>
    <span aria-hidden className="mt-1.5 block h-2 overflow-clip rounded-full bg-foreground/10">
      <span
        className="block h-full rounded-full bg-primary"
        style={{ width: `${(done / planned) * 100}%` }}
      />
    </span>
  </>
)
