import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { SkipLink } from '@/components/skip-link'
import { formatDate } from '@/lib/dates'
import { useStartAtTop } from '@/lib/use-start-at-top'
import { isDraft, OPERATOR } from './operator'
import { SiteFooter, SiteHeader, siteLink, WRAP } from './site-frame'

interface LegalPageProps {
  title: string
  /** The day the text last changed. */
  updated: string
  intro: ReactNode
  sections: { id: string; title: string; body: ReactNode }[]
}

/** A long page to read, with its sections listed at the side. */
export function LegalPage({ title, updated, intro, sections }: LegalPageProps) {
  useStartAtTop()
  return (
    <>
      <title>{`${title} · EduTrack`}</title>
      <SkipLink />
      <SiteHeader>
        <Link to="/" className={`${siteLink} ml-auto`}>
          Back to EduTrack
        </Link>
      </SiteHeader>
      <main
        id="main"
        tabIndex={-1}
        className={`${WRAP} pt-28 pb-12 focus-visible:outline-none lg:pt-40`}
      >
        <h1 className="text-[clamp(2.25rem,1.5rem+3vw,3.75rem)] leading-[1.02] tracking-[-0.04em]">
          {title}
        </h1>
        <p className="mt-4 text-muted-foreground">
          Last changed on {formatDate(updated, { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
        <div className="mt-10 grid gap-10 lg:mt-14 lg:grid-cols-[15rem_minmax(0,42rem)] lg:gap-20">
          <nav aria-label="On this page" className="lg:sticky lg:top-28 lg:self-start">
            <ul className="-mx-3 grid sm:grid-cols-2 lg:grid-cols-1">
              {sections.map(({ id, title }) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    className="flex min-h-11 items-center rounded-md px-3 font-medium text-muted-foreground transition-colors duration-150 hover:bg-foreground/7 hover:text-foreground active:bg-foreground/12"
                  >
                    {title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="legal-text">
            {isDraft() && (
              <p className="rounded-lg border border-input bg-card p-5">
                <strong>This is a draft.</strong> The words in square brackets are still to be
                filled in, and the text should be checked by someone who knows the law before
                EduTrack opens to the public.
              </p>
            )}
            <div>{intro}</div>
            {sections.map(({ id, title, body }) => (
              <section key={id} id={id} aria-labelledby={`${id}-heading`}>
                <h2 id={`${id}-heading`}>{title}</h2>
                {body}
              </section>
            ))}
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  )
}

/** The contact address, as a link once there is a real one. */
export const ContactEmail = () =>
  OPERATOR.email.includes('@') ? (
    <a href={`mailto:${OPERATOR.email}`} className="text-link">
      {OPERATOR.email}
    </a>
  ) : (
    OPERATOR.email
  )
