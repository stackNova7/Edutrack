// How the palette decides what fits the typed text and what comes first.

const wordsOf = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)

/** Whether every typed word is the start of a word in `label`: "my ta" finds "My Tasks". */
export function matches(typed: string, label: string) {
  const known = wordsOf(label)
  const wanted = wordsOf(typed)
  return wanted.length > 0 && wanted.every((word) => known.some((other) => other.startsWith(word)))
}

const hasText = (title: string, text: string) => title.toLowerCase().includes(text.toLowerCase())

/** Where the text is when the title doesn't have it, so the row doesn't look like a mistake. */
export function foundIn(thing: { title: string; instructions?: string | null }, text: string) {
  if (hasText(thing.title, text)) return undefined
  return hasText(thing.instructions ?? '', text)
    ? 'Found in its instructions'
    : 'Found in its notes'
}

/** Asks for more than fits, so there is something to choose from. The last changed come first. */
export const searchQuery = (text: string) =>
  new URLSearchParams({ q: text, sort: 'updated', order: 'desc', limit: '20' })

const SHOWN = 5

/**
 * The few results to show. The API also looks in notes, so what has the text in its title goes
 * first, and unfinished work goes before finished work.
 */
export function bestFirst<T extends { title: string }>(
  found: readonly T[],
  text: string,
  isDone: (thing: T) => boolean,
) {
  const rank = (thing: T) => (hasText(thing.title, text) ? 0 : 2) + (isDone(thing) ? 1 : 0)
  return [...found].sort((a, b) => rank(a) - rank(b)).slice(0, SHOWN)
}

/**
 * While the API looks for the text as it is now, the last results that still fit can stay.
 * The others would be wrong answers to choose by accident.
 */
export const stillFitting = <T extends { title: string }>(found: readonly T[], text: string) =>
  found.filter(({ title }) => hasText(title, text))

/**
 * The tab of My Tasks or Academics to show every result on. Both start on their open work, which
 * would be an empty list when everything found is done or handed in.
 */
export function sharedView(found: readonly { status: string }[]): Record<string, string> {
  const all = (status: string) => found.every((thing) => thing.status === status)
  if (all('completed')) return { view: 'done' }
  if (all('submitted')) return { view: 'submitted' }
  return {}
}
