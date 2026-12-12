import { useCallback, useState } from 'react'
import { toast } from 'sonner'
import { useLeaveWarning } from './use-leave-warning'

/** The state behind a `FormSheet`. `open` takes whatever the form inside it needs to start. */
export function useFormSheet<Opened>() {
  const [opened, setOpened] = useState<{ key: number; value: Opened }>()
  const [isOpen, setIsOpen] = useState(false)
  const [isDirty, setIsDirty] = useState(false)
  useLeaveWarning(isOpen && isDirty)

  const open = useCallback((value: Opened) => {
    // Messages from before would cover the sheet on a phone.
    toast.dismiss()
    // A new key starts the form afresh, even for the same thing.
    setOpened((last) => ({ value, key: (last?.key ?? 0) + 1 }))
    setIsDirty(false)
    setIsOpen(true)
  }, [])
  const close = useCallback(() => setIsOpen(false), [])

  return { opened, isOpen, isDirty, open, close, setIsDirty }
}

export type FormSheetState<Opened> = ReturnType<typeof useFormSheet<Opened>>
