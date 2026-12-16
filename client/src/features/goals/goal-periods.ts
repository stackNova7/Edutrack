import { daysBetween, formatDate, monthStart, rangeLabel } from '@/lib/dates'
import type { Goal, GoalPeriod } from '@/lib/types'

// How goals read on screen. A goal whose time ran out says what it reached, never that it failed.

/** "December 2026" for "2026-12". */
export const monthLabel = (month: string) =>
  formatDate(`${month}-01`, { month: 'long', year: 'numeric' })

export const periodName = (period: GoalPeriod) =>
  period.kind === 'month' ? monthLabel(period.month) : period.name

/** What a period is called in a menu, and what it holds on to while a goal moves. */
export const periodKey = (period: GoalPeriod) =>
  period.kind === 'month' ? `month:${period.month}` : `semester:${period.semesterId}`

/** "4.5", "1,200": numbers the way the reader writes them, with at most two decimals. */
export const amount = (value: number) =>
  new Intl.NumberFormat(navigator.language, { maximumFractionDigits: 2 }).format(value)

/** "3 of 5 milestones", "4 of 12 books", "Add a milestone to count". */
export function progressLabel(goal: Goal) {
  const { done, total } = goal.progress
  if (goal.measure.kind === 'number') {
    const unit = goal.measure.unit ? ` ${goal.measure.unit}` : ''
    return `${amount(done)} of ${amount(total)}${unit}`
  }
  if (total === 0) return 'No milestones yet'
  return `${done} of ${total} ${total === 1 ? 'milestone' : 'milestones'}`
}

/** How much time is left, or when it starts. Only for a goal not reached yet. */
export function timeLabel(goal: Goal, today: string) {
  const { startsOn, endsOn } = goal.period
  if (goal.status === 'reached') return 'Reached'
  if (goal.status === 'ended') return `Ended at ${goal.progress.percent}%`
  if (goal.status === 'upcoming')
    return `Starts ${formatDate(startsOn, { day: 'numeric', month: 'long' })}`
  const left = daysBetween(today, endsOn)
  if (left === 0) return 'Last day today'
  // Today counts as one of them.
  return `${left + 1} days left`
}

/** The next milestone to do, if a goal has one. */
export const nextMilestone = (goal: Goal) =>
  goal.milestones.find((milestone) => !milestone.isCompleted)

export interface PeriodGroup {
  key: string
  name: string
  dates: string
  goals: Goal[]
}

export interface GoalBands {
  /** Months and semesters that today falls in. */
  now: PeriodGroup[]
  later: PeriodGroup[]
  earlier: PeriodGroup[]
}

/** Goals by their month or semester, in three bands: now, coming up, and over. */
export function bandsOf(goals: Goal[], today: string): GoalBands {
  const groups = new Map<string, PeriodGroup & { period: GoalPeriod }>()
  for (const goal of goals) {
    const key = periodKey(goal.period)
    const group = groups.get(key) ?? {
      key,
      period: goal.period,
      name: periodName(goal.period),
      dates: rangeLabel(goal.period.startsOn, goal.period.endsOn),
      goals: [],
    }
    group.goals.push(goal)
    groups.set(key, group)
  }
  // Goals arrive sorted by start, so the groups are too.
  const bands: GoalBands = { now: [], later: [], earlier: [] }
  for (const { period, ...group } of groups.values()) {
    if (period.startsOn > today) bands.later.push(group)
    else if (period.endsOn < today) bands.earlier.unshift(group)
    else bands.now.push(group)
  }
  return bands
}

/** "2 of 5 reached", over the goals of now. */
export function nowSummary(bands: GoalBands) {
  const goals = bands.now.flatMap((group) => group.goals)
  if (goals.length === 0) return undefined
  const reached = goals.filter((goal) => goal.status === 'reached').length
  return reached === goals.length ? 'All reached so far.' : `${reached} of ${goals.length} reached`
}

/** The months a goal can be set for: a year either side of today, and the one it has. */
export function monthChoices(today: string, current?: string) {
  const months = Array.from({ length: 25 }, (_, index) => monthStart(today, index - 12).slice(0, 7))
  if (current && !months.includes(current)) months.push(current)
  return months.sort()
}

/** Goals to work on now, the ones ending soonest first. */
export const goalsUnderWay = (goals: Goal[]) =>
  goals
    .filter((goal) => goal.status === 'active')
    .sort((a, b) => a.period.endsOn.localeCompare(b.period.endsOn))
