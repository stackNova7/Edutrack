import { createBrowserRouter } from 'react-router'
import { AppLayout } from '@/app/app-layout'
import { NotFoundPage, PageCrashed } from '@/app/fallback-pages'
import { SessionGate } from '@/app/session-gate'
import { AcademicsPage } from '@/features/academics/academics-page'
import { SubjectsPage } from '@/features/academics/subjects-page'
import { AuthLayout } from '@/features/auth/auth-layout'
import { SignInPage } from '@/features/auth/sign-in-page'
import { SignUpPage } from '@/features/auth/sign-up-page'
import { CalendarPage } from '@/features/calendar/calendar-page'
import { DashboardPage } from '@/features/dashboard/dashboard-page'
import { SettingsPage } from '@/features/settings/settings-page'
import { SetupPage } from '@/features/setup/setup-page'
import { PrivacyPage } from '@/features/site/privacy-page'
import { TermsPage } from '@/features/site/terms-page'
import { ArchivePage } from '@/features/tasks/archive-page'
import { TasksPage } from '@/features/tasks/tasks-page'

export const router = createBrowserRouter([
  {
    ErrorBoundary: PageCrashed,
    children: [
      {
        element: <SessionGate needs="signed-out" />,
        children: [
          {
            Component: AuthLayout,
            children: [
              { path: '/signin', Component: SignInPage },
              { path: '/signup', Component: SignUpPage },
            ],
          },
        ],
      },
      {
        element: <SessionGate needs="setup" />,
        children: [{ path: '/setup', Component: SetupPage }],
      },
      {
        element: <SessionGate needs="ready" />,
        children: [
          {
            Component: AppLayout,
            children: [
              { path: '/', Component: DashboardPage },
              { path: '/tasks', Component: TasksPage },
              { path: '/tasks/archive', Component: ArchivePage },
              { path: '/calendar', Component: CalendarPage },
              { path: '/academics', Component: AcademicsPage },
              { path: '/academics/subjects', Component: SubjectsPage },
              { path: '/settings', Component: SettingsPage },
            ],
          },
        ],
      },
      { path: '/terms', Component: TermsPage },
      { path: '/privacy', Component: PrivacyPage },
      { path: '*', Component: NotFoundPage },
    ],
  },
])
