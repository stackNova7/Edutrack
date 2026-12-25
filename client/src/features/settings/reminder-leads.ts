const counted = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'} before`

/** "30 minutes before", "2 hours before", "1 day before". */
export function leadLabel(minutes: number) {
  if (minutes === 0) return 'When it starts'
  if (minutes % 1440 === 0) return counted(minutes / 1440, 'day')
  if (minutes % 60 === 0) return counted(minutes / 60, 'hour')
  return counted(minutes, 'minute')
}

/** The usual choices, with the saved one in its place when it isn't among them. */
export const leadOptions = (choices: number[], saved: number) =>
  [...new Set([...choices, saved])]
    .sort((a, b) => a - b)
    .map((minutes) => ({ minutes, label: leadLabel(minutes) }))
