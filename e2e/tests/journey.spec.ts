import { expect, post, test } from './account.js'
import { openMailbox } from './mailbox.js'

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

test('replace a forgotten password through the emailed link', async ({ page, account }) => {
  const mailbox = await openMailbox()
  const forgotten = 'the password they forgot'
  await page.goto('/signup')
  await post(page, '/auth/signup', { ...account, password: forgotten })
  await post(page, '/auth/signout', {})

  await page.goto('/signin')
  await page.getByLabel('Email').fill(account.email)
  await page.getByRole('link', { name: 'Forgot your password?' }).click()
  await expect(page.getByLabel('Email')).toHaveValue(account.email)
  await page.getByRole('button', { name: 'Email me a link' }).click()
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeFocused()

  await expect.poll(() => mailbox.emails.length).toBe(1)
  await mailbox.close()
  const email = mailbox.emails[0] ?? ''
  expect(email).toContain(`To: ${account.email}`)
  const link = /http\S+/.exec(email)?.[0] ?? ''

  await page.goto(link)
  await page.getByLabel('New password', { exact: true }).fill(account.password)
  await page.getByRole('button', { name: 'Save new password' }).click()
  await expect(page.getByText('Your password is changed')).toBeVisible()
  await page.getByLabel('Email').fill(account.email)
  await page.getByLabel('Password', { exact: true }).fill(account.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('button', { name: 'Next: categories' })).toBeVisible()

  // The link worked once.
  await page.goto(link)
  await page.getByLabel('New password', { exact: true }).fill('yet another password')
  await page.getByRole('button', { name: 'Save new password' }).click()
  await expect(page.getByText('This link has been used already')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ask for a new link' })).toBeVisible()
})
