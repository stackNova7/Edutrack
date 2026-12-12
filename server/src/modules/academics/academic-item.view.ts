import type { Prisma } from '../../generated/prisma/client.js'
import { dueView } from '../../utils/due.js'
import { isItemOverdue } from './academic-status.js'

export const academicItemSelect = {
  id: true,
  type: true,
  title: true,
  instructions: true,
  notes: true,
  status: true,
  subjectId: true,
  subject: { select: { id: true, name: true } },
  dueAt: true,
  dueHasTime: true,
  submittedAt: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,
  links: {
    select: { id: true, title: true, url: true },
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
  },
} satisfies Prisma.AcademicItemSelect

type AcademicItemRow = Prisma.AcademicItemGetPayload<{ select: typeof academicItemSelect }>

/** An academic item as the API sends it. */
export function toAcademicItemView(
  { dueAt, dueHasTime, ...item }: AcademicItemRow,
  zone: string,
  now: Date,
) {
  return {
    ...item,
    due: dueView({ dueAt, dueHasTime }, zone),
    isOverdue: isItemOverdue({ ...item, dueAt }, now),
  }
}
