/**
 * What the host must send with the built site. `npm run preview` sends the same, so the browser
 * tests fail if a change needs something the policy doesn't allow.
 */
export const PAGE_HEADERS = {
  // Everything comes from the site itself, so a script or address slipped into a page is refused.
  'Content-Security-Policy': [
    "default-src 'self'",
    // The dialogs and the messages at the edge of the screen add their styles while running.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Content-Type-Options': 'nosniff',
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=()',
}
