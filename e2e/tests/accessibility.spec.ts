import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, post, test } from './account.js'

// Runs the axe checker over every page. It finds what a program can find: contrast, missing
// names, wrong roles. It doesn't replace trying a page with a keyboard or a screen reader.

const PUBLIC_PAGES = [
  '/',
  '/signin',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/reset-password#link',
  '/terms',
  '/privacy',
  '/no-such-page',
]
// In two groups, so that no test takes long on a slow machine. Each group signs up an account, and
// the API allows 20 an hour from one address.
const TODAY_PAGES = [
  '/',
  '/tasks',
  '/tasks?layout=board',
  '/tasks/archive',
  '/calendar',
  '/calendar?view=week',
  '/calendar?view=day',
]
const OTHER_PAGES = [
  '/planner',
  '/habits',
  '/goals',
  '/analytics',
  '/review',
  '/academics',
  '/academics/subjects',
  '/settings',
]

async function problemsOn(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  const found = violations.flatMap(({ id, nodes }) =>
    nodes.map((node) => `${id}: ${node.target.join(' ')} | ${node.any[0]?.message ?? node.html}`),
  )
  const tooWide = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  return tooWide > 0 ? [...found, `scrolls sideways by ${tooWide}px`] : found
}

async function check(page: Page, paths: string[]) {
  for (const path of paths) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect.soft(await problemsOn(page), path).toEqual([])
  }
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`in ${colorScheme} colours`, () => {
    test.use({ colorScheme, contextOptions: { reducedMotion: 'reduce' } })

    test('the public pages', async ({ page }) => {
      await check(page, PUBLIC_PAGES)
    })

    test('setup, tasks and calendar', async ({ page, account }) => {
      await page.goto('/signup')
      await post(page, '/auth/signup', { ...account, timeZone: 'Asia/Kolkata' })
      await page.goto('/setup')
      await expect(page.getByRole('button', { name: 'Next: categories' })).toBeVisible()
      expect.soft(await problemsOn(page), 'setup').toEqual([])

      await fillPlanner(page)
      await check(page, TODAY_PAGES)
      await page.goto('/tasks')
      await page.getByRole('button', { name: 'Late essay', exact: true }).click()
      await expect(page.getByRole('dialog', { name: 'Edit task' })).toBeVisible()
      expect.soft(await problemsOn(page), 'a task that is open').toEqual([])
    })

    test('the other pages', async ({ page, account }) => {
      await page.goto('/signup')
      await post(page, '/auth/signup', { ...account, timeZone: 'Asia/Kolkata' })
      await fillPlanner(page)
      await check(page, OTHER_PAGES)
    })
  })
}

/** One of everything, with something late, due today and coming up. */
async function fillPlanner(page: Page) {
  const day = (offset: number) =>
    new Date(Date.now() + offset * 86_400_000).toLocaleDateString('en-CA', {
      timeZone: 'Asia/Kolkata',
    })
  const { categories, subjects } = (await post(page, '/me/onboarding', {
    timeZone: 'Asia/Kolkata',
    subjects: [{ name: 'Physics' }],
  })) as { categories: { id: string }[]; subjects: { id: string }[] }
  const categoryId = categories[0]?.id
  const subjectId = subjects[0]?.id

  await post(page, '/tasks', { title: 'Late essay', priority: 'urgent', due: { date: day(-2) } })
  await post(page, '/tasks', { title: 'Read chapter 4', categoryId, due: { date: day(0) } })
  await post(page, '/tasks', { title: 'Call the library', status: 'in_progress' })
  await post(page, '/tasks', {
    title: 'Buy a notebook',
    status: 'completed',
    due: { date: day(0) },
  })
  await post(page, '/academic-items', {
    type: 'exam',
    title: 'Optics exam',
    subjectId,
    due: { date: day(0), time: '23:30' },
  })
  await post(page, '/academic-items', {
    type: 'assignment',
    title: 'Optics report',
    subjectId,
    status: 'submitted',
    due: { date: day(1) },
  })
  await post(page, '/schedule', {
    title: 'Study',
    categoryId,
    date: day(0),
    start: '09:00',
    end: '10:30',
  })
  await post(page, '/habits', { name: 'Reading', target: '20 pages', timesPerWeek: 3 })
  await post(page, '/goals', { title: 'Read four books', month: day(0).slice(0, 7), target: 4 })
}
