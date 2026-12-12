import { createContext, useContext } from 'react'
import type { AcademicItem } from '@/lib/types'

interface ItemSheetActions {
  /** Opens an empty sheet, with the subject filled in when the list is showing only one. */
  addItem: (subjectId?: string) => void
  editItem: (item: AcademicItem) => void
}

export const ItemSheetContext = createContext<ItemSheetActions | null>(null)

/** Opens the one coursework sheet the whole app shares. */
export function useItemSheet() {
  const actions = useContext(ItemSheetContext)
  if (!actions) throw new Error('useItemSheet needs ItemSheetContext above it')
  return actions
}
