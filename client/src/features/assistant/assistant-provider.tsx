import { type ReactNode, useMemo, useState } from 'react'
import { useAssistantState } from '@/lib/queries'
import { AssistantContext } from './assistant-context'
import { AssistantPanel } from './assistant-panel'
import { useConversation } from './use-conversation'

/** Lets every screen inside it open the assistant. Closing the panel keeps the conversation. */
export function AssistantProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const conversation = useConversation()
  const isAvailable = useAssistantState().data?.isAvailable ?? false
  const assistant = useMemo(() => ({ isAvailable, open: () => setIsOpen(true) }), [isAvailable])

  return (
    <AssistantContext value={assistant}>
      {children}
      <AssistantPanel open={isOpen} onOpenChange={setIsOpen} conversation={conversation} />
    </AssistantContext>
  )
}
