import { createContext, use } from 'react'

interface Assistant {
  /** False when this EduTrack has no AI service. Then nothing offers the assistant. */
  isAvailable: boolean
  open: () => void
}

export const AssistantContext = createContext<Assistant | null>(null)

export function useAssistant(): Assistant {
  const assistant = use(AssistantContext)
  if (!assistant) throw new Error('useAssistant needs an AssistantProvider around it')
  return assistant
}
