/**
 * A web address from what someone typed or pasted, adding https:// when it was left out.
 * Undefined if it can't be one. Only http and https: other kinds could run code when opened.
 */
export function toWebAddress(text: string) {
  const typed = text.trim()
  if (!typed || /\s/.test(typed)) return undefined
  // "localhost:3000" and "notes.app/page:2" have a colon but no scheme.
  const address = /^[a-z][a-z\d+.-]*:(?!\d)/i.test(typed) ? typed : `https://${typed}`
  if (!URL.canParse(address)) return undefined
  const { protocol, hostname, href } = new URL(address)
  if (protocol !== 'https:' && protocol !== 'http:') return undefined
  return hostname.includes('.') ? href : undefined
}

/** The part of an address people recognise: "drive.google.com". */
export const siteOf = (url: string) => new URL(url).hostname.replace(/^www\./, '')
