import { lazyPage } from './lazy-page'
import { OpeningPage, OpeningScreen } from './opening'

// Every page is a file of its own, fetched when it's opened. Import pages from here, never from
// their own files, or their code ends up in the first download again.

export const LandingPage = lazyPage(
  async () => (await import('@/features/site/landing-page')).LandingPage,
  OpeningScreen,
)
export const TermsPage = lazyPage(
  async () => (await import('@/features/site/terms-page')).TermsPage,
  OpeningScreen,
)
export const PrivacyPage = lazyPage(
  async () => (await import('@/features/site/privacy-page')).PrivacyPage,
  OpeningScreen,
)

export const AuthLayout = lazyPage(
  async () => (await import('@/features/auth/auth-layout')).AuthLayout,
  OpeningScreen,
)
export const SignInPage = lazyPage(
  async () => (await import('@/features/auth/sign-in-page')).SignInPage,
  OpeningPage,
)
export const SignUpPage = lazyPage(
  async () => (await import('@/features/auth/sign-up-page')).SignUpPage,
  OpeningPage,
)
export const ForgotPasswordPage = lazyPage(
  async () => (await import('@/features/auth/forgot-password-page')).ForgotPasswordPage,
  OpeningPage,
)
export const ResetPasswordPage = lazyPage(
  async () => (await import('@/features/auth/reset-password-page')).ResetPasswordPage,
  OpeningPage,
)
export const SetupPage = lazyPage(
  async () => (await import('@/features/setup/setup-page')).SetupPage,
  OpeningScreen,
)

export const AppLayout = lazyPage(
  async () => (await import('./app-layout')).AppLayout,
  OpeningScreen,
)
export const DashboardPage = lazyPage(
  async () => (await import('@/features/dashboard/dashboard-page')).DashboardPage,
  OpeningPage,
)
export const TasksPage = lazyPage(
  async () => (await import('@/features/tasks/tasks-page')).TasksPage,
  OpeningPage,
)
export const ArchivePage = lazyPage(
  async () => (await import('@/features/tasks/archive-page')).ArchivePage,
  OpeningPage,
)
export const CalendarPage = lazyPage(
  async () => (await import('@/features/calendar/calendar-page')).CalendarPage,
  OpeningPage,
)
export const PlannerPage = lazyPage(
  async () => (await import('@/features/planner/planner-page')).PlannerPage,
  OpeningPage,
)
export const HabitsPage = lazyPage(
  async () => (await import('@/features/habits/habits-page')).HabitsPage,
  OpeningPage,
)
export const GoalsPage = lazyPage(
  async () => (await import('@/features/goals/goals-page')).GoalsPage,
  OpeningPage,
)
export const AnalyticsPage = lazyPage(
  async () => (await import('@/features/analytics/analytics-page')).AnalyticsPage,
  OpeningPage,
)
export const ReviewPage = lazyPage(
  async () => (await import('@/features/review/review-page')).ReviewPage,
  OpeningPage,
)
export const AcademicsPage = lazyPage(
  async () => (await import('@/features/academics/academics-page')).AcademicsPage,
  OpeningPage,
)
export const SubjectsPage = lazyPage(
  async () => (await import('@/features/academics/subjects-page')).SubjectsPage,
  OpeningPage,
)
export const SettingsPage = lazyPage(
  async () => (await import('@/features/settings/settings-page')).SettingsPage,
  OpeningPage,
)

/** What people are likely to open next, by where they are now. */
export const OPENED_NEXT = {
  landing: [AuthLayout, SignUpPage, SignInPage],
  'signed-out': [SetupPage, AppLayout, DashboardPage],
  setup: [AppLayout, DashboardPage],
  ready: [
    DashboardPage,
    TasksPage,
    CalendarPage,
    PlannerPage,
    HabitsPage,
    GoalsPage,
    AnalyticsPage,
    ReviewPage,
    AcademicsPage,
    SettingsPage,
    ArchivePage,
    SubjectsPage,
  ],
}
