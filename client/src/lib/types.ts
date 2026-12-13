// What the API sends. The README documents each route.

export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'

export interface Preferences {
  studyDays: Weekday[]
  weekStartsOn: 'mon' | 'sun'
  notifications: {
    taskReminders: boolean
    reminderMinutesBefore: number
    dailySummary: boolean
  }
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
