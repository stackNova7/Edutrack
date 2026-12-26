import {
  ArchiveIcon,
  BooksIcon,
  CalendarBlankIcon,
  ChartBarIcon,
  CheckSquareOffsetIcon,
  ClockIcon,
  FlagIcon,
  GearSixIcon,
  GraduationCapIcon,
  type Icon,
  NotebookIcon,
  RepeatIcon,
  SquaresFourIcon,
} from '@phosphor-icons/react'

export interface AppPage {
  to: string
  label: string
  icon: Icon
  /** Other words people may look for it with. */
  alsoKnownAs: string
}

// Phones show the first three in the bottom bar, and list the others under More.
export const PAGES: AppPage[] = [
  { to: '/', label: 'Dashboard', icon: SquaresFourIcon, alsoKnownAs: 'home today overview' },
  { to: '/tasks', label: 'My Tasks', icon: CheckSquareOffsetIcon, alsoKnownAs: 'todo list board' },
  {
    to: '/calendar',
    label: 'Calendar',
    icon: CalendarBlankIcon,
    alsoKnownAs: 'month week day schedule dates',
  },
  {
    to: '/planner',
    label: 'Planner',
    icon: ClockIcon,
    alsoKnownAs: 'day plan schedule time blocks timetable classes',
  },
  {
    to: '/habits',
    label: 'Habits',
    icon: RepeatIcon,
    alsoKnownAs: 'routines streaks check in daily',
  },
  {
    to: '/goals',
    label: 'Goals',
    icon: FlagIcon,
    alsoKnownAs: 'targets milestones semester month progress',
  },
  {
    to: '/analytics',
    label: 'Analytics',
    icon: ChartBarIcon,
    alsoKnownAs: 'stats insights report progress time tracked completion rate charts',
  },
  {
    to: '/review',
    label: 'Weekly review',
    icon: NotebookIcon,
    alsoKnownAs: 'look back reflect notes slipped missed next week focus',
  },
  {
    to: '/academics',
    label: 'Academics',
    icon: GraduationCapIcon,
    alsoKnownAs: 'coursework assignments exams projects',
  },
  {
    to: '/settings',
    label: 'Settings',
    icon: GearSixIcon,
    alsoKnownAs:
      'profile account password email categories time zone semesters download data delete',
  },
]

/** Pages inside another one, so the navigation doesn't list them. */
export const INNER_PAGES: AppPage[] = [
  { to: '/academics/subjects', label: 'Subjects', icon: BooksIcon, alsoKnownAs: 'courses' },
  { to: '/tasks/archive', label: 'Archived tasks', icon: ArchiveIcon, alsoKnownAs: 'put away' },
]
