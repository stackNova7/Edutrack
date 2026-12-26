import { prisma } from '../../lib/prisma.js'
import { fromDate, localDate } from '../../lib/time-zones.js'
import { dueView } from '../../utils/due.js'
import { toTime } from '../schedule/block.view.js'
import { repeatView } from '../tasks/repeat.js'
import { publicUserSelect } from './user.view.js'
import { readPreferences } from './preferences.js'

const byAge = { orderBy: { id: 'asc' } } as const
const byPosition = { orderBy: [{ position: 'asc' as const }, { id: 'asc' as const }] }
const named = { select: { name: true } } as const
/** Titles can repeat, so what points at a task also says its id. */
const taskRef = { select: { id: true, title: true } } as const

const month = (date: Date) => fromDate(date).slice(0, 7)

/**
 * Everything EduTrack keeps about someone, for the file they can download. Things are called by
 * their names rather than our ids, and days are written as the person sees them. What only keeps
 * the account safe (the password's hash and the sign-in tokens) stays out.
 */
export async function exportAccount(userId: string, now: Date) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      ...publicUserSelect,
      sessions: byAge,
      categories: byPosition,
      subjects: byAge,
      tasks: { ...byAge, include: { category: named, subtasks: byPosition } },
      academicItems: { ...byAge, include: { subject: named, links: byPosition } },
      blocks: {
        ...byAge,
        include: { category: named, task: taskRef, days: { orderBy: { date: 'asc' } } },
      },
      habits: { ...byAge, include: { checkIns: { orderBy: { date: 'asc' } } } },
      semesters: { orderBy: { startsOn: 'asc' } },
      goals: { ...byAge, include: { semester: named, milestones: byPosition } },
      timeEntries: { orderBy: { startedAt: 'asc' }, include: { task: taskRef } },
      reviews: { orderBy: { weekOf: 'asc' } },
      notifications: {
        orderBy: { scheduledAt: 'asc' },
        include: {
          task: { select: { title: true } },
          academicItem: { select: { title: true } },
          block: { select: { title: true } },
        },
      },
      assistantUsage: true,
    },
  })
  if (!user) return null
  const zone = user.timeZone

  return {
    file: { from: 'EduTrack', madeAt: now, madeOn: localDate(now, zone) },
    account: {
      name: user.name,
      email: user.email,
      timeZone: zone,
      settings: readPreferences(user.preferences),
      createdAt: user.createdAt,
      setUpAt: user.onboardedAt,
    },
    devices: user.sessions.map((session) => ({
      browser: session.userAgent,
      signedInAt: session.createdAt,
      lastUsedAt: session.lastUsedAt,
      signedOutAt: session.revokedAt,
      expiresAt: session.expiresAt,
    })),
    categories: user.categories.map(({ name, color }) => ({ name, color })),
    subjects: user.subjects.map(({ name, semester, courseLabel }) => ({
      name,
      semester,
      courseLabel,
    })),
    tasks: user.tasks.map((task) => ({
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      category: task.category?.name ?? null,
      due: dueView(task, zone),
      repeat: repeatView(task),
      subtasks: task.subtasks.map(({ title, isCompleted }) => ({ title, isCompleted })),
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
      completedAt: task.completedAt,
      archivedAt: task.archivedAt,
    })),
    coursework: user.academicItems.map((item) => ({
      type: item.type,
      title: item.title,
      subject: item.subject?.name ?? null,
      status: item.status,
      due: dueView(item, zone),
      instructions: item.instructions,
      notes: item.notes,
      links: item.links.map(({ title, url }) => ({ title, url })),
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      submittedAt: item.submittedAt,
      completedAt: item.completedAt,
    })),
    timeBlocks: user.blocks.map((block) => ({
      title: block.title,
      start: toTime(block.startMinute),
      end: toTime(block.endMinute),
      startsOn: fromDate(block.startsOn),
      endsOn: block.endsOn && fromDate(block.endsOn),
      repeatsOn: block.repeatsOn,
      category: block.category?.name ?? null,
      task: block.task,
      days: block.days.map(({ date, state }) => ({ date: fromDate(date), state })),
      createdAt: block.createdAt,
      updatedAt: block.updatedAt,
    })),
    habits: user.habits.map((habit) => ({
      name: habit.name,
      target: habit.target,
      days: habit.days,
      timesPerWeek: habit.timesPerWeek,
      startsOn: fromDate(habit.startsOn),
      doneOn: habit.checkIns.map(({ date }) => fromDate(date)),
      createdAt: habit.createdAt,
      updatedAt: habit.updatedAt,
    })),
    semesters: user.semesters.map(({ name, startsOn, endsOn }) => ({
      name,
      startsOn: fromDate(startsOn),
      endsOn: fromDate(endsOn),
    })),
    goals: user.goals.map((goal) => ({
      title: goal.title,
      month: goal.month && month(goal.month),
      semester: goal.semester?.name ?? null,
      targetValue: goal.targetValue,
      currentValue: goal.currentValue,
      unit: goal.unit,
      milestones: goal.milestones.map(({ title, isCompleted }) => ({ title, isCompleted })),
      createdAt: goal.createdAt,
      updatedAt: goal.updatedAt,
    })),
    trackedTime: user.timeEntries.map(({ label, task, startedAt, endedAt }) => ({
      label,
      task,
      startedAt,
      endedAt,
    })),
    weeklyReviews: user.reviews.map((review) => ({
      weekOf: fromDate(review.weekOf),
      wentWell: review.wentWell,
      toChange: review.toChange,
      nextFocus: review.nextFocus,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
    })),
    reminders: user.notifications.map((reminder) => ({
      kind: reminder.kind,
      about: (reminder.task ?? reminder.academicItem ?? reminder.block)?.title ?? null,
      date: reminder.date && fromDate(reminder.date),
      dueCount: reminder.dueCount,
      lateCount: reminder.lateCount,
      scheduledAt: reminder.scheduledAt,
      readAt: reminder.readAt,
    })),
    assistant: user.assistantUsage && {
      lastUsedOn: fromDate(user.assistantUsage.date),
      questionsThatDay: user.assistantUsage.questions,
    },
  }
}
