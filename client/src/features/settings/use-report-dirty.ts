import { useEffect } from 'react'

export interface SettingsFormProps {
  onDirtyChange: (isDirty: boolean) => void
}

/** Tells the settings page about unsaved changes, so it can ask before someone leaves. */
export function useReportDirty(isDirty: boolean, onDirtyChange: (isDirty: boolean) => void) {
  useEffect(() => onDirtyChange(isDirty), [isDirty, onDirtyChange])
}
