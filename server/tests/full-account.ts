import { prisma } from '../src/lib/prisma.js'

const day = (date: string) => new Date(`${date}T00:00:00Z`)

/** Puts at least one row about this person in every table. */
export async function fillAccount(userId: string) {
  const category = await prisma.category.create({
    data: { userId, name: 'College', color: '#2563eb' },
  })
  const subject = await prisma.subject.create({
    data: { userId, name: 'Physics', semester: 'Semester 3' },
  })
  const task = await prisma.task.create({
    data: {
      userId,
      categoryId: category.id,
      title: 'Read chapter 4',
      description: 'Pages 80 to 104',
      // 23:59:59.999 on 10 March in Kolkata.
      dueAt: new Date('2027-03-10T18:29:59.999Z'),
      subtasks: { create: { title: 'Take notes', position: 0 } },
    },
  })
  const item = await prisma.academicItem.create({
    data: {
      userId,
      subjectId: subject.id,
      type: 'assignment',
      title: 'Optics report',
      notes: 'Ask about the lens',
      links: { create: { url: 'https://example.com/brief', position: 0 } },
    },
  })
  await prisma.scheduleBlock.create({
    data: {
      userId,
      categoryId: category.id,
      taskId: task.id,
      title: 'Study',
      startMinute: 540,
      endMinute: 600,
      startsOn: day('2027-03-08'),
      repeatsOn: ['mon'],
      days: { create: { date: day('2027-03-08'), state: 'completed' } },
    },
  })
  await prisma.habit.create({
    data: {
      userId,
      name: 'Reading',
      timesPerWeek: 3,
      startsOn: day('2027-03-01'),
      checkIns: { create: { date: day('2027-03-02') } },
    },
  })
  await prisma.semester.create({
    data: {
      userId,
      name: 'Spring 2027',
      startsOn: day('2027-01-04'),
      endsOn: day('2027-05-28'),
      // On its own, a semester with a goal can't be deleted.
      goals: {
        create: {
          userId,
          title: 'Pass physics',
          milestones: { create: { title: 'Midterm', position: 0 } },
        },
      },
    },
  })
  await prisma.timeEntry.create({
    data: { userId, taskId: task.id, startedAt: new Date('2027-03-08T09:00:00Z') },
  })
  await prisma.weeklyReview.create({
    data: { userId, weekOf: day('2027-03-01'), wentWell: 'Slept early' },
  })
  await prisma.notification.create({
    data: {
      userId,
      kind: 'due',
      key: 'internal-key',
      scheduledAt: new Date('2027-03-10T12:00:00Z'),
      academicItemId: item.id,
    },
  })
  await prisma.passwordReset.create({
    data: { userId, tokenHash: `hash-${userId}`, expiresAt: new Date('2027-03-10T12:00:00Z') },
  })
  await prisma.assistantUsage.create({
    data: { userId, date: day('2027-03-09'), questions: 2 },
  })
}
