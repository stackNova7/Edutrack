/**
 * What the Terms and the Privacy Policy need to know about who runs EduTrack. Fill these in
 * before the site goes public. Until then both pages show the square brackets and say that they
 * are drafts.
 */
export const OPERATOR = {
  name: '[NAME]',
  email: '[CONTACT EMAIL]',
  /** Whose law the terms follow. */
  country: '[COUNTRY]',
  minimumAge: '[AGE]',
  hostingCompany: '[HOSTING COMPANY]',
  /** Whose mail server sends the "forgot password" emails (SMTP_URL). */
  emailCompany: '[EMAIL COMPANY]',
  /** How many days the server's logs are kept. */
  logDays: '[NUMBER]',
}

export const isDraft = (operator = OPERATOR) =>
  Object.values(operator).some((value) => value.startsWith('['))
