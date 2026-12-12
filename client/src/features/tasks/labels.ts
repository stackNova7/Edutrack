import type { TaskPriority, TaskStatus } from '@/lib/types'

export const PRIORITIES: readonly TaskPriority[] = ['urgent', 'high', 'medium', 'low']
export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  urgent: 'Urgent',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  completed: 'Done',
}
