import { expect, test as base, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const PASSWORD = 'correct horse battery staple'

/** Sends a request from inside the page, so it carries the page's cookies. */
export const post = (page: Page, path: string, body: unknown) =>
  page.evaluate(
    async ([path, body]) => {
      const response = await fetch(`/api${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`)
      return response.status === 204 ? null : ((await response.json()) as unknown)
    },
    [path, body] as const,
  )

interface Fixtures {
  account: { name: string; email: string; password: string }
  cleanConsole: void
}

export const test = base.extend<Fixtures>({
  /** Fails a test whose page threw an error or needed something its security policy refuses. */
  cleanConsole: [
    async ({ page }, use) => {
      const problems: string[] = []
      page.on('pageerror', (error) => problems.push(error.message))
      page.on('console', (message) => {
        if (/content security policy/i.test(message.text())) problems.push(message.text())
      })
      await use()
      expect(problems).toEqual([])
    },
    { auto: true },
  ],

  /** Details for a new account. Whatever is signed in at the end of the test is deleted. */
  account: async ({ page }, use) => {
    await use({
      name: 'Asha Rao',
      email: `e2e.${randomUUID()}@example.com`,
      password: PASSWORD,
    })
    await page.evaluate(
      (currentPassword) =>
        fetch('/api/me/delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ currentPassword }),
        }).then(() => undefined),
      PASSWORD,
    )
  },
})

export { expect }
