import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { errorMessage } from '@/lib/api'
import { useRunningTimer, useStartTimer, useStopTimer } from '@/lib/queries'
import { entryTitle, runningSeconds, spentLabel } from './time-labels'

/** The moment now, again every second while `isTicking`. */
function useNow(isTicking: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!isTicking) return
    const tick = () => setNow(Date.now())
    // The first tick comes at once, so a timer started a while ago doesn't show an old time.
    const first = setTimeout(tick, 0)
    const timer = setInterval(tick, 1000)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
    }
  }, [isTicking])
  return now
}

/** The one focus timer: whether it runs, for how long, and starting or stopping it. */
export function useFocusTimer() {
  const running = useRunningTimer()
  const startTimer = useStartTimer()
  const stopTimer = useStopTimer()
  const entry = running.data ?? null
  const now = useNow(entry !== null)

  const start = (what: { taskId?: string; label?: string; title?: string } = {}) =>
    startTimer.mutate(
      { taskId: what.taskId ?? null, label: what.label ?? null },
      {
        onSuccess: ({ stopped }) =>
          toast.success(`Timer started${what.title ? ` for “${what.title}”` : ''}`, {
            description: stopped
              ? `“${entryTitle(stopped)}” stopped at ${spentLabel(stopped.seconds ?? 0)}.`
              : undefined,
          }),
        onError: (error) =>
          toast.error('The timer didn’t start', { description: errorMessage(error) }),
      },
    )

  const stop = () =>
    stopTimer.mutate(undefined, {
      onSuccess: ({ entry: stopped }) =>
        toast.success(`${spentLabel(stopped.seconds ?? 0)} on “${entryTitle(stopped)}” saved`),
      onError: (error) =>
        toast.error('The timer didn’t stop', { description: errorMessage(error) }),
    })

  return {
    entry,
    isLoading: running.isPending,
    seconds: entry ? runningSeconds(entry, now) : 0,
    isBusy: startTimer.isPending || stopTimer.isPending,
    start,
    stop,
  }
}
