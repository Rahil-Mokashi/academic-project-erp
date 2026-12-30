import DashboardLayout from '../../components/layout/DashboardLayout'
import './SupportPages.css'

const helpArticles = [
  {
    title: 'How do I add a project or a file?',
    content: 'Open Projects and choose New Project. To add a file to a phase later, open the project and use the upload field under that phase. An upload can hold 10 files of up to 50 MB each, and 100 MB in total.'
  },
  {
    title: 'How do I update progress?',
    content: 'On the Task Board, drag a phase to another column or press Mark Done. With the keyboard, focus the phase name, press Space, use the arrow keys, and press Space again.'
  },
  {
    title: 'Who can see my project?',
    content: 'Private: your team, teachers and admins. Department: also students of your branch. Public: everyone who is signed in, including industry experts. Approval by a teacher does not make a private project public.'
  },
  {
    title: 'What is the Skill Passport?',
    content: 'It lists each skill with the work behind it. Claimed means you listed it, Built means a project with a finished phase uses it, and Reviewed means that project was also scored. You can share it with a link and switch the link off at any time.'
  },
  {
    title: 'Why does it say that similar work exists?',
    content: 'APRS compares your title and description with earlier projects. It is only a hint: you can still submit, or continue the earlier project with Browse & Fork.'
  },
  {
    title: 'Why can I not sign in with a new teacher or expert account?',
    content: 'An admin approves these accounts first. Ask your college admin if it takes long.'
  }
]

const HelpPage = () => (
  <DashboardLayout>
    <main className="page-content">
      <div className="page-heading">
        <h1>Help & FAQ</h1>
        <p>Short answers about projects, privacy and reviews.</p>
      </div>
      <div className="support-grid">
        <section className="support-card">
          <h3>Frequently Asked</h3>
          <div className="help-list">
            {helpArticles.map(item => (
              <article key={item.title} className="help-item">
                <strong>{item.title}</strong>
                <p>{item.content}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="support-card">
          <h3>Still stuck?</h3>
          <p>Ask your project mentor first. For sign-in problems, wrong details or a missing branch, contact your college admin.</p>
        </section>
      </div>
    </main>
  </DashboardLayout>
)

export default HelpPage

