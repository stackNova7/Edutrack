import { useRef, useState } from 'react'
import { errorMessage } from '@/lib/api'
import {
  type TaskChange,
  useAskAssistant,
  useCreateAcademicItem,
  useCreateTask,
  useUpdateAcademicItem,
  useUpdateTask,
} from '@/lib/queries'
import type { AcademicInput, Suggestion } from '@/lib/types'
import { historyFor, type Outcome, type Outcomes, type Turn } from './conversation'

/**
 * The conversation, kept only while EduTrack is open in this tab. Accepting a suggestion saves it
 * the same way the task and coursework forms do.
 */
export function useConversation() {
  const [turns, setTurns] = useState<Turn[]>([])
  const [outcomes, setOutcomes] = useState<Outcomes>({})
  const lastId = useRef(0)
  const asking = useAskAssistant()
  const createTask = useCreateTask()
  const updateTask = useUpdateTask()
  const createItem = useCreateAcademicItem()
  const updateItem = useUpdateAcademicItem()

  async function ask(question: string) {
    lastId.current += 1
    const id = lastId.current
    const update = (change: Partial<Turn>) =>
      setTurns((all) => all.map((turn) => (turn.id === id ? { ...turn, ...change } : turn)))
    // A question that failed makes way for the next try.
    const answered = turns.filter(({ answer }) => answer)
    setTurns([...answered, { id, question }])
    try {
      const { text, suggestions } = await asking.mutateAsync(
        historyFor(answered, outcomes, question),
      )
      update({ answer: { text, suggestions } })
    } catch (error) {
      update({ failure: errorMessage(error) })
    }
  }

  async function save({ kind, workId, input }: Suggestion): Promise<string> {
    if (kind === 'task') {
      const { task } = workId
        ? await updateTask.mutateAsync({ ...input, id: workId } as TaskChange)
        : await createTask.mutateAsync(input as Parameters<typeof createTask.mutateAsync>[0])
      return task.id
    }
    const { item } = workId
      ? await updateItem.mutateAsync({ ...(input as Partial<AcademicInput>), id: workId })
      : await createItem.mutateAsync(input as AcademicInput)
    return item.id
  }

  const settle = (id: string, outcome: Outcome) => setOutcomes((all) => ({ ...all, [id]: outcome }))

  async function accept(suggestion: Suggestion) {
    settle(suggestion.id, { state: 'saving' })
    try {
      settle(suggestion.id, { state: 'saved', workId: await save(suggestion) })
    } catch (error) {
      settle(suggestion.id, { state: 'failed', message: errorMessage(error) })
    }
  }

  return {
    turns,
    outcomes,
    isAsking: asking.isPending,
    ask,
    accept,
    /** One after the other, so each is saved or fails on its own. */
    acceptAll: async (suggestions: Suggestion[]) => {
      for (const suggestion of suggestions) await accept(suggestion)
    },
    decline: (suggestion: Suggestion) => settle(suggestion.id, { state: 'declined' }),
    startOver: () => {
      setTurns([])
      setOutcomes({})
    },
  }
}
export type Conversation = ReturnType<typeof useConversation>
