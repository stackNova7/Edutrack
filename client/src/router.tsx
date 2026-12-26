import { createBrowserRouter, matchRoutes, type RouteObject } from 'react-router'
import { NotFoundPage, PageCrashed, PageCrashedInApp } from '@/app/fallback-pages'
import type { LazyPage } from '@/app/lazy-page'
import * as pages from '@/app/lazy-pages'
import { SessionGate } from '@/app/session-gate'
import { hasKnownAccount } from '@/lib/device-settings'

const routes: RouteObject[] = [
  {
    ErrorBoundary: PageCrashed,
    children: [
      {
        element: <SessionGate needs="signed-out" />,
        children: [
          {
            Component: pages.AuthLayout,
            children: [
              { path: '/signin', Component: pages.SignInPage },
              { path: '/signup', Component: pages.SignUpPage },
              { path: '/forgot-password', Component: pages.ForgotPasswordPage },
            ],
          },
        ],
      },
      {
        element: <SessionGate needs="setup" />,
        children: [{ path: '/setup', Component: pages.SetupPage }],
      },
      {
        element: <SessionGate needs="ready" />,
        children: [
          {
            Component: pages.AppLayout,
            children: [
              {
                // Inside the frame, so a page that fails leaves the navigation in place.
                ErrorBoundary: PageCrashedInApp,
                children: [
                  { path: '/', Component: pages.DashboardPage },
                  { path: '/tasks', Component: pages.TasksPage },
                  { path: '/tasks/archive', Component: pages.ArchivePage },
                  { path: '/calendar', Component: pages.CalendarPage },
                  { path: '/planner', Component: pages.PlannerPage },
                  { path: '/habits', Component: pages.HabitsPage },
                  { path: '/goals', Component: pages.GoalsPage },
                  { path: '/analytics', Component: pages.AnalyticsPage },
                  { path: '/review', Component: pages.ReviewPage },
                  { path: '/academics', Component: pages.AcademicsPage },
                  { path: '/academics/subjects', Component: pages.SubjectsPage },
                  { path: '/settings', Component: pages.SettingsPage },
                ],
              },
            ],
          },
        ],
      },
      {
        // Outside the gates: the link has to work in a browser that is still signed in, too.
        Component: pages.AuthLayout,
        children: [{ path: '/reset-password', Component: pages.ResetPasswordPage }],
      },
      { path: '/terms', Component: pages.TermsPage },
      { path: '/privacy', Component: pages.PrivacyPage },
      { path: '*', Component: NotFoundPage },
    ],
  },
]

// Fetches the page being opened while the API says who is asking, instead of after it. A new
// visitor's front page is the landing page, which needs no answer and starts by itself.
if (window.location.pathname !== '/' || hasKnownAccount()) {
  for (const { route } of matchRoutes(routes, window.location) ?? []) {
    void (route.Component as Partial<LazyPage> | null | undefined)?.preload?.()
  }
}

export const router = createBrowserRouter(routes)
