/** The company whose computers answer. It's the server's AI_BASE_URL that decides which. */
export const AI_COMPANY = 'Groq'

/** What leaves EduTrack when someone asks a question. The same words wherever it's turned on. */
export const WhatIsSent = () => (
  <p className="text-muted-foreground">
    Your questions go to {AI_COMPANY}, a company in the United States that runs the AI. With them go
    the titles, dates and other short details of the work it looks up, and the names of your
    categories and subjects. Your name, email address, descriptions and notes are left out.
  </p>
)
