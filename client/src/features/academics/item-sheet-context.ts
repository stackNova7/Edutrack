import { createContext, useContext } from 'react'
import type { AcademicItem } from '@/lib/types'

/** What new coursework starts with: the subject or the day being looked at, or a typed title. */
export interface ItemStart {
  title?: string | undefined
  subjectId?: string | undefined
  date?: string | undefined
}

interface ItemSheetActions {
  addItem: (start?: ItemStart) => void
  editItem: (item: AcademicItem) => void
}

export const ItemSheetContext = createContext<ItemSheetActions | null>(null)

/** Opens the one coursework sheet the whole app shares. */
export function useItemSheet() {
  const actions = useContext(ItemSheetContext)
  if (!actions) throw new Error('useItemSheet needs ItemSheetContext above it')
  return actions
}
