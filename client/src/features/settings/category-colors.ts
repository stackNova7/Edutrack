/** The colours on offer for a category. People can also mix their own. */
export const CATEGORY_COLORS = [
  { name: 'Blue', value: '#2563eb' },
  { name: 'Purple', value: '#9333ea' },
  { name: 'Green', value: '#059669' },
  { name: 'Red', value: '#dc2626' },
  { name: 'Amber', value: '#d97706' },
  { name: 'Teal', value: '#0891b2' },
  { name: 'Pink', value: '#db2777' },
  { name: 'Lime', value: '#65a30d' },
  { name: 'Indigo', value: '#4f46e5' },
  { name: 'Stone', value: '#78716c' },
] as const

/** A colour for a new category: the first one that isn't used yet. */
export function nextColor(used: string[]) {
  const free = CATEGORY_COLORS.find(({ value }) => !used.includes(value))
  return (free ?? CATEGORY_COLORS[9]).value
}
