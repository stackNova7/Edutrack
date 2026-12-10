import { AppError } from '../../utils/app-error.js'

// Codes the client branches on. On UNAUTHENTICATED it calls /api/auth/refresh once and
// retries; if the refresh also fails, it shows the sign-in page.

export const unauthenticated = () =>
  new AppError(401, 'UNAUTHENTICATED', 'Please sign in to continue.')

export const invalidCredentials = () =>
  new AppError(401, 'INVALID_CREDENTIALS', 'That email and password do not match an account.')

export const emailTaken = () =>
  new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.', {
    email: ['An account with this email already exists. Try signing in instead.'],
  })

/** A wrong current password, reported on the field so a form can show it in place. */
export const wrongCurrentPassword = (message = 'That password is not correct.') =>
  new AppError(400, 'VALIDATION_ERROR', 'Some fields need fixing before this can be saved.', {
    currentPassword: [message],
  })
