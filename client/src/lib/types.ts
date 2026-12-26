// What the API sends. The README documents each route.

export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'

export interface Preferences {
  studyDays: Weekday[]
  weekStartsOn: 'mon' | 'sun'
  notifications: {
    taskReminders: boolean
    reminderMinutesBefore: number
    dailySummary: boolean
    /** When the summary comes, and reminders for work due on a day without a time. */
    summaryTime: string
    lateReminders: boolean
    blockReminders: boolean
    blockMinutesBefore: number
  }
  /** Whether they turned the assistant on. */
  assistant: boolean
}

export interface User {
  id: string
  name: string
  email: string
  timeZone: string
  preferences: Preferences
  onboarded: boolean
}

/** A day, and a time if it has one, in the person's own time zone. */
export interface Due {
  date: string
  time: string | null
}

export type TaskStatus = 'todo' | 'in_progress' | 'completed'
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'

export interface CategoryRef {
  id: string
  name: string
  color: string
}

export interface Category extends CategoryRef {
  openTaskCount: number
}

export interface Subtask {
  id: string
  title: string
  isCompleted: boolean
}

/** When the next one is due once a task is done; `until` is the last day it can fall on. */
export type TaskRepeat =
  | { every: 'week'; days: Weekday[]; until: string | null }
  | { every: 'month'; day: number; until: string | null }

export interface Task {
  id: string
  title: string
  description: string | null
  status: TaskStatus
  priority: TaskPriority
  categoryId: string | null
  category: CategoryRef | null
  due: Due | null
  isOverdue: boolean
  repeat: TaskRepeat | null
  archived: boolean
  subtasks: Subtask[]
}

export interface TaskPage {
  tasks: Task[]
  total: number
  limit: number
  offset: number
}

export interface TaskInput {
  title: string
  description: string | null
  status: TaskStatus
  priority: TaskPriority
  categoryId: string | null
  due: { date: string; time?: string } | null
  repeat?: TaskRepeat | null
}

export interface SubjectRef {
  id: string
  name: string
}

export interface Subject extends SubjectRef {
  semester: string | null
  courseLabel: string | null
  openItemCount: number
}

export type SubjectInput = Pick<Subject, 'name' | 'semester' | 'courseLabel'>

export type AcademicType = 'assignment' | 'exam' | 'project' | 'lab_record' | 'practical'
/** Submitted work is handed in and waiting for its result. Exams are never submitted. */
export type AcademicStatus = 'todo' | 'in_progress' | 'submitted' | 'completed'

export interface AcademicLink {
  title: string | null
  url: string
}

/** An assignment, exam, project, lab record or practical: "coursework" on screen. */
export interface AcademicItem {
  id: string
  type: AcademicType
  title: string
  instructions: string | null
  notes: string | null
  status: AcademicStatus
  subjectId: string | null
  subject: SubjectRef | null
  due: Due | null
  isOverdue: boolean
  /** The moments it was handed in and completed, in UTC. */
  submittedAt: string | null
  completedAt: string | null
  links: (AcademicLink & { id: string })[]
}

export interface AcademicPage {
  items: AcademicItem[]
  total: number
  limit: number
  offset: number
}

export interface AcademicInput {
  type: AcademicType
  title: string
  subjectId: string | null
  instructions: string | null
  notes: string | null
  status: AcademicStatus
  due: { date: string; time?: string } | null
  links: AcademicLink[]
}

interface EntryBase {
  id: string
  title: string
  due: Due
  isDone: boolean
  isOverdue: boolean
}

export type CalendarEntry =
  | (EntryBase & {
      kind: 'task'
      status: TaskStatus
      priority: TaskPriority
      category: CategoryRef | null
    })
  | (EntryBase & {
      kind: 'academic'
      status: AcademicStatus
      type: AcademicType
      subject: SubjectRef | null
    })

/** A stretch of time set aside for something, on one of its days. */
export interface Block {
  id: string
  date: string
  title: string
  start: string
  /** "00:00" is the midnight that ends the day. */
  end: string
  minutes: number
  isCompleted: boolean
  category: CategoryRef | null
  task: { id: string; title: string; status: TaskStatus } | null
  /** Null for a block on a single day; `until` is null when it goes on for good. */
  repeat: { days: Weekday[]; until: string | null } | null
}

export interface BlockInput {
  title: string
  date: string
  start: string
  end: string
  categoryId: string | null
  taskId: string | null
  repeat: Block['repeat']
}

/** Which days of a repeating block a change is for. Earlier days never change. */
export type BlockScope = 'day' | 'following'

/** On chosen days of the week, or a number of times a week on any days. */
export interface Habit {
  id: string
  name: string
  /** How much to do each time, in the person's own words. */
  target: string | null
  /** Empty when it's a number of times a week. */
  days: Weekday[]
  timesPerWeek: number | null
  /** The first day that counts. Days before it were never missed. */
  startsOn: string
  /** Days in a row, or weeks in a row for a number of times a week. */
  streak: { unit: 'day' | 'week'; current: number; best: number }
  /** The days it was done, among the ones asked for. */
  checkIns: string[]
}

export type HabitInput = { name: string; target: string | null } & (
  { days: Weekday[] } | { timesPerWeek: number }
)

/** A stretch of study named and dated once, for goals to use. Both days are included. */
export interface Semester {
  id: string
  name: string
  startsOn: string
  endsOn: string
  goalCount: number
}

export type SemesterInput = Pick<Semester, 'name' | 'startsOn' | 'endsOn'>

export interface Milestone {
  id: string
  title: string
  isCompleted: boolean
  position: number
}

/** The month or semester a goal is for, with its first and last day. */
export type GoalPeriod = { startsOn: string; endsOn: string } & (
  { kind: 'month'; month: string } | { kind: 'semester'; semesterId: string; name: string }
)

/** Something to reach in a month or a semester, by its milestones or by a number. */
export interface Goal {
  id: string
  title: string
  period: GoalPeriod
  measure:
    | { kind: 'milestones' }
    | { kind: 'number'; target: number; current: number; unit: string | null }
  /** Empty for a goal measured by a number. */
  milestones: Milestone[]
  progress: { done: number; total: number; percent: number }
  /** A goal whose time ran out is "ended", with whatever it reached. */
  status: 'upcoming' | 'active' | 'reached' | 'ended'
}

/** A goal as it is sent: for one month or one semester. */
export type GoalInput = { title: string } & ({ month: string } | { semesterId: string }) & {
    target?: number
    current?: number
    unit?: string | null
    milestones?: string[]
  }

/** Time spent working, from the focus timer or added by hand. */
export interface TimeEntry {
  id: string
  label: string | null
  task: { id: string; title: string; status: TaskStatus } | null
  startedAt: string
  /** Null while the timer is running. */
  endedAt: string | null
  /** When it started, as the person reads it. A timer that ran past midnight ends the day after. */
  date: string
  start: string
  end: string | null
  seconds: number | null
}

export interface TimeEntries {
  entries: TimeEntry[]
  totalSeconds: number
  running: TimeEntry | null
}

export interface TimeEntryInput {
  date: string
  start: string
  end: string
  label: string | null
  taskId?: string | null
}

export interface Dashboard {
  date: string
  today: { total: number; completed: number; tasks: Task[] }
  overdue: { total: number; tasks: number; academicItems: number }
  week: {
    from: string
    to: string
    completed: number
    days: { date: string; completed: number }[]
    due: { total: number; completed: number }
  }
}

export interface AnalyticsDay {
  date: string
  completed: number
  plannedMinutes: number
  /** Of the planned time, the blocks that were marked done. */
  plannedDoneMinutes: number
  trackedMinutes: number
}

type Counts = { total: number; tasks: number; academicItems: number }

/** How a stretch of days went, from the person's own records. */
export interface Analytics {
  from: string
  to: string
  today: string
  completed: Counts
  due: { total: number; completed: number; percent: number | null }
  /** Right now, whatever the period. */
  now: { open: Counts; overdue: Counts }
  time: { plannedMinutes: number; plannedDoneMinutes: number; trackedMinutes: number }
  days: AnalyticsDay[]
  categories: {
    category: CategoryRef | null
    completed: number
    plannedMinutes: number
    trackedMinutes: number
  }[]
  habits: { id: string; name: string; done: number; expected: number; percent: number }[]
  goals: Goal[]
}

export interface WeeklyReview {
  /** The first day of the week it is about. */
  weekOf: string
  wentWell: string
  toChange: string
  nextFocus: string
  updatedAt: string
}

export type ReviewNotes = Pick<WeeklyReview, 'wentWell' | 'toChange' | 'nextFocus'>

/** One week's review, and the work due that week that is still open. */
export interface WeekReview {
  weekOf: string
  review: WeeklyReview | null
  slipped: { tasks: Task[]; academicItems: AcademicItem[] }
}

interface ReminderBase {
  id: string
  /** The moment it came. */
  at: string
  isRead: boolean
}

/** Something the worker reminds of. The API leaves out those that don't hold any more. */
export type Reminder = ReminderBase &
  (
    | {
        kind: 'due' | 'late'
        work: { id: string; title: string; due: Due } & (
          { kind: 'task'; type: null } | { kind: 'academic'; type: AcademicType }
        )
      }
    | { kind: 'block'; block: Block }
    | { kind: 'summary'; dueCount: number; lateCount: number }
  )

export interface AssistantState {
  /** Whether this EduTrack has an AI service to ask. */
  isAvailable: boolean
  dailyQuestions: number
  questionsLeft: number
}

export type SuggestedField =
  | { field: 'due'; from: Due | null; to: Due | null }
  | {
      field: 'title' | 'priority' | 'status' | 'category' | 'subject'
      from: string | null
      to: string | null
    }

/** A change the assistant proposes. Nothing is saved until the student accepts it. */
export interface Suggestion {
  id: string
  action: 'add' | 'change'
  kind: 'task' | 'academic'
  /** The work to change; null for something new. */
  workId: string | null
  title: string
  type: AcademicType | null
  fields: SuggestedField[]
  /** What to send to the usual address for tasks or coursework. */
  input: Partial<TaskInput> | Partial<AcademicInput>
}

export interface AssistantAnswer {
  text: string
  suggestions: Suggestion[]
  questionsLeft: number
}

export interface ChatMessage {
  from: 'student' | 'assistant'
  text: string
}
