/** The list with one item a place earlier or later. At either end it comes back as it was. */
export function moved<Item>(list: Item[], index: number, step: -1 | 1) {
  const item = list[index]
  const neighbour = list[index + step]
  if (item === undefined || neighbour === undefined) return list
  return list.with(index, neighbour).with(index + step, item)
}
