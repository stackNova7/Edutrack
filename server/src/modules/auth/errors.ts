import { AppError, invalidFields } from '../../utils/app-error.js'

// Codes the client branches on. On UNAUTHENTICATED it calls /api/auth/refresh once and
// retries; if the refresh also fails, it shows the sign-in page.

export const unauthenticated = () =>
  new AppError(401, 'UNAUTHENTICATED', 'Please sign in to continue.')

export const invalidCredentials = () =>
  new AppError(401, 'INVALID_CREDENTIALS', 'That email and password do not match an account.')

export const emailTaken = (
  message = 'An account with this email already exists. Try signing in instead.',
) =>
  new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.', {
    email: [message],
  })

export const resetLinkEnded = () =>
  new AppError(
    410,
    'RESET_LINK_ENDED',
    'This link has been used already or is more than an hour old. Ask for a new one.',
  )

/** A wrong current password, reported on the field so a form can show it in place. */
export const wrongCurrentPassword = (message = 'That password is not correct.') =>
  invalidFields({ currentPassword: [message] })
