# EduTrack — Implementation Plan

Source: EduTrack Full-Stack Project Blueprint (14 pages).
Goal: a polished personal productivity workspace for students that answers four questions —
**What do I need to do today? What is due next? How am I progressing? What should I focus on now?**

Order of work: **Backend MVP → Frontend MVP (user directs the UI) → later phases on both sides.**

---

## Stack

| Layer | Choice |
|---|---|
| Frontend | React + TypeScript (Vite), React Router, TanStack Query |
| UI | Tailwind CSS + shadcn/ui (via the shadcn MCP server), lucide icons, Motion for subtle animation |
| Charts | Recharts (shadcn chart wrappers) |
| Kanban / calendar | The browser's own drag and drop, with a menu on each card for keyboards and touch screens; calendar built on shadcn primitives |
| Backend | Node.js + Express + TypeScript, Zod validation |
| Database | PostgreSQL in Docker + Prisma ORM and migrations |
| Auth | Argon2 password hashing, JWT in secure HTTP-only cookies, refresh token, rate limiting |
| Later | Redis + BullMQ (recurring tasks, reminders), Socket.IO (only if collaboration), Cloudinary (attachments), an AI model API (assistant), reminders by message at the very end (Telegram and browser notifications, then WhatsApp) |
| Testing | Vitest + Supertest (API), Playwright (end-to-end) |
| CI/CD / Deploy | GitHub Actions; Vercel (client) + Render/Railway (API + Postgres) |

Installed locally: Node 25, npm 11, Docker 29, Git. No local Postgres — it runs in Docker.

## Tools, MCP servers and plugins for the UI

- **shadcn/ui MCP** — pull components (sidebar, data table, dialog, sheet, command palette, calendar, chart, tabs, badge, progress) and apply a tweakcn theme.
- **Superdesign** — design screens on a canvas and compare variants before coding.
- **frontend-design** — pick a deliberate visual direction (type, colour, layout) so it doesn't look like a template.
- **VectorLab UX skills** — spacing, typography, colour, anti-slop, forms, empty states, loaders, motion, reduced motion, keyboard, viewports; `ux-audit` before each screen is called done.
- **design-taste-frontend (Taste Skill)** — installed user-wide 2026-12-11; built for marketing/landing pages, so use it for the EduTrack landing page. When invoked it adds a Stop hook that runs its browser "gate" (Node + headless Chrome) before a turn can end.
- **antislop 4.1.0** (`antislop`, `-ui`, `-human`, `-layoutmobile`, `-copywriting`) — installed user-wide 2026-12-11. Rule sets for UI, accessibility with a contrast checker, responsive layout, and copy. On first UI work in a session it asks DURING (apply while building) or AFTER (audit at the end) unless a default is saved with `npx antislop-ai --mode during`.
- **dataviz** — consistent, accessible analytics charts.
- **Built-in browser** — preview every screen at 375px (mobile) and 1280px (desktop).
- **code-review / security-review** — before launch.

---

## Part A — Backend MVP

### Phase 0 · Project setup ✅ (2026-12-11, branch `phase-0/setup`)
- [x] npm-workspaces monorepo with `client/`, `server/`, `docker-compose.yml`, `README.md` (blueprint §16)
- [x] Postgres 17 container on 127.0.0.1:5432 with separate `edutrack` and `edutrack_test` databases; `.env.example`, secrets kept out of Git
- [x] Express 5 + TS skeleton: validated env, one error shape, Pino request logs (credentials redacted), Helmet, CORS, `/api/health`
- [x] Prisma 7 (pg driver adapter); ESLint (type-aware) + Prettier; Vitest + Supertest (4 tests)
- [x] Vite + React 19 client with `/api` proxy; template page left as-is until the frontend phase

Notes: Prisma pinned to stable 7.10.1 (its CLI `latest` tag is an 8.0 RC); TypeScript 6.0 (typescript-eslint doesn't support 7 yet); `effect` overridden to 3.22.6 for a ReDoS advisory in Prisma's CLI; dev server uses `node --watch --import tsx` because `tsx watch` stalls under `concurrently` on Windows.

### Phase 1 · Foundation (auth + users) ✅ (2026-12-11, branch `phase-1/auth`)
- [x] Prisma models: User (time zone; preferences JSON: study days, week start, notifications), Session, Category, Subject
- [x] Sign up / sign in / sign out / refresh / me — Argon2id, HTTP-only SameSite=Strict cookies, rate-limited auth routes
- [x] `requireAuth` middleware (checks the session is still live); every query scoped to `userId`
- [x] Onboarding endpoint: preferences + default categories (College, Personal, Coding, Exams, Health/Routine) + subjects, once
- [x] Profile update (email change needs the current password) + change password (signs out other devices)
- [x] Origin check on data-changing requests; `Cache-Control: no-store` on the API; 40 new tests (44 in all)

Notes: 15-minute access JWT plus a refresh token that is replaced on every use; replaying an old one after a 30-second grace window ends the session. Rate limits live in memory (one server instance); a shared store such as Redis comes with scaling. Expired sessions are cleaned up at each sign-in; a scheduled cleanup arrives with the jobs phase. Category editing (CRUD) came in Phase 2 and subject editing in Phase 3.

### Phase 2 · Core tasks ✅ (2026-12-12, branch `phase-2/tasks`)
- [x] Models: Task, Subtask (status To Do / In Progress / Completed, priority, dueAt, completedAt, archivedAt)
- [x] Category CRUD with ordering and open-task counts (blueprint §11 puts categories here)
- [x] Task CRUD + archive; subtasks with ordering
- [x] Filter / sort / search / paginate (due date, priority, category, status)
- [x] Views: today, upcoming, overdue, in the person's own time zone
- [x] Status-transition rules (sets/clears `completedAt`), indexes on `userId + dueAt/status`

Notes: a due date without a time is stored as the last moment of that local day, and is moved when the person changes time zone so it keeps its date; tasks with a time keep their exact moment. The recurrence rule moved to Phase 6, where the generator that uses it is built. Date maths uses Luxon.

### Phase 3 · Academics + calendar ✅ (2026-12-12, branch `phase-3/academics`)
- [x] Models: AcademicItem (assignment, exam, project, lab record, practical) linked to Subject; AcademicLink
- [x] Subject CRUD; academic item CRUD with instructions, notes, submission status, link attachments
- [x] Calendar feed: one date-range endpoint merging tasks, academic deadlines and (later) schedule blocks
- [x] Dashboard summary endpoint: today's tasks, next deadlines, overdue count, weekly completion

Notes: statuses are the task ones plus `submitted`, which counts as done. Exams skip `submitted` and are never overdue once their date has passed. Deleting a subject keeps its coursework. Links must be http(s). Weekly progress counts work on the day it was handed in. Due-date, filter and paging rules are shared by tasks and academic items (`server/src/utils`). File uploads wait for object storage.

### Phase A tests ✅
- [x] Unit: status rules, due-date maths, time-zone handling
- [x] Integration: auth flow, task CRUD, permission checks (user A can't read user B), filters

---

## Part B — Frontend MVP  *(in progress, one slice per branch)*

**Visual direction (user's pick, 2026-12-11): look like https://www.tasteskill.dev/** — its visual language, not its branding or copy.
Tokens measured from the site:
- Palette: warm cream page `#f8f4ee`, white cards, sunk panels `#f3eee7`; espresso ink text `#1a0e08`; one orange accent `#ff5b14` (hot `#ff7a2e`, peach `#ffc9a3`, rust `#7a2306`); focus ring `#c2410c`
- Hero: dark espresso → orange glow gradient with cream headline text, fine grain
- Type: one rounded geometric sans (Google Sans Flex) for everything, semibold headlines with tight tracking (−0.04em), monospace for code/numbers
- Shape: big soft cards (26px radius), hairline ring + long soft warm shadow, floating pill nav with blur
- Motion: expo ease-out, 0.14–0.2s on hover, ~0.9s staggered entrance on landing only
- Product UI shown inside cards (lists, status chips) — fits EduTrack's task and deadline widgets

Where it applies: a marketing landing page (taste skill fits here), and the same palette/type/cards carried into the app shell. The gradient belongs on the landing, sign-in and sign-up pages. App screens stay calm and dense: no gradient inside the app.

### Frontend 1 · Theme, shell, auth, dashboard, tasks ✅ (2026-12-12, branch `frontend/foundation`)
- [x] Turn the tokens above into the Tailwind/shadcn theme (light and espresso dark mode, following the device unless changed)
- [x] App shell: sidebar on desktop, narrow rail on tablets, bottom bar on phones, "New task" everywhere (button + `N` shortcut)
- [x] Auth pages + first-time setup (study days, week start, time zone, categories, subjects)
- [x] Dashboard: greeting, today's focus, quick add, next 7 days, weekly progress
- [x] My Tasks: list with views, filters, search, priority and due dates, subtasks in a side sheet, undo after ticking
- [x] For these screens: empty, loading and error states, keyboard access, both themes, 320px to desktop, `ux-audit`
- [x] Client tests for dates, the API client and the task filters

### Frontend 2 · Coursework ✅ (2026-12-13, branch `frontend/coursework`)
- [x] Academics: assignments, exams, projects, lab records and practicals in six views, with search and filters by type and subject
- [x] Coursework sheet: subject, due date, status, instructions, links and the student's own notes
- [x] Handing in, then completing: ticking hands work in, "Mark as completed" follows once the result is back, undo after both
- [x] Subjects: add, edit and delete, with how much is open in each; in the sidebar on the Academics pages
- [x] Dashboard: coursework due today, late coursework, and upcoming entries that open where you are
- [x] The same states, keyboard, theme, size and `ux-audit` checks; tests for the filters, links and status rules

### Frontend 3 · Calendar ✅ (2026-12-13, branch `frontend/calendar`)
- [x] Month, week and day with tasks, coursework and exams, each with its own mark; the marks' key can also hide a kind
- [x] Wide windows show titles in the grid; phones, tablets and small windows show marks, with the chosen day's list below
- [x] Adding from a day, opening an entry where you are, and ticking with undo in the day lists
- [x] The view, the day and what is hidden are in the page address, so links, reloads and the back button work
- [x] The same states, keyboard, theme, size and `ux-audit` checks; tests for the dates, address and summaries

### Frontend 4 · Settings ✅ (2026-12-13, branch `frontend/settings`)
- [x] Profile: name and email; a new email asks for the current password
- [x] Password: changing it signs out every other device and says how many
- [x] Your week: study days, first day of the week and time zone, with the same fields as setup
- [x] Categories: add, rename, recolour, reorder and delete, kept in step with the sidebar and the tasks
- [x] On this device: the colour theme and the keyboard shortcuts
- [x] Asks before another page, the back button or a reload drops unsaved changes
- [x] The same states, keyboard, theme, size and `ux-audit` checks; tests for the category colours and order

Notification settings came with the reminders in Phase 6. Study days were only saved at first; the Daily Planner (Phase 4) is the first screen that uses them.

### Frontend 5 · Task board and archive ✅ (2026-12-13, branch `frontend/board`)
- [x] My Tasks as a list or a board, with the same search and filters; each device remembers the last one used
- [x] Board: To do, In progress and Done, with a count and an add button in every column
- [x] Move a task by dragging it, or from the menu on its card. It moves at once and goes back if saving fails
- [x] Archive: put a task away from its card, its sheet or the Done list, with Undo; find, change, restore or delete it on its own page
- [x] The same states, keyboard, theme, size and `ux-audit` checks; tests for the moves, columns, archive and address

### Frontend 6 · Command palette ✅ (2026-12-13, branch `frontend/palette`)
- [x] Opens from any page with Ctrl+K (⌘K on a Mac), or with the Search button in the sidebar, rail and phone header
- [x] Goes to any page, category or subject, adds a task or coursework, changes the colours and signs out
- [x] Finds tasks and coursework by title or notes, unfinished first, and opens them where you are; the rest of a long list opens on its page
- [x] What was typed becomes the title when adding something new
- [x] Stays out of the way of an open sheet, so unsaved work can't be lost
- [x] The same states, keyboard, theme, size and `ux-audit` checks; tests for the matching and the order of results

### Frontend 7 · Landing page, Terms and Privacy ✅ (2026-12-13, branch `frontend/landing`)
- [x] People who aren't signed in see a landing page at `/`; everyone else gets the dashboard as before
- [x] It opens at once for new visitors, even while the API is slow or down
- [x] One made-up planner runs through the page, drawn with the app's own parts and dated from today; the dashboard in it can be tried and saves nothing
- [x] Says plainly what EduTrack doesn't do yet: reminders only inside the app, no import, no link to a college
- [x] Terms of Service and Privacy Policy, written from what the code stores today and linked from sign-up, Settings and the landing page
- [x] Both legal pages say they are drafts until the details in `client/src/features/site/operator.ts` are filled in
- [x] Checked at 320 to 1440px, in both themes, by keyboard, with the API down, and signed out, in setup and signed in; tests for the example planner and the draft notice

Notes: the motif is a week strip of seven planner tabs (landing page, sign-in, setup, dashboard). Orange marks the one main action, today, and done work. In the light theme that orange is `#f24e08`, a shade deeper than the measured `#ff5b14`, so buttons and chart bars keep 3:1 contrast on cream. Headings and text use three weights at most. The logo is the name as text, in the app's own typeface (decided 2026-12-13).

### Frontend 8 · Each page's code on demand ✅ (2026-12-13, branch `frontend/code-splitting`)
- [x] Every page is a file of its own, fetched when it's opened. JavaScript for a first visit, gzipped: landing page 164 kB, Terms and Privacy 145 kB, sign-in and sign-up 171 kB (all were 239 kB); the app's own pages need 224 to 233 kB
- [x] The page being opened is fetched while the API says who is asking, and the pages people usually open next are fetched two seconds later, so moving around feels the same as before
- [x] A page that's slow shows "Opening…"; one that doesn't arrive says so and can be tried again, with the app's navigation still working
- [x] Links to one part of a page (`/privacy#cookies`) land there, and a reload returns to the same place, also when the page's code is late
- [x] Checked on the real build with files delayed, dropped and replaced by a newer version; tests for the loading code

Pages are listed in `client/src/app/lazy-pages.ts`. Import a page from there, never from its own file.

### Still to build
- [ ] The same states, keyboard, theme, size and `ux-audit` checks for each new screen

---

## Part C — After the MVP (backend + frontend together)

### Phase 4 · Daily productivity
- [x] Daily Planner ✅ (2026-12-13, branch `phase-4/planner`)
  - [x] Time blocks for classes, study, exercise, breaks and the rest, each with a category and, when useful, a task
  - [x] Weekly repeats on chosen days, with an optional last day. One day can be changed, moved or removed; a change to later days leaves earlier ones as they were
  - [x] The day as a timeline that also shows the free time, what is on now and blocks at the same time
  - [x] Planned and done, in hours, for the day and by category. An unfinished day is only ever described in hours
  - [x] Open tasks due by that day that have no time set aside yet, ready to plan
  - [x] Time blocks in the calendar (with a filter) and today's plan on the dashboard
  - [x] On phones, More in the bottom bar opens Planner, Academics and Settings
  - [x] The same states, keyboard, theme and size checks; tests for the API, the timeline and the suggested times
- [x] Habits ✅ (2026-12-14, branch `phase-4/habits`)
  - [x] A habit is for chosen days, or for a number of times a week on any days, with an optional target such as "20 pages" beside its name
  - [x] One tick a day, for today or any earlier day; days still to come can't be ticked
  - [x] Current and best streak, worked out from the check-ins: in days for chosen days, in weeks for a number of times a week. Today and this week stay open until they're over
  - [x] The week as a grid, with how often each habit was done, and the month in shades of orange for all habits or one
  - [x] A day without a check-in is left plain and never called missed. A rest day doesn't count against a number of times a week
  - [x] Today's habits on the dashboard, "New habit" in the command palette, Habits in the sidebar and under More
  - [x] The same states, keyboard, theme and size checks; tests for the API, the streaks and the counts
- [x] Goals ✅ (2026-12-16, branch `phase-4/goals`)
  - [x] A goal is for one month, or for a semester whose name and dates are set once in Settings and used again
  - [x] Each goal is measured by milestones to tick off, or by a number to reach in its own unit, such as 12 books. The choice stays once the goal exists
  - [x] A progress bar on every goal, with "3 of 5 milestones" or "4 of 12 books", the days left, and the next milestone
  - [x] Goals grouped by month or semester into Now, Coming up and Earlier. A goal whose time ran out says "Ended at 60%", in grey, never that it failed
  - [x] A +1 button for number goals, and milestones ticked, added and removed straight from the goal's sheet
  - [x] A semester can't be deleted while goals use it; its goals have to move first
  - [x] Goals under way on the dashboard, ending soonest first; "New goal" in the command palette, Goals in the sidebar and under More
  - [x] The same states, keyboard, theme and size checks; tests for the API, the labels and the grouping

### Phase 5 · Insights
- [x] TimeEntry + focus timer ✅ (2026-12-16, branch `phase-5/focus-timer`)
  - [x] A stopwatch, not a Pomodoro (that can come later): start it on its own or for a task, and it keeps running across pages and after a reload, because the server keeps the start time
  - [x] Always in view: under Search in the sidebar, and in the top bar on a phone, with the time running and a stop button. Starting another one stops the first
  - [x] Time added by hand, and every record fixable: its day, start and end, its note. A record can't be in the future, last over a day, or overlap other time, the running timer included
  - [x] Each task shows the time spent on it, its timer and its latest records; the planner shows a day's tracked time beside what was planned. Deleting a task keeps its time
  - [x] "Start the focus timer" and "Stop the focus timer" in the command palette
  - [x] The same states, keyboard, theme and size checks; tests for the API and the labels
- [x] Analytics ✅ (2026-12-17, branch `phase-5/analytics`)
  - [x] One page for a week or a month, opening on this week, with arrows for earlier ones; the period stays in the address
  - [x] At a glance: finished in the period, the share of what was due that is done, and what is open and overdue right now
  - [x] Finished each day (a week) or each week (a month), and time planned beside time tracked, as bars on the week-strip line
  - [x] By category, habits against what they asked for, and the goals of that month or semester
  - [x] All from the person's own records; there is no demo data, and an empty period says what would fill it
  - [x] In the sidebar, under More on a phone, in Ctrl+K, and linked from the dashboard's week chart. Any change reloads it
  - [x] The same states, keyboard, theme and size checks; tests for the API and the period maths
- [x] Weekly review ✅ (2026-12-17, branch `phase-5/weekly-review`)
  - [x] Opens on the week that just ended, with arrows for earlier ones and this week; the week stays in the address
  - [x] The week in numbers, and the focus set in the review before it
  - [x] What slipped: work due that week that is still open, each with Move (today or the next six days) and Mark done, both with Undo
  - [x] Three notes saved per week: what went well, what to change, and a focus for next week. Saving them all empty removes the review
  - [x] Every review listed to read again; in the sidebar, under More on a phone and in Ctrl+K
  - [x] The same states, keyboard, theme and size checks; tests for the API and the week maths

### Phase 6 · Automation
- [x] Redis container and a BullMQ worker, as a separate program next to the API. Hosting it comes with the launch (Phase 8)
- [x] Recurring tasks ✅ (2026-12-20, branch `phase-6/recurring-tasks`)
  - [x] A task can repeat every week on chosen days or every month on a chosen day, with an optional last day
  - [x] Finishing it adds the next one, so one copy is open at a time and missed dates don't pile up. No worker is needed for this
  - [x] Never two next ones, even when it is finished twice at the same moment; Undo takes the next one back
  - [x] Set in the task sheet; lists and the board show Daily, Weekly or Monthly, and the message after finishing says when the next one is due
  - [x] Tests for the dates, the API and the form
- [x] Reminders ✅ (2026-12-21, branch `phase-6/reminders`): before something is due, when it's late, a morning summary, and before planned blocks. A bell counts the new ones and opens the list; Settings has a switch for each, with the times
- [ ] Reminders by email, later

### Phase 7 · AI assistant in the app (added 2026-12-13)
- [x] A chat that answers from the student's own planner: "What is due this week?", "What should I do first?"
- [x] It can add, change and complete tasks and coursework through the same rules as the API. It shows the change and waits for a yes, and it never deletes
- [x] Off until the student turns it on; only the planner data a question needs goes to the AI provider, and the Privacy Policy says so
- [x] Behind one small module so the provider can be swapped, set up for Groq's free plan. The key stays on the server, and each student has a daily limit
- [ ] Put a Groq key in `server/.env`, try the sample questions against the real model, and set the daily limit to fit the plan
- [x] Tests (with a stand-in for the AI): lookups with known answers, no access to another student's data, and text inside tasks is never followed as an instruction

Free providers, Groq checked on 2026-12-25 and Gemini on 2026-12-13:
- Groq's limits page lists 10 requests a minute and 100 a day for `gpt-oss-120b`, shared by everyone using the key. It doesn't say clearly whether that is the free plan, so the account's limits page has the final number. An answer takes one to four requests, so 100 a day is about 30 to 50 questions for all students together.
- Groq does not keep requests by default, but may for up to 30 days to look into errors or misuse; zero data retention can be switched on in its Data Controls. Its terms rule out training on them without permission.
- Gemini's free tier is for testing with made-up data only: Google may use and read what is sent, and its terms rule out personal information.

### Phase 8 · Quality & launch
- [x] Playwright E2E: sign up → add assignment → see it on calendar → complete it ✅ (2026-12-27, branch `phase-8/checks`), plus signing out, signing in and deleting the account
- [x] Accessibility pass: the axe checker runs over every page in light and dark, on a computer and a phone, with every browser test run
- [x] Security review ✅ (2026-12-27): owner checks on every address that names a record (now a test that a new address can't skip), sign-in, tokens, limits, links and dependencies. Fixed: a content security policy for the page, a limit on account downloads, the `mysql2` advisory. The general limit on requests came with `phase-8/launch`
- [x] Load check ✅ (2026-12-27): 10,000 tasks, 3,000 pieces of coursework and two years of habits and tracked time in one account, beside 100,000 other tasks. Pages' requests take about 0.1 s or less; a month of Analytics went from 0.68 s to 0.08 s
- [x] GitHub Actions: formatting, lint, types, build and all tests on every push
- [x] Ready to deploy ✅ (2026-12-27, branch `phase-8/launch`): one image and `deploy/compose.yml` run everything on one server with HTTPS; steps in `docs/launch.md`; GitHub starts the same setup on every push
- [x] The API serves the site: security headers, compression, pages checked for a new version each time, `/assets` cached for a year, and a general limit of 1,000 requests a minute per address
- [x] Backups every day, kept 14 days, with a restore script that has been tried
- [x] README with screenshots
- [x] Choose a server: Oracle Cloud's free ARM server, with its steps in `docs/launch-oracle.md`
- [ ] Make the server, choose an address, and put it online
- [ ] Once online: copy the backups off the server as well
- [x] Delete your account and download your data in Settings ✅ (2026-12-26, branch `phase-8/your-data`): the download is one JSON file with everything except the password; deleting asks for the password and removes everything at once
- [x] A way back in for people who forget their password ✅ (2026-12-27, branch `phase-8/forgot-password`): a link by email, once, for an hour
- [ ] Before launch: an account with an email service, its details in `SMTP_URL` and `EMAIL_FROM`, and a real email tried
- [ ] Fill in `operator.ts` and have the Terms and the Privacy Policy checked by someone who knows the law
- [x] The Privacy Policy says what the assistant, password emails and backups do. Message reminders are added with Phase 9
- [ ] A picture and address for shared links (`og:image`, `og:url`) once there is a domain

### Phase 9 · Reminders by message (last, after launch)

Uses the reminder jobs from Phase 6. Free options first; WhatsApp reminders are paid.

- [ ] One "send a reminder" step that each channel plugs into, so a new channel does not change the reminders themselves
- [ ] "You have 3 tasks left today" at a time the student picks, and a reminder before a deadline; quiet hours, and no message when nothing is left
- [ ] Browser notifications on phones and computers
- [ ] Telegram bot: connect from Settings with a one-time link; stop in Settings or by sending /stop
- [ ] Reply in Telegram to complete a task or ask the assistant about the planner
- [ ] Incoming messages: check that they come from Telegram, ignore repeats, record failed deliveries

Later, once there is a budget:
- [ ] WhatsApp as one more channel, with the same reminders and replies. SMS only if WhatsApp does not work out

What is free, checked on 2026-12-13 (check again before building):
- Telegram bots message people at no cost, up to about 30 messages a second. Each student has to open the bot once first.
- Browser notifications cost nothing. On an iPhone the site must be added to the home screen first.
- Unofficial WhatsApp libraries are free but break WhatsApp's rules and can get the number banned, so they are not an option.

WhatsApp's rules, from Meta's own pages on 2026-12-13:
- It needs a Meta business account and a phone number to send from. Meta gives a test number for development.
- EduTrack may only start a conversation with a message template Meta has approved. Free text is allowed for 24 hours after the student writes.
- Reminder templates are paid per message, at a price that depends on the student's country. Since 1 October 2026, free-text replies are free for the first 1,000 a month per sending number, then paid.
- A general chatbot is not allowed: AI has to support the product, not be the main thing offered. So the assistant on WhatsApp would answer about the planner only, and Meta decides what counts.
- Students must agree to messages first, and automatic replies need a clear way to reach a person, such as a support email.
- WhatsApp messages may not be used to train AI models in general use.

### Later releases (blueprint §4)
Pomodoro mode, notes manager, priority matrix, resource library, calendar sync, study groups, teacher/institution workspaces.
