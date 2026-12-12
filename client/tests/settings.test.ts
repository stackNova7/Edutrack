import { describe, expect, it } from 'vitest'
import { CATEGORY_COLORS, nextColor } from '../src/features/settings/category-colors'
import { moved } from '../src/features/settings/moved'

describe('nextColor', () => {
  it('skips the colours already in use', () => {
    expect(nextColor([])).toBe(CATEGORY_COLORS[0].value)
    expect(nextColor([CATEGORY_COLORS[0].value, CATEGORY_COLORS[2].value])).toBe(
      CATEGORY_COLORS[1].value,
    )
  })

  it('still has one to give when they are all in use', () => {
    const all = CATEGORY_COLORS.map(({ value }) => value)
    expect(all).toContain(nextColor(all))
  })
})

describe('moved', () => {
  const list = ['a', 'b', 'c']

  it('swaps an item with its neighbour and leaves the original list alone', () => {
    expect(moved(list, 1, -1)).toEqual(['b', 'a', 'c'])
    expect(moved(list, 1, 1)).toEqual(['a', 'c', 'b'])
    expect(list).toEqual(['a', 'b', 'c'])
  })

  it('gives the same list back at either end, so nothing is sent', () => {
    expect(moved(list, 0, -1)).toBe(list)
    expect(moved(list, 2, 1)).toBe(list)
  })
})
