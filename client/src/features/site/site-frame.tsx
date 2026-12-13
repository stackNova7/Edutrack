import { cn } from 'cn'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Wordmark } from '@/components/wordmark'

/** The left and right edges that everything on the public pages lines up with. */
export const WRAP = 'mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10'
/** The same edges inside a panel that stands in from the window by `PANEL`'s margin. */
export const PANEL = 'm-2 rounded-xl lg:m-3'
export const PANEL_WRAP = 'mx-auto w-full max-w-[78.5rem] px-3 sm:px-6 lg:px-7'

/** The bar that floats over the public pages. It's the one see-through surface on them. */
export const SiteHeader = ({ children }: { children: ReactNode }) => (
  <header data-site-header className="fixed inset-x-0 top-4 z-30 lg:top-6">
    <div className={WRAP}>
      <div className="flex min-h-14 items-center gap-2 rounded-full border bg-card/90 py-1.5 pr-1.5 pl-5 shadow-lift backdrop-blur-md sm:pl-6">
        <Link to="/" className="flex min-h-11 items-center rounded-sm">
          <Wordmark />
        </Link>
        {children}
      </div>
    </div>
  </header>
)

export const siteLink =
  'inline-flex min-h-11 items-center rounded-full px-3.5 font-medium whitespace-nowrap transition-colors duration-150 hover:bg-foreground/7 active:bg-foreground/12'

export const SiteFooter = ({ className }: { className?: string }) => (
  <footer
    className={cn(
      WRAP,
      'flex flex-wrap items-center justify-between gap-x-8 gap-y-1 py-8 text-muted-foreground',
      className,
    )}
  >
    <p>© {new Date().getFullYear()} EduTrack</p>
    <ul className="-mx-2 flex flex-wrap">
      {[
        ['/terms', 'Terms of Service'],
        ['/privacy', 'Privacy Policy'],
      ].map(([to = '', label]) => (
        <li key={to}>
          <Link
            to={to}
            className="inline-flex min-h-11 items-center px-2 underline decoration-1 underline-offset-[0.2em] transition-colors duration-150 hover:text-foreground"
          >
            {label}
          </Link>
        </li>
      ))}
    </ul>
  </footer>
)
