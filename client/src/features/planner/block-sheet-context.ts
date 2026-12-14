import { createContext, useContext } from 'react'
import type { Block, Task } from '@/lib/types'

/** What a new block starts with. Without a time, it gets the first free hour of its day. */
export interface BlockStart {
  title?: string | undefined
  date?: string | undefined
  time?: { start: string; end: string }
  /** The task the time is for. */
  task?: Task
}

interface BlockSheetActions {
  addBlock: (start?: BlockStart) => void
  editBlock: (block: Block) => void
}

export const BlockSheetContext = createContext<BlockSheetActions | null>(null)

/** Opens the one sheet for time blocks the whole app shares. */
export function useBlockSheet() {
  const actions = useContext(BlockSheetContext)
  if (!actions) throw new Error('useBlockSheet needs BlockSheetContext above it')
  return actions
}
