import { useEffect, useState } from 'react'
import { Link, useRouteError } from 'react-router'
import { Button } from '@/components/ui/button'
import { Wordmark } from '@/components/wordmark'
import { PageLoadError } from './lazy-page'

function FallbackPage({
  title,
  message,
  children,
}: {
  title: string
  message: string
  children: React.ReactNode
}) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center justify-items-start gap-4 p-6">
      <title>{`${title} · EduTrack`}</title>
      <Wordmark className="text-muted-foreground" />
      <h1 className="text-3xl">{title}</h1>
      <p role="status" className="text-muted-foreground">
        {message}
      </p>
      {children}
    </main>
  )
}

export const NotFoundPage = () => (
  <FallbackPage
    title="There’s no page here"
    message="The link may be old, or the address may have a typo."
  >
    <Button asChild>
      <Link to="/">Open EduTrack</Link>
    </Button>
  </FallbackPage>
)

/** Reloads, but only once the server answers: offline, a reload would lose the whole app. */
async function reloadWhenReachable() {
  const answer = await fetch('/', { method: 'HEAD', cache: 'no-store' })
  if (!answer.ok) throw new Error(`The server answered ${answer.status}`)
  window.location.reload()
}

/** What went wrong with a page, and a way out of it. */
function useCrash() {
  const error = useRouteError()
  const [isUnreachable, setIsUnreachable] = useState(false)
  useEffect(() => console.error(error), [error])

  const didntLoad = error instanceof PageLoadError
  const message = didntLoad
    ? 'Your connection may have dropped, or EduTrack was just updated.'
    : 'Nothing you saved is lost. Reloading usually fixes it.'
  return {
    title: didntLoad ? 'This page didn’t load' : 'This page stopped working',
    message: isUnreachable
      ? 'EduTrack still can’t reach its server. Check your connection, then try again.'
      : message,
    button: (
      <Button onClick={() => reloadWhenReachable().catch(() => setIsUnreachable(true))}>
        {didntLoad || isUnreachable ? 'Try again' : 'Reload the page'}
      </Button>
    ),
  }
}

/** Shown when a screen throws while drawing itself, or when its code can't be fetched. */
export function PageCrashed() {
  const { button, ...text } = useCrash()
  return <FallbackPage {...text}>{button}</FallbackPage>
}

/** The same inside the app. The navigation around it still works. */
export function PageCrashedInApp() {
  const { title, message, button } = useCrash()
  return (
    <div className="grid justify-items-start gap-4">
      <title>{`${title} · EduTrack`}</title>
      <h1 className="text-3xl">{title}</h1>
      <p role="status" className="text-muted-foreground">
        {message}
      </p>
      {button}
    </div>
  )
}
