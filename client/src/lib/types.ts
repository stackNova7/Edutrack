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

export type AcademicType = 'assignment' | 'exam' | 'project' | 'lab_record' | 'practical'

interface EntryBase {
  id: string
  title: string
  due: Due
  isDone: boolean
}

export type CalendarEntry =
  | (EntryBase & { kind: 'task'; priority: TaskPriority; category: CategoryRef | null })
  | (EntryBase & {
      kind: 'academic'
      type: AcademicType
      subject: { id: string; name: string } | null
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
