import { createServer } from 'node:net'

/** Where the API under test sends its emails. */
export const MAIL_PORT = 4125

const decode = (message: string) =>
  Buffer.from(
    message
      .replace(/=\r\n/g, '')
      .replace(/=([0-9A-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16))),
    'latin1',
  ).toString('utf8')

/** A mail server that keeps what it is sent. It knows just enough of SMTP for one sender. */
export async function openMailbox() {
  const emails: string[] = []
  const server = createServer((socket) => {
    let buffer = ''
    let isMessage = false
    const answer = (line: string) => socket.write(`${line}\r\n`)
    answer('220 mailbox')
    socket.on('error', () => socket.destroy())
    socket.on('data', (data) => {
      buffer += data.toString('latin1')
      for (;;) {
        const ending = isMessage ? '\r\n.\r\n' : '\r\n'
        const end = buffer.indexOf(ending)
        if (end === -1) return
        const text = buffer.slice(0, end)
        buffer = buffer.slice(end + ending.length)
        if (isMessage) {
          emails.push(decode(text))
          isMessage = false
          answer('250 kept')
        } else if (/^DATA/i.test(text)) {
          isMessage = true
          answer('354 go on')
        } else if (/^QUIT/i.test(text)) {
          answer('221 bye')
          socket.end()
        } else answer('250 ok')
      }
    })
  })
  await new Promise<void>((resolve) => server.listen(MAIL_PORT, resolve))
  return { emails, close: () => new Promise((resolve) => server.close(resolve)) }
}
