import type { AcademicItem, AcademicStatus, AcademicType } from '@/lib/types'

export const TYPES: readonly AcademicType[] = [
  'assignment',
  'exam',
  'project',
  'lab_record',
  'practical',
]
export const TYPE_LABELS: Record<AcademicType, string> = {
  assignment: 'Assignment',
  exam: 'Exam',
  project: 'Project',
  lab_record: 'Lab record',
  practical: 'Practical',
}

const STATUS_LABELS: Record<AcademicStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  submitted: 'Handed in, waiting for the result',
  completed: 'Completed',
}

/** The statuses a type can have. You sit an exam, so there is nothing to hand in. */
export const statusesFor = (type: AcademicType) =>
  (Object.keys(STATUS_LABELS) as AcademicStatus[])
    .filter((status) => type !== 'exam' || status !== 'submitted')
    .map((status) => ({ status, label: STATUS_LABELS[status] }))

/** Handed-in work is out of the student's hands, so it counts as done too. */
export const isFinished = (status: AcademicStatus) =>
  status === 'submitted' || status === 'completed'

/** Where ticking an item takes it: work is handed in, an exam is simply over. */
export const statusWhenTicked = ({ type }: Pick<AcademicItem, 'type'>): AcademicStatus =>
  type === 'exam' ? 'completed' : 'submitted'

export const tickLabel = ({ type, title }: Pick<AcademicItem, 'type' | 'title'>) =>
  `Mark “${title}” as ${type === 'exam' ? 'done' : 'handed in'}`
