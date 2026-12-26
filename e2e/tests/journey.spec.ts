import { expect, test } from './account.js'

test('sign up, add an assignment, see it on the calendar and complete it', async ({
  page,
  account,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Create your account' }).first().click()
  await page.getByLabel('Name').fill(account.name)
  await page.getByLabel('Email').fill(account.email)
  await page.getByLabel('Password', { exact: true }).fill(account.password)
  await page.getByRole('button', { name: 'Create account' }).click()

  await page.getByRole('button', { name: 'Next: categories' }).click()
  await page.getByRole('button', { name: 'Next: subjects' }).click()
  await page.getByRole('button', { name: 'Finish setup' }).click()

  await page.getByRole('link', { name: 'Academics' }).click()
  await page.getByRole('button', { name: 'Add coursework' }).click()
  const added = page.getByRole('dialog', { name: 'New coursework' })
  await added.getByLabel('Title').fill('Optics report')
  // Today is on every month's grid; another day could fall in the next month.
  const today = await page.evaluate(() => new Date().toLocaleDateString('en-CA'))
  await added.getByLabel('Due date').fill(today)
  await added.getByRole('button', { name: 'Add assignment' }).click()
  await expect(page.getByText('“Optics report” added')).toBeVisible()

  await page.getByRole('link', { name: 'Calendar' }).click()
  await page.getByRole('button', { name: /^Optics report ?, Assignment/ }).click()
  const opened = page.getByRole('dialog', { name: 'Edit assignment' })
  await opened.getByLabel('Status').selectOption({ label: 'Completed' })
  await opened.getByRole('button', { name: 'Save changes' }).click()
  await expect(
    page.getByRole('button', { name: /^Optics report ?, Assignment.*done$/ }),
  ).toBeVisible()

  // It is still done after coming back to it.
  await page.reload()
  await expect(
    page.getByRole('button', { name: /^Optics report ?, Assignment.*done$/ }),
  ).toBeVisible()
})

test('sign out, sign in again and delete the account', async ({ page, account }) => {
  await page.goto('/signup')
  await page.getByLabel('Name').fill(account.name)
  await page.getByLabel('Email').fill(account.email)
  await page.getByLabel('Password', { exact: true }).fill(account.password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.getByRole('button', { name: 'Next: categories' }).click()
  await page.getByRole('button', { name: 'Next: subjects' }).click()
  await page.getByRole('button', { name: 'Finish setup' }).click()

  await page.getByRole('button', { name: account.name }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await page.goto('/signin')
  const signIn = async () => {
    await page.getByLabel('Email').fill(account.email)
    await page.getByLabel('Password', { exact: true }).fill(account.password)
    await page.getByRole('button', { name: 'Sign in' }).click()
  }
  await signIn()

  await page.getByRole('link', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Delete account' }).click()
  const question = page.getByRole('alertdialog', { name: 'Delete your account?' })
  await question.getByLabel('Your password').fill(account.password)
  await question.getByRole('button', { name: 'Delete account' }).click()
  await expect(page.getByText('Your account is deleted')).toBeVisible()

  await signIn()
  await expect(page.getByText('That email and password do not match an account.')).toBeVisible()
})
