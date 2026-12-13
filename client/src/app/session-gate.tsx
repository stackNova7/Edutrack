import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { LoadError } from '@/components/ui/status'
import { hasKnownAccount, rememberAccount } from '@/lib/device-settings'
import { useSession } from '@/lib/queries'
import type { User } from '@/lib/types'
import { LandingPage, OPENED_NEXT } from './lazy-pages'
import { OpeningScreen } from './opening'

type Stage = 'signed-out' | 'setup' | 'ready'

const stageOf = (user: User | null): Stage => {
  if (!user) return 'signed-out'
  return user.onboarded ? 'ready' : 'setup'
}

/** Fetches the pages that usually come next, once the current one has had time to load. */
function usePreload(place: keyof typeof OPENED_NEXT | null) {
  useEffect(() => {
    if (!place) return
    const timer = setTimeout(() => OPENED_NEXT[place].forEach((page) => void page.preload()), 2000)
    return () => clearTimeout(timer)
  }, [place])
}

/**
 * Lets people through to the screens for their stage (signed out, setting up, or ready) and
 * sends everyone else to where they belong. After signing in, they return to the page they
 * asked for. The front page is the dashboard, or the landing page for people who aren't signed in.
 */
export function SessionGate({ needs }: { needs: Stage }) {
  const session = useSession()
  const location = useLocation()
  const { data: user } = session
  useEffect(() => {
    if (user !== undefined) rememberAccount(user !== null)
  }, [user])

  const isVisitor = user === undefined ? !hasKnownAccount() : user === null
  const isLanding = isVisitor && location.pathname === '/'
  usePreload(isLanding ? 'landing' : user === undefined ? null : stageOf(user))

  if (isLanding) return <LandingPage />

  if (user === undefined) {
    if (!session.isError) return <OpeningScreen />
    return (
      <main className="grid min-h-dvh place-items-center p-6">
        <div className="w-full max-w-md rounded-xl border bg-card">
          <h1 className="sr-only">EduTrack</h1>
          <LoadError
            title="EduTrack didn’t open"
            error={session.error}
            onRetry={() => void session.refetch()}
          />
        </div>
      </main>
    )
  }

  const stage = stageOf(user)
  if (stage === needs) return <Outlet />
  if (stage === 'signed-out') {
    const from = location.pathname + location.search
    return <Navigate to="/signin" replace state={{ from }} />
  }
  if (stage === 'setup') return <Navigate to="/setup" replace />

  const from = (location.state as { from?: unknown } | null)?.from
  return <Navigate to={typeof from === 'string' && from !== '/setup' ? from : '/'} replace />
}
