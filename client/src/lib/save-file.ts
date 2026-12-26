/** Hands a text file to the browser, which saves it where the person's downloads go. */
export function saveFile(name: string, text: string, type: string) {
  const address = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = address
  link.download = name
  link.click()
  // Some browsers start reading the file only after the click is over.
  setTimeout(() => URL.revokeObjectURL(address), 60_000)
}
