import type { Prisma } from '../../generated/prisma/client.js'
import { addDays, fromDate } from '../../lib/time-zones.js'

export const milestoneSelect = {
  id: true,
  title: true,
  isCompleted: true,
  position: true,
} satisfies Prisma.MilestoneSelect

export const milestoneOrder = [
  { position: 'asc' },
  { id: 'asc' },
] satisfies Prisma.MilestoneOrderByWithRelationInput[]

export const semesterSelect = {
  id: true,
  name: true,
  startsOn: true,
  endsOn: true,
} satisfies Prisma.SemesterSelect

export const goalSelect = {
  id: true,
  title: true,
  month: true,
  targetValue: true,
  currentValue: true,
  unit: true,
  createdAt: true,
  semester: { select: semesterSelect },
  milestones: { select: milestoneSelect, orderBy: milestoneOrder },
} satisfies Prisma.GoalSelect

type GoalRow = Prisma.GoalGetPayload<{ select: typeof goalSelect }>
type SemesterRow = Prisma.SemesterGetPayload<{ select: typeof semesterSelect }>

export const semesterView = ({ startsOn, endsOn, ...semester }: SemesterRow) => ({
  ...semester,
  startsOn: fromDate(startsOn),
  endsOn: fromDate(endsOn),
})

/** The last day of the month that starts on `first`. */
function monthEnd(first: string) {
  const [year = 2000, month = 1] = first.split('-').map(Number)
  return addDays(fromDate(new Date(Date.UTC(year, month, 1))), -1)
}

function periodOf(goal: GoalRow) {
  if (goal.semester) {
    const { id, name, startsOn, endsOn } = semesterView(goal.semester)
    return { kind: 'semester' as const, semesterId: id, name, startsOn, endsOn }
  }
  const startsOn = fromDate(goal.month ?? new Date(0))
  return {
    kind: 'month' as const,
    month: startsOn.slice(0, 7),
    startsOn,
    endsOn: monthEnd(startsOn),
  }
}

function measureOf(goal: GoalRow) {
  if (goal.targetValue === null) return { kind: 'milestones' as const }
  return {
    kind: 'number' as const,
    target: goal.targetValue,
    current: goal.currentValue ?? 0,
    unit: goal.unit,
  }
}

/**
 * How far a goal has got, and where it stands today. One that ran out of time is "ended" with
 * whatever it reached: never marked as failed.
 */
export function goalView(goal: GoalRow, today: string) {
  const period = periodOf(goal)
  const measure = measureOf(goal)
  const done =
    measure.kind === 'number'
      ? measure.current
      : goal.milestones.filter((milestone) => milestone.isCompleted).length
  const total = measure.kind === 'number' ? measure.target : goal.milestones.length
  const percent = total > 0 ? Math.min(100, Math.floor((done / total) * 100)) : 0
  const isReached = total > 0 && done >= total
  const status = isReached
    ? 'reached'
    : today < period.startsOn
      ? 'upcoming'
      : today > period.endsOn
        ? 'ended'
        : 'active'
  return {
    id: goal.id,
    title: goal.title,
    period,
    measure,
    milestones: goal.milestones,
    progress: { done, total, percent },
    status,
  }
}

export type GoalView = ReturnType<typeof goalView>
