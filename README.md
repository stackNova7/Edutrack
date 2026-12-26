# EduTrack

A workspace for students to plan their day, manage tasks and coursework, keep track of deadlines, build habits and see how they are progressing.

Status: **the first screens are in place.** People can create an account, set up their planner, see their day on the dashboard, manage their tasks as a list or a board, have tasks come back every week or month, keep track of their coursework, plan their day in time blocks, build habits and follow their streaks, set goals for a month or a semester and watch them fill in, time their study with a focus timer, look back on a week or a month in Analytics, review each week and set a focus for the next, see what is due and planned on a calendar, jump to anything with Ctrl+K, ask an assistant about their planner, and change their settings, on a phone or a computer, in a light or dark theme. Visitors get a landing page where they can try an example day. The Terms of Service and the Privacy Policy are drafts: fill in [operator.ts](client/src/features/site/operator.ts) before going public (see [PLAN.md](PLAN.md)).

| Dashboard                                                                                               | Calendar                                                                                    |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| ![The dashboard: today's tasks, the next deadlines and the week so far](docs/screenshots/dashboard.png) | ![The calendar for a week, with coursework and planned time](docs/screenshots/calendar.png) |
| ![Analytics for a week: tracked time by day and by category](docs/screenshots/analytics.png)            | ![My Tasks as a board in the dark theme](docs/screenshots/board.png)                        |

To put it online, follow [docs/launch.md](docs/launch.md).

## Stack

| Part      | Tools                                                                                |
| --------- | ------------------------------------------------------------------------------------ |
| Client    | React 19, TypeScript, Vite, Tailwind CSS 4, Radix UI, React Router 8, TanStack Query |
| API       | Node.js, Express 5, TypeScript, Zod, Pino                                            |
| Database  | PostgreSQL 17 (Docker for local development), Prisma 7                               |
| Worker    | BullMQ on Redis 7 (Docker for local development), for reminders                      |
| Assistant | Any AI service with an OpenAI-style chat API; set up for Groq                        |
| Quality   | ESLint (type-aware), Prettier, Vitest + Supertest, Playwright + axe, GitHub Actions  |

## Requirements

- Node.js 22.12 or newer (24 LTS recommended, see `.nvmrc`)
- Docker Desktop, running

## Getting started

```powershell
npm install
Copy-Item server/.env.example server/.env
npm run db:up
npm run db:migrate
npm run dev
```

- Web client: http://localhost:5173
- API: http://localhost:4000, health check at http://localhost:4000/api/health

In development the client calls `/api/...` and Vite forwards those requests to the API.

Reminders come from a separate program, the worker. The API runs without it and without Redis; reminders then wait until it's back. To run it alone, use `npm run dev:worker -w server`, or `npm run start:worker -w server` after a build.

The assistant needs a key for an AI service. Create a free one at https://console.groq.com and put it in `server/.env` as `AI_API_KEY`; without a key, EduTrack hides the assistant. `AI_BASE_URL` and `AI_MODEL` choose another service, and `ASSISTANT_DAILY_QUESTIONS` sets how many questions each person gets a day. If you change the service, change `AI_COMPANY` in [what-is-sent.tsx](client/src/features/assistant/what-is-sent.tsx) and check what the Privacy Policy says about it.

To send "forgot password" emails, put your email provider's SMTP address in `server/.env` as `SMTP_URL` and the sender as `EMAIL_FROM`; `.env.example` shows the form. Some have a free plan, which is enough to start with. Name the company in [operator.ts](client/src/features/site/operator.ts) as well, because the Privacy Policy mentions it.

The `JWT_SECRET` in `.env.example` is fine on your own computer. The server refuses to start with it in production; `.env.example` shows how to generate a real one.

## Scripts

Run from the repository root.

| Command              | What it does                                                                       |
| -------------------- | ---------------------------------------------------------------------------------- |
| `npm run dev`        | Starts the API, the reminder worker and the client, reloading on changes           |
| `npm run db:up`      | Starts Postgres and Redis in Docker and waits until they are ready                 |
| `npm run db:down`    | Stops both (data is kept in the `db-data` volume)                                  |
| `npm run db:migrate` | Applies new migrations to the local database                                       |
| `npm test`           | Runs the API tests (on the separate `edutrack_test` database) and the client tests |
| `npm run test:e2e`   | Builds the app and drives it in Chrome (on the separate `edutrack_e2e` database)   |
| `npm run lint`       | Lints the client and the API                                                       |
| `npm run typecheck`  | Type-checks the client and the API                                                 |
| `npm run build`      | Builds both for production                                                         |
| `npm run format`     | Formats the code with Prettier                                                     |

Database commands (run with `-w server`): `db:generate` rebuilds the Prisma client, `db:migrate` creates a migration after a schema change and applies it, `db:studio` opens Prisma Studio. The tests apply migrations to the test database themselves.

The browser tests need Google Chrome and Postgres running. One signs up, adds an assignment, finds it on the calendar and completes it; the others run the axe accessibility checker over every page, light and dark, on a computer and a phone. After a failure, `e2e/results` has a screenshot and a trace.

GitHub runs all of these checks on every push ([checks.yml](.github/workflows/checks.yml)).

## Layout

```
client/
  src/
    app/             the frame around every page: navigation, session check, command palette, shortcuts;
                     lazy-pages.ts lists the pages, each fetched when it's opened
    components/      shared parts, such as the list page and the side sheet with a form;
                     ui/ holds the buttons, fields, dialogs and menus
    features/        one folder per area: auth, setup, dashboard, tasks,
                     academics, calendar, planner, habits, goals, reminders,
                     assistant, settings, site
                     (landing page, Terms and Privacy)
    lib/             API client, queries, dates, forms
    index.css        colours, type and shape for both themes
  tests/             client tests
server/
  prisma/            schema.prisma and migrations
  src/
    server.ts        starts the API
    worker.ts        starts the reminder worker and its schedule
    config/          environment variables, validated at startup
    lib/             logger and database client
    middleware/      error handling, cross-site request check
    modules/         one folder per feature: health, auth, users, categories, tasks,
                     academics (subjects and coursework), calendar, schedule
                     (time blocks), habits, goals (with semesters), time (tracked
                     time and the focus timer), analytics, reviews
                     (weekly reviews), notifications (reminders), assistant,
                     dashboard
    utils/
  tests/             API tests
e2e/                 browser tests: the main journey and an accessibility scan
.github/workflows/   the checks GitHub runs on every push
docker/              Postgres init scripts (creates the test database)
docker-compose.yml   local Postgres and Redis
Dockerfile           the image that runs live
deploy/              the live setup for one server, with HTTPS and backups
docs/                how to put it online, and screenshots
```

## API

All routes are under `/api` and take and return JSON.

| Route                                   | Signed in | What it does                                                                                     |
| --------------------------------------- | --------- | ------------------------------------------------------------------------------------------------ |
| `GET /health`                           | no        | API and database status                                                                          |
| `POST /auth/signup`                     | no        | `{ name, email, password, timeZone? }` → 201 `{ user }`, signed in                               |
| `POST /auth/signin`                     | no        | `{ email, password }` → `{ user }`                                                               |
| `POST /auth/refresh`                    | no        | Renews the cookies → `{ user }`; a 401 means sign in again                                       |
| `POST /auth/signout`                    | no        | Ends this device's session → 204                                                                 |
| `GET /auth/password-reset`              | no        | `{ available }`: whether a forgotten password can be replaced by email                           |
| `POST /auth/forgot-password`            | no        | `{ email }` → 204 whether or not it has an account; emails a link if it does                     |
| `POST /auth/reset-password`             | no        | `{ token, password }` → 204, signed out everywhere; 410 when the link has ended                  |
| `GET /me`                               | yes       | `{ user }`                                                                                       |
| `PATCH /me`                             | yes       | Any of `name`, `timeZone`, `preferences`, or `email` with `currentPassword`                      |
| `POST /me/password`                     | yes       | `{ currentPassword, newPassword }`; signs out every other device                                 |
| `POST /me/onboarding`                   | yes       | `{ timeZone, preferences?, categories?, subjects? }`, once                                       |
| `GET /me/export`                        | yes       | Everything kept about the person, as one JSON document                                           |
| `POST /me/delete`                       | yes       | `{ currentPassword }` → 204; deletes the account and everything in it                            |
| `GET /categories`                       | yes       | Categories in order, each with its `openTaskCount`                                               |
| `POST /categories`                      | yes       | `{ name, color }` → 201                                                                          |
| `PATCH /categories/:id`                 | yes       | `name` and/or `color`                                                                            |
| `PUT /categories/order`                 | yes       | `{ ids }`: every category id in its new order                                                    |
| `DELETE /categories/:id`                | yes       | Its tasks stay, without a category → 204                                                         |
| `GET /tasks`                            | yes       | `{ tasks, total, limit, offset }`; filters below                                                 |
| `POST /tasks`                           | yes       | `title`, and optionally `description, status, priority, categoryId, due, repeat, subtasks` → 201 |
| `GET /tasks/:id`                        | yes       | `{ task }`                                                                                       |
| `PATCH /tasks/:id`                      | yes       | Any task field, or `archived: true/false`; `null` clears a field. → `{ task, next }`             |
| `DELETE /tasks/:id`                     | yes       | Deletes the task and its subtasks for good → 204                                                 |
| `POST /tasks/:id/subtasks`              | yes       | `{ title }` → 201                                                                                |
| `PATCH /tasks/:id/subtasks/:subtaskId`  | yes       | `title` and/or `isCompleted`                                                                     |
| `PUT /tasks/:id/subtasks/order`         | yes       | `{ ids }`: every subtask id in its new order                                                     |
| `DELETE /tasks/:id/subtasks/:subtaskId` | yes       | → 204                                                                                            |
| `GET /subjects`                         | yes       | Subjects from A to Z, each with its `openItemCount`                                              |
| `POST /subjects`                        | yes       | `{ name, semester?, courseLabel? }` → 201                                                        |
| `PATCH /subjects/:id`                   | yes       | Any subject field; `null` clears `semester` or `courseLabel`                                     |
| `DELETE /subjects/:id`                  | yes       | Its coursework stays, without a subject → 204                                                    |
| `GET /academic-items`                   | yes       | `{ items, total, limit, offset }`; filters below                                                 |
| `POST /academic-items`                  | yes       | `type`, `title`, and optionally `subjectId, instructions, notes, status, due, links` → 201       |
| `GET /academic-items/:id`               | yes       | `{ item }`                                                                                       |
| `PATCH /academic-items/:id`             | yes       | Any item field; `links` replaces the whole list; `null` clears a field                           |
| `DELETE /academic-items/:id`            | yes       | Deletes the item and its links for good → 204                                                    |
| `GET /calendar?from=&to=`               | yes       | `{ from, to, timeZone, entries }`: tasks and coursework due in that range                        |
| `GET /schedule?from=&to=`               | yes       | `{ from, to, timeZone, blocks }`: the time blocks planned in that range                          |
| `POST /schedule`                        | yes       | `title, date, start, end`, and optionally `categoryId, taskId, repeat` → 201 `{ block }`         |
| `PATCH /schedule/:id`                   | yes       | `on`, `scope?` and any block field → `{ block }`                                                 |
| `PUT /schedule/:id/days/:date`          | yes       | `{ completed }`: ticks one day's block off, or back → 204                                        |
| `DELETE /schedule/:id?on=&scope=`       | yes       | Removes one day's block, or that day's and every later one → 204                                 |
| `GET /habits?from=&to=`                 | yes       | `{ from, to, today, timeZone, habits }`: every habit, with its check-ins in that range           |
| `POST /habits`                          | yes       | `name`, optionally `target`, and either `days` or `timesPerWeek` → 201 `{ habit }`               |
| `PATCH /habits/:id`                     | yes       | Any habit field → `{ habit }`                                                                    |
| `PUT /habits/:id/days/:date`            | yes       | `{ completed }`: checks one day in, or takes it back → 204                                       |
| `DELETE /habits/:id`                    | yes       | Deletes the habit and its check-ins for good → 204                                               |
| `GET /semesters`                        | yes       | `{ semesters }`: each with `name, startsOn, endsOn` and how many goals use it                    |
| `POST /semesters`                       | yes       | `name, startsOn, endsOn` → 201 `{ semester }`                                                    |
| `PATCH /semesters/:id`                  | yes       | Any semester field → `{ semester }`                                                              |
| `DELETE /semesters/:id`                 | yes       | → 204, or 409 `IN_USE` while goals use it                                                        |
| `GET /goals`                            | yes       | `{ today, goals }`: every goal with its milestones and progress, by when its period starts       |
| `POST /goals`                           | yes       | `title`, `month` or `semesterId`, and `milestones` or `target, current, unit` → 201              |
| `PATCH /goals/:id`                      | yes       | Any goal field but how it's measured → `{ goal }`                                                |
| `DELETE /goals/:id`                     | yes       | Deletes the goal and its milestones for good → 204                                               |
| `POST /goals/:id/milestones`            | yes       | `title` → 201 `{ milestone }`; `PATCH` and `DELETE` on `/:milestoneId`, `PUT /order`             |
| `GET /time-entries`                     | yes       | `from` and `to`, or `taskId` → `{ entries, totalSeconds, running }`                              |
| `GET /time-entries/running`             | yes       | `{ entry }`: the running timer, or `null`                                                        |
| `POST /time-entries/timer/start`        | yes       | Optional `taskId`, `label` → 201 `{ entry, stopped }`; stops a running one                       |
| `POST /time-entries/timer/stop`         | yes       | `{ entry }`, or 409 `NOT_RUNNING`                                                                |
| `POST /time-entries`                    | yes       | Time added by hand: `date`, `start`, `end`, optional `taskId`, `label` → 201                     |
| `PATCH /time-entries/:id`               | yes       | Any of those fields → `{ entry }`; `DELETE` → 204                                                |
| `GET /analytics`                        | yes       | `from` and `to`, up to 92 days → totals, per-day rows, categories, habits, goals                 |
| `GET /reviews`                          | yes       | `{ reviews }`: every week with notes, newest first                                               |
| `GET /reviews/:weekOf`                  | yes       | `{ weekOf, review, slipped: { tasks, academicItems } }` for a week that has started              |
| `PUT /reviews/:weekOf`                  | yes       | `wentWell`, `toChange`, `nextFocus` → `{ review }`; all empty removes it                         |
| `GET /notifications`                    | yes       | `{ notifications }`: the reminders that still hold, newest first, up to 50                       |
| `POST /notifications/read`              | yes       | `{ ids }`: marks up to 200 of the person's own as read → 204                                     |
| `GET /assistant`                        | yes       | `{ isAvailable, dailyQuestions, questionsLeft }`                                                 |
| `POST /assistant/messages`              | yes       | `{ messages: [{ from, text }] }` → `{ text, suggestions, questionsLeft }`                        |
| `GET /dashboard`                        | yes       | Today's tasks, next deadlines, overdue counts and the week's progress                            |

How sign-in works, for the client:

- The API sets two HTTP-only cookies, so the client never sees or stores a token. Send requests with `credentials: 'include'`.
- The access cookie lasts 15 minutes. On a 401 `UNAUTHENTICATED`, call `POST /auth/refresh` once and retry. If that fails too, show the sign-in page.
- A session ends after 30 days without use, or 90 days in total.
- `user.onboarded` stays false until `POST /me/onboarding` runs, so send new accounts there first.
- Onboarding without `categories` creates the defaults: College, Personal, Coding, Exams, Health/Routine.

How a forgotten password works:

- The API emails a link through the mail server in `SMTP_URL`. Without one, the sign-in page leaves out "Forgot your password?" and the two routes don't exist. In development, the email is written to the API's log instead, so the link can be tried.
- A link works once, for an hour. Using it ends every other link and every session. Changing the password or email in Settings ends open links too.
- The answer is the same for addresses with and without an account, and it's sent before the API looks. One address gets three links an hour.
- The secret is after the `#` in the link, so browsers don't send it to any server until the new password is saved. The database has only its hash.

How downloading and deleting an account work:

- **The download** uses names instead of ids and leaves out the password's hash and the sign-in tokens. When you add a table, add it to `modules/users/export.ts`; `tests/your-data.test.ts` fails until every table is covered.
- **Deleting** needs the current password. The database removes the rest with the account, so every table with personal data must lead back to `User` with `onDelete: Cascade`.

How tasks work, for the client:

- **Values:** `status` is `todo`, `in_progress` or `completed`; `priority` is `low`, `medium`, `high` or `urgent`.
- **Due dates** are sent as `{ "date": "2026-12-31", "time": "18:30" }` in the person's own time zone. Leave out `time` for "any time that day"; the task turns overdue at midnight. Answers add `at`, the exact moment, so the client never does time zone maths.
- **Repeats** are sent as `{ "every": "week", "days": ["mon", "thu"] }` or `{ "every": "month", "day": 31 }`, with an optional last day, `until`. Shorter months use their last day. A repeat needs a due date, and clearing the date stops it.
- **The next task** is added when a repeating one becomes `completed`, and comes back as `next` (otherwise null). It has the same details and unticked subtasks, and is due on the first date of the repeat that isn't over yet, so missed dates don't pile up. Reopening the finished task takes the next one back, unless someone has worked on it already; then the reopened one stops repeating.
- **`GET /tasks` filters:** `view` (`today`, `upcoming` with `days`, `overdue`), `status`, `priority`, `categoryId` (or `none`), `dueFrom`, `dueTo`, `q`, `archived`. Separate several values with commas: `?status=todo,in_progress`.
- **Sorting and paging:** `sort` (`due`, `priority`, `created`, `updated`), `order`, `limit` (up to 100) and `offset`.
- **Limits:** 50 categories per person and 50 subtasks per task.

How reminders work:

- **The worker** checks every minute what each signed-in person should have been reminded of by now, and adds what is missing. Nothing is planned ahead, so a changed due date needs no upkeep, and a worker that was down catches up on what still matters.
- **No reminder comes twice.** Each has a `key` that says what it is about, down to the due moment, and the database allows one per person and key. That also holds with several workers.
- **Kinds:** `due` (before tasks, coursework and exams), `late` (once, when the due time passes; not for exams), `summary` (each morning, unless nothing is due or late) and `block` (before a planned time block).
- **Settings** are in `preferences.notifications`: `taskReminders` with `reminderMinutesBefore` (up to 7 days), `lateReminders`, `dailySummary`, `summaryTime`, and `blockReminders` with `blockMinutesBefore` (up to 60). Work due on a day without a time is announced at `summaryTime` that day, or that many whole days before.
- **`GET /notifications`** leaves out a reminder once its work is finished or moved, or its block is over. They are deleted after 30 days.

How the assistant works:

- **Off by default.** `POST /assistant/messages` answers 403 `ASSISTANT_OFF` until `preferences.assistant` is true, and 503 `ASSISTANT_UNAVAILABLE` when the server has no key.
- **It can't save anything.** The model gets two lookups and `suggest_changes`. The server checks each suggestion and returns it with `fields` (what changes, `from` and `to`) and `input`. When the person accepts, the client sends `input` to the usual task or coursework route, so the usual rules apply.
- **What the model sees:** titles, dates, status, priority, category, subject and type of the person's own work, and their planned blocks, under short refs instead of ids. Never descriptions, notes, links, names or email addresses. `answer.ts` and `planner-tools.ts` decide this; the Privacy Policy lists it, so change both together.
- **Nothing is stored** but how many questions were asked that day. The client keeps the conversation and sends up to 13 messages, ending with the question (up to 1,000 characters).
- **Limits:** 429 `NO_QUESTIONS_LEFT` when the day's questions are used up. 503 `ASSISTANT_BUSY` and 502 `ASSISTANT_FAILED` give the question back.
- **Answers are plain text.** Don't render them as Markdown or HTML: a link or picture in one could carry planner data to another site.
- **Another service** needs changes only in `ai-service.ts`.

How coursework, the calendar and the dashboard work, for the client:

- **Academic items** have a `type` (`assignment`, `exam`, `project`, `lab_record`, `practical`) and the task statuses plus `submitted`: handed in, waiting for a result. `submittedAt` and `completedAt` are set as the status changes and cleared if the item is reopened.
- **Exams** can't be `submitted`, and one that has passed is never overdue. Submitted work isn't overdue either.
- **`GET /academic-items` filters:** the same `view`, `days`, `dueFrom`, `dueTo`, `q`, `order`, `limit` and `offset` as tasks, plus `type`, `status` and `subjectId` (or `none`). `sort` is `due`, `completed` (the completion history), `created` or `updated`.
- **Links** are `{ title?, url }` with a full `https://` or `http://` address. File uploads come later.
- **Calendar entries** have a `kind`: `task` (with `priority` and `category`) or `academic` (with `type` and `subject`). All have `title`, `due`, `status`, `isDone` and `isOverdue`. Both end dates are included, for up to 92 days, and each day lists entries without a time first.
- **Dashboard:** `today` (up to 50 tasks, open ones first, with totals), `deadlines` (the next 5 open academic items), `overdue` counts, and `week`: `days` with how much was finished on each, and `due` with how much of this week's work is done. The week starts on the person's `weekStartsOn` day.
- **Limits:** 100 subjects per person and 20 links per item.

How the planner works, for the client:

- **Time blocks** are planned by the clock: `date`, `start` and `end` (`"00:00"` as an end means midnight) stay the same if the person moves to another time zone. A block ends the day it starts, and blocks may overlap.
- **Repeating blocks** have `repeat: { days: ["mon", "wed"], until }`, with `until: null` for no end. They are stored once; `GET /schedule` lists one entry per day, so the same `id` comes back with different dates.
- **Changing one:** `on` is the day being changed. With `scope: "day"` (the default) that day becomes a block of its own, with its own `id`. With `"following"`, that day and every later one change. Earlier days never do, so what was done stays on record.
- **Limits:** up to 92 days per request.

How habits work, for the client:

- **How often** is either `days` (`["mon", "wed"]`) or `timesPerWeek` (1 to 7, on any days). Send one of the two; in a `PATCH`, the one sent replaces the other. The unused one comes back as `[]` or `null`.
- **Check-ins** are whole days in the person's time zone, at most one a day. Any day up to `today` can be checked in, also one from before the habit was added, and `startsOn` then moves back to it.
- **`streak`** is `{ unit, current, best }` over the whole history, not only the range asked for. With `days` it counts chosen days in a row and skips the others. With `timesPerWeek` it counts weeks that reached the number, from the person's `weekStartsOn` day. Today and this week can add to a streak but don't end one.
- **Changing how often** counts every streak again by the new rule. Nothing about the old one is kept.
- **Limits:** 50 habits per person and up to 92 days per request.

How goals work, for the client:

- **The period** is either `month` (`"2026-12"`) or `semesterId`, one of the person's semesters. Send one; in a `PATCH`, the one sent replaces the other. Every goal comes back with `period.startsOn` and `period.endsOn`, both days included.
- **The measure** is milestones (send `milestones`, a list of titles, or none) or a number (send `target`, and optionally `current` and `unit`). It can't change once the goal exists, so milestone routes answer 409 `MEASURED_BY_NUMBER` on a number goal, and number fields are refused on a milestone goal.
- **`progress`** is `{ done, total, percent }`: milestones ticked of all of them, or `current` of `target`. `percent` stops at 100, and numbers keep two decimals.
- **`status`** is worked out, never stored: `reached` once done meets total, else `upcoming` before the period, `ended` after it, and `active` during it. An ended goal keeps what it reached.
- **Limits:** 100 goals, 30 milestones per goal and 20 semesters per person; a semester is at most 366 days.

How tracked time works, for the client:

- **One timer runs at a time.** A record with `end: null` is the running timer; starting another stops it, and the answer says which one in `stopped`. Lists only hold ended records, and `running` comes beside them.
- **Times** are sent as `date`, `start` and `end` in the person's time zone, and come back the same way, with `startedAt`, `endedAt` and `seconds` too. A record that ran past midnight keeps its `date` and has an `end` before its `start`.
- **A record** can't start or end in the future, last more than a day, or overlap another one, the running timer included (the error names the time it overlaps). Touching ends are fine. A running timer's `end` can't be set: stop it instead.
- **Tasks:** a record may belong to one of the person's tasks. Deleting the task keeps the time, with `task: null`.

How analytics are counted, for the client:

- **Finished** work counts on the day it was marked done, or handed in for coursework, whenever it was due. **Due** counts what falls due in the period and how much of it is done; `percent` is null when nothing was due.
- **`now`** is what is open and overdue at the moment of asking, whatever the period.
- **Time:** planned minutes come from the time blocks on those days; tracked minutes from the time records, split at midnight, with the running timer counted up to now. Categories come from the task a record or block belongs to.
- **Habits** count against what they ask for in the period, from the day they started: their chosen days, or their times a week as a share of the days. **Goals** are the ones whose month or semester overlaps the period.
- Nothing is estimated or made up: an empty period comes back as zeros.

How weekly reviews work, for the client:

- **`weekOf`** is the first day of a week, the way the person's weeks run (Monday or Sunday), and that week must have started. Any other date is a 400.
- **Slipped** work is what was due that week, is past its due moment and is still open: tasks that aren't done or archived, and coursework not handed in or completed. Exams never slip. Move or finish them with the usual task and coursework routes.
- **Notes** are up to 2,000 characters each. Saving all three empty deletes the review. The numbers beside a review come from `GET /analytics` for its seven days; nothing about them is stored.

## Conventions

- In the client, orange (`primary`) marks the one main action on a screen, today, and finished work. Use the colour names from `index.css`, never a hex value, so both themes keep working.
- Lists keep their view, search, filters and page in the address (`lib/list-filters.ts`), so links, reloads and the back button work.
- Every API error has the same shape: `{ "error": { "code", "message", "details?" } }`. For form errors, `details` lists the messages for each field.
- Secrets live in `server/.env`, which Git ignores. Only `.env.example` is committed.
- The local database listens on `127.0.0.1:5432` only, with development-only credentials.
- Every query for someone's data filters by the user id from their session, never one sent in the request.
- Passwords are hashed with Argon2id. Refresh tokens are stored only as SHA-256 hashes and replaced each time they are used.
- Pages may only load from the site itself: [security-headers.ts](server/src/middleware/security-headers.ts) has the policy, and the browser tests fail when something breaks it.
- With `CLIENT_DIST` set, the API serves the built site as well. That's how it runs live and in the browser tests; in development Vite does it.
- Each address can send 1,000 requests a minute. Sign-up, sign-in, current-password checks, password emails and account downloads have lower limits of their own. Requests that change data must come from `CLIENT_ORIGIN`.
