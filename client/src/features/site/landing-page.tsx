import { cn } from 'cn'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { dayTab, WeekStrip } from '@/components/day-tab'
import { SkipLink } from '@/components/skip-link'
import { Button } from '@/components/ui/button'
import { addDays, browserTimeZone, dayNumber, formatDate, todayIn } from '@/lib/dates'
import { useStartAtTop } from '@/lib/use-start-at-top'
import { exampleEntries, exampleTasks } from './example-planner'
import { HeroWeek } from './hero-week'
import { BoardPicture, CourseworkPicture, MarkKey, MonthPicture } from './pictures'
import { PANEL, PANEL_WRAP, SiteFooter, SiteHeader, siteLink, WRAP } from './site-frame'
import { TodayDemo } from './today-demo'

const SECTIONS = [
  ['today', 'Today'],
  ['coursework', 'Coursework'],
  ['calendar', 'Calendar'],
  ['tasks', 'Tasks'],
] as const

/** The front page for people who aren't signed in. */
export function LandingPage() {
  useStartAtTop()
  const today = todayIn(browserTimeZone())
  const entries = exampleEntries(today)

  return (
    <>
      <title>EduTrack · A planner for students</title>
      <SkipLink />
      <SiteHeader>
        <nav aria-label="On this page" className="ml-4 max-lg:hidden">
          <ul className="flex">
            {SECTIONS.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} className={siteLink}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <Link to="/signin" className={cn(siteLink, 'ml-auto')}>
          Sign in
        </Link>
        <SignUpButton className="rounded-full max-sm:hidden" />
      </SiteHeader>
      <main id="main" tabIndex={-1} className="focus-visible:outline-none">
        <Hero>
          <HeroWeek today={today} entries={entries} />
        </Hero>
        <Section id="today">
          <Heading
            section="today"
            title="Today’s work in one list"
            text="The dashboard puts the tasks and coursework due today together. Try it: tick something off, or add a task of your own. Nothing on this page is saved."
          />
          <div className="mt-10 lg:mt-12">
            <TodayDemo today={today} entries={entries} />
          </div>
        </Section>
        <Section id="coursework" className="bg-secondary">
          <div className="grid items-start gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <Heading
              section="coursework"
              title="Coursework, until the result is back"
              text="Assignments, projects, lab records, practicals and exams each have a subject and a due date, with your notes and links beside them. What you’ve handed in moves to its own list, so you know which results you’re waiting for."
            />
            <CourseworkPicture today={today} entries={entries} />
          </div>
        </Section>
        <Section id="calendar">
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
            <Heading
              section="calendar"
              title="Deadlines and exams on a calendar"
              text="See a month, a week or a day at a time. Tasks, coursework and exams each have their own mark, and exams stand out the most."
            />
            <MarkKey />
          </div>
          <div className="mt-10">
            <MonthPicture today={today} entries={entries} />
          </div>
        </Section>
        {/* The one dark band. The app has a dark theme, and this is what it looks like. */}
        <section
          id="tasks"
          aria-labelledby="tasks-heading"
          className={cn(PANEL, landing, 'dark bg-background text-foreground')}
        >
          <div
            className={cn(
              PANEL_WRAP,
              'grid items-center gap-10 py-20 lg:py-28 xl:grid-cols-[1fr_2.4fr] xl:gap-14',
            )}
          >
            <Heading
              section="tasks"
              title="Tasks as a list or a board"
              text="Give a task a priority, a category and smaller steps, then move it across as you work. EduTrack follows your device’s light or dark colours. This is the dark one."
            />
            <BoardPicture today={today} tasks={exampleTasks(today)} />
          </div>
        </section>
        <BeforeYouSignUp />
        <YourWeek today={today} />
      </main>
      <SiteFooter />
    </>
  )
}

const SignUpButton = ({ className }: { className?: string }) => (
  <Button asChild className={className}>
    <Link to="/signup">Create your account</Link>
  </Button>
)

// The hero's words come in once, a little apart, while the week's tabs stand up below them.
const entrance =
  'motion-safe:animate-in motion-safe:duration-700 motion-safe:ease-out motion-safe:fade-in-0 motion-safe:fill-mode-backwards motion-safe:slide-in-from-bottom-4'

const Hero = ({ children }: { children: ReactNode }) => (
  <section
    aria-labelledby="hero-heading"
    className={cn(
      PANEL,
      'front-door flex min-h-[calc(100svh-1rem)] flex-col overflow-clip text-[#f8f4ee] lg:min-h-[calc(100svh-1.5rem)]',
    )}
  >
    <div className={cn(PANEL_WRAP, 'flex flex-1 flex-col justify-between gap-10 pt-26 lg:pt-36')}>
      <div className="grid gap-6 lg:grid-cols-[1.9fr_1fr] lg:items-end lg:gap-10">
        <h1
          id="hero-heading"
          className={cn(
            'text-[clamp(2.5rem,1.1rem+5.9vw,6.25rem)] leading-[0.98] tracking-[-0.045em]',
            entrance,
          )}
        >
          Know what’s due before it’s late.
        </h1>
        <div className={cn('lg:pb-2', entrance, 'motion-safe:delay-100')}>
          <p className="max-w-[36ch] text-lg text-[#f0dccb]">
            EduTrack is a planner for students. It keeps your tasks, assignments, lab records and
            exams together, and shows what’s due today, what’s next and what’s late.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <SignUpButton className="max-sm:w-full" />
            <Button
              asChild
              variant="outline"
              className="border-[#f8f4ee]/55 bg-transparent text-[#f8f4ee] hover:border-[#f8f4ee] hover:bg-[#f8f4ee]/10 active:bg-[#f8f4ee]/15 max-sm:w-full"
            >
              <a href="#today">Try an example day</a>
            </Button>
          </div>
        </div>
      </div>
      {children}
    </div>
  </section>
)

// A link to a section scrolls its top edge to the top of the window, so nothing of the section
// before it shows. The section's own padding keeps the heading clear of the bar.
const landing = '-scroll-mt-22 lg:-scroll-mt-24'

interface SectionProps {
  id: string
  className?: string
  children: ReactNode
}

const Section = ({ id, className, children }: SectionProps) => (
  <section
    id={id}
    aria-labelledby={`${id}-heading`}
    className={cn(landing, 'py-20 lg:py-28', className)}
  >
    <div className={WRAP}>{children}</div>
  </section>
)

interface HeadingProps {
  /** The id of the section it names. */
  section: string
  title: string
  text: string
}

const Heading = ({ section, title, text }: HeadingProps) => (
  <div className="max-w-2xl">
    <h2 id={`${section}-heading`} className={headingStyle}>
      {title}
    </h2>
    <p className="mt-4 max-w-[56ch] text-lg text-muted-foreground">{text}</p>
  </div>
)

const headingStyle = 'text-[clamp(1.9rem,1.35rem+2vw,3rem)] leading-[1.06] tracking-[-0.035em]'

const FACTS: { title: string; text: ReactNode }[] = [
  {
    title: 'It works in your browser',
    text: 'Use it on a phone, a tablet or a computer. There is no app to install.',
  },
  {
    title: 'Reminders stay inside EduTrack',
    text: 'They come before work is due and when something is late. You see them when EduTrack is open: there are no emails or phone notifications.',
  },
  {
    title: 'You type in the dates',
    text: 'EduTrack doesn’t connect to your college or import another calendar.',
  },
  {
    title: 'Your planner isn’t shared',
    text: (
      <>
        Other people using EduTrack can’t open it, and there are no ads or trackers. The{' '}
        <Link to="/privacy" className="text-link">
          Privacy Policy
        </Link>{' '}
        lists everything that is stored.
      </>
    ),
  },
  {
    title: 'Setting up takes one page',
    text: 'Pick your study days, categories and subjects. You can change all of them later.',
  },
]

const BeforeYouSignUp = () => (
  <Section id="before">
    <div className="grid gap-8 lg:grid-cols-[5fr_7fr] lg:gap-16">
      <h2 id="before-heading" className={headingStyle}>
        Before you create an account
      </h2>
      <dl className="divide-y border-y">
        {FACTS.map(({ title, text }) => (
          <div key={title} className="grid gap-1 py-5 sm:grid-cols-[2fr_3fr] sm:gap-8">
            <dt className="text-lg leading-snug font-semibold">{title}</dt>
            <dd className="text-muted-foreground">{text}</dd>
          </div>
        ))}
      </dl>
    </div>
  </Section>
)

/** The hero's strip again, with nothing in it: the visitor's own next seven days. */
const YourWeek = ({ today }: { today: string }) => (
  <section
    aria-labelledby="your-week-heading"
    className={cn(PANEL, 'front-door overflow-clip text-[#f8f4ee]')}
  >
    <div className={cn(PANEL_WRAP, 'pt-16 lg:pt-24')}>
      <h2 id="your-week-heading" className={cn(headingStyle, 'max-w-[16ch] lg:text-6xl')}>
        Now fill in your own week
      </h2>
      <p className="mt-4 max-w-[46ch] text-lg text-[#f0dccb]">
        You need a name, an email address and a password.
      </p>
      <SignUpButton className="mt-7 max-sm:w-full" />
      <WeekStrip aria-hidden className="mt-14 border-0 lg:mt-20 lg:gap-2">
        {Array.from({ length: 7 }, (_, day) => addDays(today, day)).map((date, day) => (
          <li
            key={date}
            className={cn(
              dayTab,
              'h-20 border-0 px-1 pt-2 lg:h-32 lg:rounded-t-lg lg:px-3 lg:pt-3 lg:text-left',
              day === 0 ? 'h-24 bg-[#ff5b14] font-semibold text-[#1a0e08] lg:h-40' : 'bg-[#43210f]',
            )}
          >
            <span className="block text-xs sm:text-sm">
              {formatDate(date, { weekday: 'short' })}
            </span>
            <span className="block text-lg leading-tight font-semibold tracking-[-0.03em] sm:text-2xl lg:text-4xl">
              {dayNumber(date)}
            </span>
          </li>
        ))}
      </WeekStrip>
    </div>
  </section>
)
