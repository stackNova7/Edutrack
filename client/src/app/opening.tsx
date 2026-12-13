import { Wordmark } from '@/components/wordmark'

/** Fills the window while EduTrack finds out who is signed in, or fetches a page. */
export const OpeningScreen = () => (
  <main className="grid min-h-dvh place-items-center p-6">
    <div role="status" className="appears-late grid justify-items-center gap-1">
      <Wordmark />
      <p className="text-muted-foreground">Opening…</p>
    </div>
  </main>
)

/** The same inside the app, where the navigation stays in place. */
export const OpeningPage = () => (
  <p role="status" className="appears-late text-muted-foreground">
    Opening…
  </p>
)
