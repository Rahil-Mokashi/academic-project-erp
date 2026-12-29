import { useCallback, useEffect, useState } from 'react'
import { Eye, FileText } from 'lucide-react'
import toast from 'react-hot-toast'
import Button from '../../components/ui/Button'
import Dialog from '../../components/ui/Dialog'
import PhaseTrack from '../../components/ui/PhaseTrack'
import ReviewCard from '../../components/ui/ReviewCard'
import Skeleton from '../../components/ui/Skeleton'
import StatusChip from '../../components/ui/StatusChip'
import SkillEvidence from '../../components/ui/SkillEvidence'
import { ScoreScale, ScoreSummary } from '../../components/ui/ScoreScale'
import { feedbackAPI, passportAPI, projectAPI } from '../../services/api'
import { formatDateIST } from '../../utils/date'

const CRITERIA = [
  { key: 'technical', label: 'Technical depth' },
  { key: 'innovation', label: 'Innovation' },
  { key: 'documentation', label: 'Documentation' },
  { key: 'presentation', label: 'Presentation' },
  { key: 'completion', label: 'Completion' },
]

/** Teacher view of one student: their projects, earlier reviews, and a new review. */
const StudentReviewDialog = ({ student, initialProjectId, onClose, onPreview }) => {
  const [projects, setProjects] = useState(null)
  const [projectId, setProjectId] = useState(initialProjectId || student.projectId || null)
  const [reviews, setReviews] = useState(null)
  const [scores, setScores] = useState({})
  const [comment, setComment] = useState('')
  const [saving, setSaving] = useState(false)
  const [skills, setSkills] = useState([])

  useEffect(() => {
    projectAPI.getByStudent(student.id)
      .then(({ data }) => {
        setProjects(data.projects)
        setProjectId(id => (data.projects.some(p => p.id === id) ? id : data.projects[0]?.id ?? null))
      })
      .catch(() => { setProjects([]); toast.error('Could not load this student\'s projects.') })
  }, [student.id])

  const loadSkills = useCallback(() => passportAPI.get(student.id)
    .then(({ data }) => setSkills(data.passport.skills))
    .catch(() => {}), [student.id])
  useEffect(() => { loadSkills() }, [loadSkills])

  const loadReviews = useCallback(async () => {
    if (!projectId) return
    try {
      const { data } = await feedbackAPI.getByProject(projectId)
      setReviews(data.feedback)
    } catch {
      setReviews([])
      toast.error('Could not load earlier reviews.')
    }
  }, [projectId])

  useEffect(() => { setReviews(null); setScores({}); loadReviews() }, [loadReviews])

  const project = projects?.find(p => p.id === projectId)
  const complete = CRITERIA.every(c => scores[c.key] !== undefined)

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      await feedbackAPI.create({ projectId, rubricScores: scores, comment: comment.trim() || undefined })
      toast.success('Review saved. The student has been notified.')
      setScores({})
      setComment('')
      await Promise.all([loadReviews(), loadSkills()])
    } catch (error) {
      toast.error(error.response?.data?.message || 'The review was not saved. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog title={student.name} eyebrow={[student.prn, student.branch, student.year].filter(Boolean).join(' · ')} onClose={onClose} width={980}>
      {projects === null ? <Skeleton rows={4} /> : projects.length === 0 ? (
        <p>{student.name} has not uploaded a project yet, so there is nothing to review.</p>
      ) : (
        <div className="review-layout">
          <div className="review-layout-project">
            {projects.length > 1 && (
              <label className="field">
                <span>Project</span>
                <select value={projectId ?? ''} onChange={e => setProjectId(Number(e.target.value))}>
                  {projects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select>
              </label>
            )}
            {project && (
              <>
                <div className="review-project-head">
                  <h3>{project.title}</h3>
                  <StatusChip status={project.status} />
                </div>
                <p>{project.description}</p>
                <PhaseTrack phases={project.phases} size="lg" />
                <ol className="phase-dates">
                  {project.phases.map(phase => (
                    <li key={phase.id} className={phase.completed ? 'is-done' : ''}>
                      <span>{phase.phaseName}</span>
                      <small>{phase.completed ? formatDateIST(phase.completedAt) : phase.deadline ? `Due ${formatDateIST(phase.deadline)}` : 'Not done'}</small>
                    </li>
                  ))}
                </ol>
                <h4>Files</h4>
                {project.files.length === 0 ? <p className="muted">No files uploaded.</p> : (
                  <ul className="file-links">
                    {project.files.map(file => (
                      <li key={file.id}>
                        <button type="button" onClick={() => onPreview(file)}><FileText size={15} /> {file.originalName} <Eye size={15} aria-label="Preview" /></button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
            {skills.length > 0 && (
              <>
                <h4>Skills and the work behind them</h4>
                <SkillEvidence skills={skills} openFirst={false} />
              </>
            )}
          </div>

          <div className="review-layout-form">
            <form onSubmit={submit}>
              <h3>New review</h3>
              {CRITERIA.map(c => (
                <ScoreScale key={c.key} label={c.label} value={scores[c.key]} onChange={v => setScores(prev => ({ ...prev, [c.key]: v }))} />
              ))}
              <label className="field">
                <span>Comment for the student (optional)</span>
                <textarea rows="3" maxLength={5000} value={comment} onChange={e => setComment(e.target.value)} placeholder="What works, and what to do next" />
              </label>
              <ScoreSummary scores={scores} criteria={CRITERIA} />
              <Button type="submit" fullWidth disabled={!complete || saving} loading={saving}>Save review</Button>
            </form>
            <h3>Earlier reviews</h3>
            {reviews === null ? <Skeleton rows={2} /> : reviews.length === 0
              ? <p className="muted">No reviews of this project yet.</p>
              : reviews.map(review => <ReviewCard key={review.id} review={review} />)}
          </div>
        </div>
      )}
    </Dialog>
  )
}

export default StudentReviewDialog
