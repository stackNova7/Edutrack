import { cn } from 'cn'
import { dayTab, WeekStrip } from '@/components/day-tab'
import type { Bucket } from './analytics-view'

export interface Series {
  name: string
  /** A background class: the bar's colour, and its key's. */
  color: string
  valueOf: (bucket: Bucket) => number
  /** How a value reads above its bar and to screen readers. */
  format: (value: number) => string
}

interface BarChartProps {
  buckets: Bucket[]
  series: Series[]
  /** Values sit above the bars when there is room for them. */
  showValues?: boolean
}

/**
 * Bars standing on a line, the shape of EduTrack's week strip: one group per day or week, one bar
 * per series. Screen readers hear each group as a sentence instead.
 */
export function BarChart({ buckets, series, showValues = series.length === 1 }: BarChartProps) {
  const most = Math.max(1, ...buckets.flatMap((bucket) => series.map((s) => s.valueOf(bucket))))
  const columns = { gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }
  return (
    <div className="mt-4">
      {series.length > 1 && (
        <ul aria-hidden className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {series.map((s) => (
            <li key={s.name} className="flex items-center gap-2">
              <span className={cn('size-2.5 rounded-xs', s.color)} />
              {s.name}
            </li>
          ))}
        </ul>
      )}
      <WeekStrip className="h-28 border-input" style={columns}>
        {buckets.map((bucket) => (
          <li key={bucket.key} className="flex h-full items-end justify-center gap-0.5 sm:gap-1">
            <span className="sr-only">
              {bucket.name}:{' '}
              {series
                .map((s) => `${s.format(s.valueOf(bucket))} ${s.name.toLowerCase()}`)
                .join(', ')}
            </span>
            {series.map((s) => {
              const value = s.valueOf(bucket)
              return (
                <span
                  key={s.name}
                  aria-hidden
                  className="grid h-full max-w-12 min-w-0 flex-1 content-end justify-items-center gap-1"
                >
                  {showValues && value > 0 && (
                    <span className="text-sm font-semibold tabular-nums">{s.format(value)}</span>
                  )}
                  {value > 0 && (
                    <span
                      className={cn(dayTab, 'w-full border-0', s.color)}
                      style={{ height: `${0.375 + (value / most) * 4.5}rem` }}
                    />
                  )}
                </span>
              )
            })}
          </li>
        ))}
      </WeekStrip>
      <ol aria-hidden className="mt-1.5 grid gap-1 text-center text-sm sm:gap-1.5" style={columns}>
        {buckets.map((bucket) => (
          <li
            key={bucket.key}
            className={cn('truncate', bucket.isCurrent ? 'font-semibold' : 'text-muted-foreground')}
          >
            {bucket.label}
          </li>
        ))}
      </ol>
    </div>
  )
}
