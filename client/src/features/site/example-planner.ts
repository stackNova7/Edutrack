import { addDays } from '@/lib/dates'
import type {
  AcademicStatus,
  AcademicType,
  CalendarEntry,
  CategoryRef,
  Task,
  TaskPriority,
  TaskStatus,
} from '@/lib/types'

// The made-up planner the landing page shows. Its days count from today, so there is always
// something late, something due today and an exam coming up, whenever someone looks.

const COLLEGE: CategoryRef = { id: 'college', name: 'College', color: '#2563eb' }
const PERSONAL: CategoryRef = { id: 'personal', name: 'Personal', color: '#9333ea' }
const CODING: CategoryRef = { id: 'coding', name: 'Coding', color: '#059669' }
const EXAMS: CategoryRef = { id: 'exams', name: 'Exams', color: '#dc2626' }

interface When {
  /** Days from today: -1 for yesterday. */
  day: number
  time?: string
}

type Entry = (today: string) => CalendarEntry

const base = (title: string, { day, time }: When, isDone: boolean, today: string) => ({
  id: title,
  title,
  due: { date: addDays(today, day), time: time ?? null },
  isDone,
  isOverdue: day < 0 && !isDone,
})

const coursework =
  (
    title: string,
    type: AcademicType,
    subject: string,
    when: When,
    status: AcademicStatus = 'todo',
  ): Entry =>
  (today) => ({
    ...base(title, when, status === 'submitted' || status === 'completed', today),
    kind: 'academic',
    type,
    status,
    subject: { id: subject, name: subject },
  })

const task =
  (
    title: string,
    category: CategoryRef,
    when: When,
    { status = 'todo', priority = 'medium' }: { status?: TaskStatus; priority?: TaskPriority } = {},
  ): Entry =>
  (today) => ({
    ...base(title, when, status === 'completed', today),
    kind: 'task',
    status,
    priority,
    category,
  })

const done = { status: 'completed' } as const

const ENTRIES: Entry[] = [
  coursework('Vectors worksheet', 'assignment', 'Mathematics', { day: -19 }, 'completed'),
  task('Join the coding club', CODING, { day: -16 }, done),
  coursework('Physics class test', 'exam', 'Physics', { day: -13, time: '11:00' }, 'completed'),
  coursework('Book review', 'assignment', 'English', { day: -10 }, 'completed'),
  task('Renew the library card', PERSONAL, { day: -7 }, done),
  coursework('Pendulum lab record', 'lab_record', 'Physics', { day: -5 }, 'submitted'),
  coursework('Maths problem set 4', 'assignment', 'Mathematics', { day: -2 }, 'submitted'),
  coursework('Optics lab record', 'lab_record', 'Physics', { day: -1 }),
  coursework('Linked list assignment', 'assignment', 'Data Structures', { day: 0, time: '23:59' }),
  task('Revise unit 3', EXAMS, { day: 0 }, { priority: 'high' }),
  task('Email the project group', COLLEGE, { day: 0 }),
  task('Return library books', PERSONAL, { day: 1 }),
  coursework('Physics practical', 'practical', 'Physics', { day: 2, time: '10:00' }),
  coursework('Maths mid-semester', 'exam', 'Mathematics', { day: 4, time: '09:30' }),
  task('Finish the portfolio site', CODING, { day: 6 }),
  coursework('Library app, part 1', 'project', 'Data Structures', { day: 8 }),
  coursework('Physics mid-semester', 'exam', 'Physics', { day: 11, time: '09:30' }),
  coursework('Essay draft', 'assignment', 'English', { day: 13 }),
  coursework('Prism lab record', 'lab_record', 'Physics', { day: 15 }),
  task('Book the train home', PERSONAL, { day: 18 }),
  coursework('Library app, part 2', 'project', 'Data Structures', { day: 21 }),
  coursework('Sorting practical', 'practical', 'Data Structures', { day: 25, time: '14:00' }),
]

/** Everything in the example planner, earliest first. */
export const exampleEntries = (today: string) => ENTRIES.map((entry) => entry(today))

/** A task typed in on the landing page. It's due today and forgotten with the page. */
export const typedTask = (title: string, id: string, today: string): CalendarEntry => ({
  ...base(title, { day: 0 }, false, today),
  id,
  kind: 'task',
  status: 'todo',
  priority: 'medium',
  category: null,
})

interface BoardTask {
  title: string
  status: TaskStatus
  category: CategoryRef
  day?: number
  priority?: TaskPriority
  /** How many smaller steps it has, and how many of them are done. */
  steps?: [done: number, total: number]
}

const BOARD: BoardTask[] = [
  { title: 'Return library books', status: 'todo', category: PERSONAL, day: 1 },
  { title: 'Apply for the summer internship', status: 'todo', category: COLLEGE, priority: 'high' },
  {
    title: 'Finish the portfolio site',
    status: 'in_progress',
    category: CODING,
    day: 6,
    steps: [2, 5],
  },
  {
    title: 'Revise unit 3',
    status: 'in_progress',
    category: EXAMS,
    day: 0,
    priority: 'high',
    steps: [1, 3],
  },
  { title: 'Pay the hostel fee', status: 'completed', category: PERSONAL },
  { title: 'Join the coding club', status: 'completed', category: CODING },
]

/** The example's tasks the way the board shows them. */
export const exampleTasks = (today: string): Task[] =>
  BOARD.map(
    ({ title, status, category, day, priority = 'medium', steps: [ticked, total] = [0, 0] }) => ({
      id: title,
      title,
      description: null,
      status,
      priority,
      categoryId: category.id,
      category,
      due: day === undefined ? null : { date: addDays(today, day), time: null },
      isOverdue: false,
      repeat: null,
      archived: false,
      subtasks: Array.from({ length: total }, (_, step) => ({
        id: `${title} ${step}`,
        title: '',
        isCompleted: step < ticked,
      })),
    }),
  )
