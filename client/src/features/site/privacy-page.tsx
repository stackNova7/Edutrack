import { AI_COMPANY } from '@/features/assistant/what-is-sent'
import { ContactEmail, LegalPage } from './legal-page'
import { OPERATOR } from './operator'

// Everything here describes what the code does today. When EduTrack starts to keep, send or
// share anything else, this page changes in the same pull request.

const SECTIONS = [
  {
    id: 'what-we-keep',
    title: 'What we keep',
    body: (
      <ul>
        <li>
          <strong>Your account:</strong> your name, your email address and your password. The
          password is stored as a hash, a one-way code, so nobody can read it back, including us.
        </li>
        <li>
          <strong>Your planner:</strong> what you type into it, such as tasks, time blocks, habits,
          weekly review notes, goals and their milestones, semesters, categories, subjects,
          coursework, notes and links, with the dates, the times, when you finished things, the days
          you checked a habit in and the time you track, with when it started and ended and what it
          was for.
        </li>
        <li>
          <strong>Your settings:</strong> your time zone, study days, the first day of your week,
          which reminders you want and when, and whether the assistant is on.
        </li>
        <li>
          <strong>The assistant:</strong> how many questions you asked it on the last day you used
          it. The questions and answers are not stored.
        </li>
        <li>
          <strong>Your reminders:</strong> what each one was about, when it came and when you read
          it.
        </li>
        <li>
          <strong>Where you’re signed in:</strong> for each device, the browser and system it names
          itself as, when you signed in and when you last used EduTrack there.
        </li>
        <li>
          <strong>A forgotten password:</strong> when you ask for a new one, a hash of the link we
          email you and the time it runs out.
        </li>
        <li>
          <strong>Server logs:</strong> for each request to our server, the time, your IP address,
          your browser and the address that was asked for. When you search your planner, that
          address contains the words you searched for.
        </li>
      </ul>
    ),
  },
  {
    id: 'what-we-use-it-for',
    title: 'What we use it for',
    body: (
      <>
        <p>
          We use it to show you your planner and its totals on the Analytics page, to remind you of
          what is due, late or about to start, to keep you signed in and to keep accounts safe. The
          logs help us find faults. To stop people from guessing passwords, the server also counts
          sign-ups, failed sign-ins and requests for a new password by IP address and email address,
          for an hour at most.
        </p>
        <p>We only email you when someone asks for a new password for your account.</p>
        <p>We don’t sell your data, show ads or build a profile of you.</p>
      </>
    ),
  },
  {
    id: 'assistant',
    title: 'The assistant',
    body: (
      <>
        <p>
          The assistant is off until you turn it on, and you can turn it off again in Settings.
          While it’s off, nothing goes to the company that runs the AI.
        </p>
        <p>
          When you ask something, our server sends these to {AI_COMPANY}, a company in the United
          States:
        </p>
        <ul>
          <li>your question and the last few messages of the conversation,</li>
          <li>the date and time where you are, and the names of your categories and subjects,</li>
          <li>
            for the tasks, coursework and time blocks it looks up to answer you: the title, date and
            time, status, priority, category, subject and type.
          </li>
        </ul>
        <p>
          We don’t send your name, your email address, or the descriptions, notes and links in your
          planner. Anything you type into a question is sent, so leave out what you want to keep
          private.
        </p>
        <p>
          {AI_COMPANY}’s terms don’t allow it to train AI on this without our permission, and we
          don’t give it. It normally doesn’t keep requests, but it can keep some for up to 30 days
          to look into faults or misuse.
        </p>
        <p>
          The conversation stays in your browser until you clear it, or close or reload the page.
          The assistant only suggests changes, and nothing in your planner changes until you accept
          one.
        </p>
      </>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies and browser storage',
    body: (
      <>
        <p>
          EduTrack uses two cookies, and both are there to keep you signed in. One lasts 15 minutes
          and is renewed while you use EduTrack. The other ends when you sign out, when you haven’t
          visited for 30 days, or after 90 days at the latest. There are no advertising or
          statistics cookies.
        </p>
        <p>
          Your browser also remembers a few things for that device only: the colours you chose,
          whether keyboard shortcuts are on, whether My Tasks opens as a list or a board, and
          whether someone is signed in. Until you close the tab, it also remembers how far down a
          page you were. None of this is sent to us.
        </p>
      </>
    ),
  },
  {
    id: 'who-can-see-it',
    title: 'Who can see it',
    body: (
      <>
        <p>
          Other people using EduTrack can’t see your planner. {OPERATOR.name} can reach the database
          to run and repair EduTrack, and looks at what is in it only when that is needed.
        </p>
        <p>
          EduTrack runs on servers from {OPERATOR.hostingCompany}, which stores the data for us.
          {OPERATOR.emailCompany} delivers the email when you ask for a new password, and sees your
          email address, your name and the link in it. If you turn on the assistant, {AI_COMPANY}{' '}
          gets what is listed under “The assistant”. We pass data on to nobody else, unless the law
          makes us.
        </p>
      </>
    ),
  },
  {
    id: 'how-long',
    title: 'How long we keep it',
    body: (
      <ul>
        <li>
          What you delete in EduTrack leaves the database straight away. Archived tasks stay until
          you delete them.
        </li>
        <li>
          Your account and the rest of your planner stay until you delete your account. Then all of
          it leaves the database straight away, reminders and signed-in devices included.
        </li>
        <li>
          We copy the database every day, in case something goes wrong. What you delete is still in
          the older copies until they are deleted too, 15 days later at most.
        </li>
        <li>
          The record of a signed-in device is deleted once it has run out and you sign in again.
        </li>
        <li>
          The hash of a password link is deleted when the link is used, or once it has run out and
          anyone asks for a new one.
        </li>
        <li>Reminders are deleted after 30 days, or with the work they are about.</li>
        <li>Server logs are deleted after {OPERATOR.logDays} days.</li>
      </ul>
    ),
  },
  {
    id: 'your-choices',
    title: 'Your choices',
    body: (
      <>
        <p>
          You can see and change everything in your planner yourself, and your name, email address
          and password in Settings.
        </p>
        <p>
          Under Your data in Settings you can also download a copy of everything we keep about you,
          and delete your account with everything in it. If you can’t sign in, write to{' '}
          <ContactEmail /> from the email address you signed up with.
        </p>
        <p>
          If you think we handle your data wrongly, please tell us. Depending on where you live, you
          can also complain to your data protection authority.
        </p>
      </>
    ),
  },
  {
    id: 'age',
    title: 'Age',
    body: <p>EduTrack is for people aged {OPERATOR.minimumAge} and over.</p>,
  },
  {
    id: 'changes',
    title: 'Changes to this page',
    body: (
      <p>
        If we start to keep something else, or use it in another way, we change this page and the
        date at the top first.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <p>
        Questions about your data go to {OPERATOR.name} at <ContactEmail />.
      </p>
    ),
  },
]

export const PrivacyPage = () => (
  <LegalPage
    title="Privacy Policy"
    updated="2026-12-27"
    intro={
      <p>
        This page says what EduTrack keeps about you, why, and how to have it deleted. EduTrack is
        run by {OPERATOR.name}, and “we” on this page means {OPERATOR.name}.
      </p>
    }
    sections={SECTIONS}
  />
)
