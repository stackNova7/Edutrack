import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { LoadError } from '@/components/ui/status'
import { Wordmark } from '@/components/wordmark'
import { LandingPage } from '@/features/site/landing-page'
import { hasKnownAccount, rememberAccount } from '@/lib/device-settings'
import { useSession } from '@/lib/queries'
import type { User } from '@/lib/types'

type Stage = 'signed-out' | 'setup' | 'ready'

const stageOf = (user: User | null): Stage => {
  if (!user) return 'signed-out'
  return user.onboarded ? 'ready' : 'setup'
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
  if (isVisitor && location.pathname === '/') return <LandingPage />

  if (user === undefined) {
    return (
      <main className="grid min-h-dvh place-items-center p-6">
        {session.isError ? (
          <div className="w-full max-w-md rounded-xl border bg-card">
            <h1 className="sr-only">EduTrack</h1>
            <LoadError
              title="EduTrack didn’t open"
              error={session.error}
              onRetry={() => void session.refetch()}
            />
          </div>
        ) : (
          <div role="status" className="appears-late grid justify-items-center gap-1">
            <Wordmark />
            <p className="text-muted-foreground">Opening your planner…</p>
          </div>
        )}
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
