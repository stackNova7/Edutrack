import { Link } from 'react-router'
import { ContactEmail, LegalPage } from './legal-page'
import { OPERATOR } from './operator'

const SECTIONS = [
  {
    id: 'your-account',
    title: 'Your account',
    body: (
      <ul>
        <li>You need to be at least {OPERATOR.minimumAge} years old.</li>
        <li>
          Sign up with an email address that is yours, so that we can tell it’s you when you write
          to us.
        </li>
        <li>
          An account is for one person. Keep your password to yourself, and change it in Settings if
          you think someone else knows it. That signs out every other device.
        </li>
      </ul>
    ),
  },
  {
    id: 'your-planner',
    title: 'What you write stays yours',
    body: (
      <p>
        You keep all rights to what you put into EduTrack. You allow us to store it and show it to
        you, because the planner can’t work without that. The{' '}
        <Link to="/privacy" className="text-link">
          Privacy Policy
        </Link>{' '}
        says what we keep and who can see it.
      </p>
    ),
  },
  {
    id: 'check-your-dates',
    title: 'Check your dates',
    body: (
      <p>
        EduTrack shows the dates you typed in, and it isn’t connected to your college. Its reminders
        use those dates too. They show only inside EduTrack, and one can come late or not at all.
        Your college has the last word on deadlines and exam times, so check them there.
      </p>
    ),
  },
  {
    id: 'assistant',
    title: 'Check the assistant’s answers',
    body: (
      <p>
        If you turn on the assistant, an AI writes its answers, and they can be wrong or leave
        something out. Look at a change before you accept it, and don’t rely on an answer alone for
        a deadline or an exam. It can be out of reach, and each account can ask only a limited
        number of questions a day.
      </p>
    ),
  },
  {
    id: 'fair-use',
    title: 'What isn’t allowed',
    body: (
      <ul>
        <li>Trying to get into someone else’s account or planner.</li>
        <li>Overloading EduTrack, getting around its limits, or creating accounts by program.</li>
        <li>Storing anything illegal, or anything you have no right to keep.</li>
      </ul>
    ),
  },
  {
    id: 'changes-and-breaks',
    title: 'Changes and breaks',
    body: (
      <p>
        EduTrack is still being built. Parts of it can change or go away, and it can be out of reach
        for a while. Keep your own copy of anything you can’t afford to lose.
      </p>
    ),
  },
  {
    id: 'leaving',
    title: 'Leaving EduTrack',
    body: (
      <>
        <p>
          You can stop at any time and delete your account under Your data in Settings. That can’t
          be undone, so download a copy of your data there first if you want to keep it.
        </p>
        <p>
          We can close an account that breaks these terms. Unless it’s urgent, we write to you
          first.
        </p>
      </>
    ),
  },
  {
    id: 'responsibility',
    title: 'What we’re responsible for',
    body: (
      <p>
        You use EduTrack as it is. We can’t promise that it always works or has no mistakes. As far
        as the law allows, we aren’t responsible for what you lose by using it, such as a missed
        deadline or lost notes. These terms don’t take away any rights the law gives you.
      </p>
    ),
  },
  {
    id: 'changes-to-terms',
    title: 'Changes to these terms',
    body: (
      <p>
        When these terms change, we change this page and the date at the top first. If you don’t
        agree with the new terms, stop using EduTrack and delete your account.
      </p>
    ),
  },
  {
    id: 'law',
    title: 'Law',
    body: <p>These terms follow the law of {OPERATOR.country}.</p>,
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <p>
        You can reach {OPERATOR.name} at <ContactEmail />.
      </p>
    ),
  },
]

export const TermsPage = () => (
  <LegalPage
    title="Terms of Service"
    updated="2026-12-26"
    intro={
      <p>
        These are the rules for using EduTrack, and you agree to them when you create an account.
        EduTrack is run by {OPERATOR.name}, and “we” on this page means {OPERATOR.name}.
      </p>
    }
    sections={SECTIONS}
  />
)
