import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Copy, Link2, Plus, Printer, X } from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '../../components/layout/DashboardLayout'
import Button from '../../components/ui/Button'
import PhaseTrack from '../../components/ui/PhaseTrack'
import Skeleton from '../../components/ui/Skeleton'
import StatusChip from '../../components/ui/StatusChip'
import SkillEvidence, { StateLegend } from '../../components/ui/SkillEvidence'
import { passportAPI, userAPI } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { formatDateIST } from '../../utils/date'
import './SkillPassportPage.css'

/** The document itself: the same for the student, a teacher and a recruiter. */
const Passport = ({ passport, isPublic }) => {
  const { student, skills, projects } = passport
  return (
    <article className="passport">
      <header className="passport-head">
        <p>Skill Passport</p>
        <h1>{student.name}</h1>
        <p>{[student.branch, student.year, 'RSCOE'].filter(Boolean).join(' · ')}</p>
      </header>

      <section>
        <h2>Skills</h2>
        {skills.length === 0
          ? <p>{isPublic ? 'No skills listed yet.' : 'No skills yet. Add one above, or tag your projects with what they use.'}</p>
          : <SkillEvidence skills={skills} />}
      </section>

      <section>
        <h2>{isPublic ? 'Public projects' : 'Projects'}</h2>
        {projects.length === 0 ? <p>No {isPublic ? 'public ' : ''}projects yet.</p> : (
          <ul className="passport-projects">
            {projects.map(p => (
              <li key={p.id}>
                <div className="passport-project-head">
                  <h3>{p.title}</h3>
                  <StatusChip status={p.status} />
                </div>
                <p>{p.description}</p>
                <PhaseTrack phases={p.phases} />
                {!isPublic && p.visibility !== 'public' && <small>Not on the shared page: this project is {p.visibility === 'department' ? 'visible to your branch only' : 'private'}.</small>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer className="passport-foot">
        <StateLegend />
        <p>A review scores the project, not one person's level in one skill. Team projects are shared work. Phases are marked complete by the team.</p>
      </footer>
    </article>
  )
}

const ClaimedSkills = ({ skills, onSave }) => {
  const [draft, setDraft] = useState('')
  const add = (event) => {
    event.preventDefault()
    const name = draft.trim()
    if (!name) return
    if (skills.some(s => s.toLowerCase() === name.toLowerCase())) { toast.error(`${name} is already listed.`); return }
    onSave([...skills, name]).then(ok => ok && setDraft(''))
  }
  return (
    <div>
      <h2>Skills you claim</h2>
      <p>Skills tagged on your projects appear by themselves. Add others here.</p>
      <ul className="claimed-skills">
        {skills.map(skill => (
          <li key={skill}>{skill}<button type="button" onClick={() => onSave(skills.filter(s => s !== skill))} aria-label={`Remove ${skill}`}><X size={14} /></button></li>
        ))}
      </ul>
      <form className="inline-form" onSubmit={add}>
        <input aria-label="Skill to add" placeholder="For example: Python" maxLength={60} value={draft} onChange={e => setDraft(e.target.value)} />
        <Button type="submit" variant="outline" icon={<Plus size={16} />}>Add</Button>
      </form>
    </div>
  )
}

const ShareLink = () => {
  const [share, setShare] = useState(undefined)
  const [url, setUrl] = useState('')

  useEffect(() => { passportAPI.getShare().then(({ data }) => setShare(data.share)).catch(() => setShare(null)) }, [])

  const create = async () => {
    if (share && !window.confirm('Make a new link? The old one stops working.')) return
    try {
      const { data } = await passportAPI.createShare()
      setShare(data.share)
      setUrl(`${window.location.origin}/p/${data.token}`)
    } catch { toast.error('The link was not created. Please try again.') }
  }
  const revoke = async () => {
    try {
      await passportAPI.revokeShare()
      setShare(null)
      setUrl('')
      toast.success('The link no longer works.')
    } catch { toast.error('The link could not be switched off. Please try again.') }
  }
  const copy = () => navigator.clipboard.writeText(url).then(() => toast.success('Link copied'), () => toast.error('Select the link and copy it by hand.'))

  return (
    <div>
      <h2>Share with a recruiter</h2>
      <p>Anyone with the link sees your name, branch, skills and public projects. Never your email, PRN, phone or private work.</p>
      {url && (
        <div className="inline-form">
          <input readOnly aria-label="Share link" value={url} onFocus={e => e.target.select()} />
          <Button variant="outline" icon={<Copy size={16} />} onClick={copy}>Copy</Button>
        </div>
      )}
      {share && <p className="share-note">{url ? 'Copy it now: for safety it is not stored and cannot be shown again.' : `A link from ${formatDateIST(share.createdAt)} is active. It cannot be shown again, but you can replace it.`}</p>}
      <div className="passport-actions">
        <Button size="sm" variant={share ? 'outline' : 'primary'} icon={<Link2 size={16} />} onClick={create} disabled={share === undefined}>{share ? 'Replace link' : 'Create link'}</Button>
        {share && <Button size="sm" variant="ghost" onClick={revoke}>Switch off</Button>}
      </div>
    </div>
  )
}

/** /passport: the student's own passport, with the tools around it. */
export const MyPassportPage = () => {
  const { user, updateUser } = useAuth()
  const [passport, setPassport] = useState(null)
  const [failed, setFailed] = useState(false)
  const load = () => passportAPI.get(user.id).then(({ data }) => setPassport(data.passport)).catch(() => setFailed(true))
  useEffect(() => { load() }, [user.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const saveSkills = async (skills) => {
    try {
      const { data } = await userAPI.updateProfile({ skills })
      updateUser(data.user)
      await load()
      return true
    } catch (error) {
      toast.error(error.response?.data?.message || 'Your skills were not saved.')
      return false
    }
  }

  return (
    <DashboardLayout>
      <main className="page-content passport-page">
        <aside className="passport-tools">
          <ClaimedSkills skills={user.skills || []} onSave={saveSkills} />
          <ShareLink />
          <Button variant="outline" size="sm" icon={<Printer size={16} />} onClick={() => window.print()}>Print or save as PDF</Button>
        </aside>
        {failed ? <p role="alert">Your passport could not be loaded. Please reload the page.</p>
          : passport ? <Passport passport={passport} /> : <Skeleton rows={5} />}
      </main>
    </DashboardLayout>
  )
}

/** /p/:token: what somebody with the link sees. No login. */
export const SharedPassportPage = () => {
  const { token } = useParams()
  const navigate = useNavigate()
  const [passport, setPassport] = useState(null)
  const [failed, setFailed] = useState('')

  useEffect(() => {
    // Keep the secret link out of search engines and out of the Referer header
    const tags = [['robots', 'noindex'], ['referrer', 'no-referrer']].map(([name, content]) => {
      const tag = Object.assign(document.createElement('meta'), { name, content })
      document.head.append(tag)
      return tag
    })
    passportAPI.getShared(token)
      .then(({ data }) => { setPassport(data.passport); document.title = `${data.passport.student.name} · Skill Passport` })
      .catch(error => setFailed(error.response?.status === 404 ? 'gone' : 'error'))
    return () => tags.forEach(tag => tag.remove())
  }, [token])

  if (failed) {
    return (
      <main className="passport-shared passport-missing">
        <h1>{failed === 'gone' ? 'This link does not work any more' : 'The passport could not be loaded'}</h1>
        <p>{failed === 'gone' ? 'The student may have switched it off or replaced it. Ask them for a new one.' : 'Please try again in a moment.'}</p>
        <Button variant="outline" onClick={() => navigate('/')}>Go to APRS</Button>
      </main>
    )
  }
  return (
    <main className="passport-shared">
      {passport ? (
        <>
          <Passport passport={passport} isPublic />
          <Button variant="outline" size="sm" className="passport-print" icon={<Printer size={16} />} onClick={() => window.print()}>Print or save as PDF</Button>
        </>
      ) : <Skeleton rows={5} />}
    </main>
  )
}
