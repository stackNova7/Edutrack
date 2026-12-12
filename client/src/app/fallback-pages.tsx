import { useEffect } from 'react'
import { Link, useRouteError } from 'react-router'
import { Button } from '@/components/ui/button'
import { Wordmark } from '@/components/wordmark'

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
      <p className="text-muted-foreground">{message}</p>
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
      <Link to="/">Open the dashboard</Link>
    </Button>
  </FallbackPage>
)

/** Shown when a screen throws while drawing itself. */
export function PageCrashed() {
  const error = useRouteError()
  useEffect(() => console.error(error), [error])
  return (
    <FallbackPage
      title="This page stopped working"
      message="Nothing you saved is lost. Reloading usually fixes it."
    >
      <Button onClick={() => window.location.reload()}>Reload the page</Button>
    </FallbackPage>
  )
}
