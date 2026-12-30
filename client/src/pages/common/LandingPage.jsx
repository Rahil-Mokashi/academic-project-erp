import { useNavigate } from 'react-router-dom'
import { ArrowRight, Moon, Sun } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import Button from '../../components/ui/Button'
import PhaseTrack from '../../components/ui/PhaseTrack'
import ReviewCard from '../../components/ui/ReviewCard'
import SkillEvidence from '../../components/ui/SkillEvidence'
import './LandingPage.css'

// A made-up project, drawn with the same components the app uses.
const PHASES = ['Idea & Proposal', 'Research Paper', 'Building Prototype', 'Completing Prototype', 'Completing Model', 'Final Submission']
  .map((phaseName, i) => ({ phaseNumber: i + 1, phaseName, completed: i < 4 }))
const REVIEW = {
  reviewerName: 'Dr. Demo Guide A',
  reviewerRole: 'teacher',
  rating: 4,
  createdAt: '2026-11-18',
  comment: 'Report accuracy for each lighting condition, not one overall figure.',
  rubricScores: { technical: 8, innovation: 7, documentation: 8 },
}
const SKILLS = [
  {
    name: 'Computer Vision',
    state: 'reviewed',
    evidence: [{
      projectId: 1, title: 'Smart Attendance System', completedPhases: 4, totalPhases: 6, teamSize: 3,
      reviews: [{ reviewerRole: 'teacher', averageScore: 7.7, criteria: 3, date: '2026-11-18' }],
    }],
  },
  { name: 'Python', state: 'built', evidence: [] },
  { name: 'React', state: 'claimed', evidence: [] },
]

const roles = [
  ['Students', 'Run a project through six phases with your team, see whether a topic was done here before, and share a Skill Passport with recruiters.'],
  ['Teachers', 'Follow every project in your branch, score it on a rubric, set deadlines and post announcements.'],
  ['Industry experts', 'Read public projects from all branches and say what would make them useful in practice.'],
]

const LandingPage = () => {
  const navigate = useNavigate()
  const { isDark, toggleTheme } = useTheme()

  return (
    <div className="landing-page">
      <header className="landing-nav">
        <span className="landing-logo">APRS</span>
        <div className="landing-nav-actions">
          <button type="button" className="btn-icon" onClick={toggleTheme} aria-label={isDark ? 'Use light theme' : 'Use dark theme'}>
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <Button variant="ghost" onClick={() => navigate('/login')}>Log in</Button>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <h1>Student projects, with the evidence attached</h1>
          <p>APRS is where RSCOE students build projects phase by phase, teachers and industry experts review them, and each skill links back to the work that shows it.</p>
          <div className="hero-actions">
            <Button size="lg" onClick={() => navigate('/role-selection?action=signup')}>Create an account <ArrowRight size={18} /></Button>
            <Button size="lg" variant="secondary" onClick={() => navigate('/login')}>Log in</Button>
          </div>
        </section>

        <section className="trail" aria-label="How a skill gets its evidence">
          <div className="trail-step">
            <h2>Finish phases</h2>
            <div className="trail-panel">
              <h3>Smart Attendance System</h3>
              <PhaseTrack phases={PHASES} size="lg" />
              <ol className="phase-dates">
                {PHASES.slice(0, 5).map(p => <li key={p.phaseNumber} className={p.completed ? 'is-done' : ''}><span>{p.phaseName}</span><small>{p.completed ? 'Complete' : 'Next'}</small></li>)}
              </ol>
            </div>
          </div>
          <div className="trail-step">
            <h2>Get reviewed</h2>
            <ReviewCard review={REVIEW} projectTitle="Smart Attendance System" />
          </div>
          <div className="trail-step">
            <h2>Show the proof</h2>
            <div className="trail-panel"><SkillEvidence skills={SKILLS} /></div>
          </div>
          <p className="trail-note">Example with fictional people and scores.</p>
        </section>

        <section className="landing-roles">
          {roles.map(([name, text]) => <div key={name}><h2>{name}</h2><p>{text}</p></div>)}
        </section>
      </main>

      <footer className="landing-footer">
        <p>Built by a student team at Rajarshi Shahu College of Engineering, Pune</p>
      </footer>
    </div>
  )
}

export default LandingPage
