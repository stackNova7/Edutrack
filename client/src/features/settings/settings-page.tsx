import { useEffect, useRef, useState } from 'react'
import { Link, useBlocker, useLocation } from 'react-router'
import { ConfirmDialog } from '@/components/ui/dialog'
import { useAssistantState } from '@/lib/queries'
import { useLeaveWarning } from '@/lib/use-leave-warning'
import { AssistantForm } from './assistant-form'
import { CategoriesEditor } from './categories-editor'
import { DeviceSettingsForm } from './device-settings-form'
import { PasswordForm } from './password-form'
import { ProfileForm } from './profile-form'
import { RemindersForm } from './reminders-form'
import { Section } from './section'
import { SemestersEditor } from './semesters-editor'
import { WeekForm } from './week-form'
import { YourData } from './your-data'

const SECTIONS = {
  profile: 'Profile',
  password: 'Password',
  week: 'Your week',
  reminders: 'Reminders',
  assistant: 'Assistant',
  categories: 'Categories',
  semesters: 'Semesters',
  device: 'On this device',
  data: 'Your data',
}

export function SettingsPage() {
  const [isProfileDirty, setIsProfileDirty] = useState(false)
  const [isWeekDirty, setIsWeekDirty] = useState(false)
  const [areRemindersDirty, setAreRemindersDirty] = useState(false)
  const hasAssistant = useAssistantState().data?.isAvailable ?? false
  useOpenSection(hasAssistant)
  const sections = Object.entries(SECTIONS).filter(([id]) => id !== 'assistant' || hasAssistant)

  return (
    <>
      <title>Settings · EduTrack</title>
      <h1 className="text-3xl md:text-4xl">Settings</h1>
      <div className="mt-4 lg:mt-6 lg:grid lg:grid-cols-[10rem_minmax(0,1fr)] lg:gap-8">
        <nav aria-label="Settings sections" className="lg:sticky lg:top-9 lg:self-start">
          <ul className="-mx-3 flex flex-wrap lg:grid">
            {sections.map(([id, title]) => (
              <li key={id}>
                <Link
                  to={{ hash: id }}
                  replace
                  className="flex min-h-11 items-center rounded-md px-3 font-medium text-muted-foreground transition-colors duration-150 hover:bg-foreground/7 hover:text-foreground active:bg-foreground/12"
                >
                  {title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-4 grid grid-cols-1 gap-5 lg:mt-0">
          <Section id="profile" title={SECTIONS.profile}>
            <ProfileForm onDirtyChange={setIsProfileDirty} />
          </Section>
          <Section
            id="password"
            title={SECTIONS.password}
            intro="Changing it signs you out on every other device."
          >
            <PasswordForm />
          </Section>
          <Section id="week" title={SECTIONS.week}>
            <WeekForm onDirtyChange={setIsWeekDirty} />
          </Section>
          <Section
            id="reminders"
            title={SECTIONS.reminders}
            intro="They show under the bell in EduTrack. It doesn’t send emails."
          >
            <RemindersForm onDirtyChange={setAreRemindersDirty} />
          </Section>
          {hasAssistant && (
            <Section
              id="assistant"
              title={SECTIONS.assistant}
              intro="Answers questions about your planner and suggests changes to it."
            >
              <AssistantForm />
            </Section>
          )}
          <Section
            id="categories"
            title={SECTIONS.categories}
            intro="The groups you sort tasks into. Menus list them in this order."
          >
            <CategoriesEditor />
          </Section>
          <Section
            id="semesters"
            title={SECTIONS.semesters}
            intro="Name and date each semester once, and you can set goals for all of it."
          >
            <SemestersEditor />
          </Section>
          <Section
            id="device"
            title={SECTIONS.device}
            intro="These stay in this browser and change as you pick them."
          >
            <DeviceSettingsForm />
          </Section>
          <Section id="data" title={SECTIONS.data}>
            <YourData />
          </Section>
          <p className="flex flex-wrap gap-x-6">
            <Link to="/terms" className="text-link py-2.5">
              Terms of Service
            </Link>
            <Link to="/privacy" className="text-link py-2.5">
              Privacy Policy
            </Link>
          </p>
        </div>
      </div>
      <UnsavedChanges isDirty={isProfileDirty || isWeekDirty || areRemindersDirty} />
    </>
  )
}

/** Goes to the section named in the page address, for the eyes and for the keyboard. */
function useOpenSection(hasAssistant: boolean) {
  const { hash, key } = useLocation()
  const opened = useRef<string>(null)
  useEffect(() => {
    const section = hash && document.getElementById(hash.slice(1))
    // The assistant's section comes a moment after the others. Opening any other a second time
    // then would take the focus out of what someone is typing.
    if (!section || opened.current === key) return
    opened.current = key
    section.scrollIntoView()
    section.focus({ preventScroll: true })
  }, [hash, key, hasAssistant])
}

/** Asks before another page, a reload or a closed tab drops changes nobody saved. */
function UnsavedChanges({ isDirty }: { isDirty: boolean }) {
  useLeaveWarning(isDirty)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty && currentLocation.pathname !== nextLocation.pathname,
  )
  // The dialog also closes after "Leave", and calling off the move then would undo it: going back
  // in the browser's history takes a moment.
  const isLeaving = useRef(false)
  return (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      onOpenChange={(isOpen) => {
        if (!isOpen && !isLeaving.current) blocker.reset?.()
      }}
      title="Leave without saving?"
      description="Your changes here will be lost."
      cancelLabel="Keep editing"
      confirmLabel="Leave without saving"
      onConfirm={() => {
        isLeaving.current = true
        blocker.proceed?.()
      }}
    />
  )
}
