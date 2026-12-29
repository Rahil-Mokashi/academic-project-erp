import { useCallback, useEffect, useState } from 'react'
import { FileText } from 'lucide-react'
import toast from 'react-hot-toast'
import Button from '../../components/ui/Button'
import Dialog from '../../components/ui/Dialog'
import DocPreview from '../../components/ui/DocPreview'
import PhaseTrack from '../../components/ui/PhaseTrack'
import ReviewCard from '../../components/ui/ReviewCard'
import Skeleton from '../../components/ui/Skeleton'
import StatusChip from '../../components/ui/StatusChip'
import { ScoreScale, ScoreSummary } from '../../components/ui/ScoreScale'
import { feedbackAPI, projectAPI } from '../../services/api'
import { formatDateIST } from '../../utils/date'

const CRITERIA = [
  { key: 'innovation', label: 'Innovation' },
  { key: 'feasibility', label: 'Feasibility' },
  { key: 'hireability', label: 'Hireability' },
]

/** One public project as an industry expert sees it, with the evaluation form. */
const ExpertReviewDialog = ({ project, onClose }) => {
  const [detail, setDetail] = useState(null)
  const [reviews, setReviews] = useState(null)
  const [scores, setScores] = useState({})
  const [comment, setComment] = useState('')
  const [saving, setSaving] = useState(false)
  const [preview, setPreview] = useState(null)

  const loadReviews = useCallback(() => feedbackAPI.getByProject(project.id)
    .then(({ data }) => setReviews(data.feedback))
    .catch(() => setReviews([])), [project.id])

  useEffect(() => {
    projectAPI.getById(project.id)
      .then(({ data }) => setDetail(data.project))
      .catch(() => { toast.error('Could not load this project.'); setDetail({ phases: [], files: [], members: [] }) })
    loadReviews()
  }, [project.id, loadReviews])

  const complete = CRITERIA.every(c => scores[c.key] !== undefined)

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      await feedbackAPI.create({ projectId: project.id, comment: comment.trim(), rubricScores: scores })
      toast.success('Evaluation saved. The team has been notified.')
      setScores({})
      setComment('')
      await loadReviews()
    } catch (error) {
      toast.error(error.response?.data?.message || 'The evaluation was not saved. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Dialog title={project.title} eyebrow={`${project.uniqueProjectId} · ${project.studentBranch || ''}`} onClose={onClose} width={960}>
        <div className="review-layout">
          <div className="review-layout-project">
            <div className="review-project-head">
              <StatusChip status={project.status} />
              {project.sponsoredBy && <span className="sponsor-chip">Sponsor: {project.sponsoredBy}</span>}
            </div>
            <p>{project.description}</p>
            {(project.domainTags || []).length > 0 && (
              <div className="tag-row">{project.domainTags.map(tag => <span key={tag}>{tag}</span>)}</div>
            )}
            {detail === null ? <Skeleton rows={3} /> : (
              <>
                <PhaseTrack phases={detail.phases} size="lg" />
                <ol className="phase-dates">
                  {detail.phases.map(phase => (
                    <li key={phase.id} className={phase.completed ? 'is-done' : ''}>
                      <span>{phase.phaseName}</span>
                      <small>{phase.completed ? formatDateIST(phase.completedAt) : 'Not done'}</small>
                    </li>
                  ))}
                </ol>
                <h4>Team</h4>
                <p>{detail.members.map(m => m.username).join(', ') || project.studentName}</p>
                <h4>Files</h4>
                {detail.files.length === 0 ? <p className="muted">No files uploaded.</p> : (
                  <ul className="file-links">
                    {detail.files.map(file => (
                      <li key={file.id}><button type="button" onClick={() => setPreview(file)}><FileText size={15} /> {file.originalName}</button></li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
          <div className="review-layout-form">
            <form onSubmit={submit}>
              <h3>Your evaluation</h3>
              {CRITERIA.map(c => (
                <ScoreScale key={c.key} label={c.label} value={scores[c.key]} onChange={v => setScores(prev => ({ ...prev, [c.key]: v }))} />
              ))}
              <label className="field">
                <span>Comment for the team</span>
                <textarea rows="3" required maxLength={5000} value={comment} onChange={e => setComment(e.target.value)} placeholder="What would make this useful in industry?" />
              </label>
              <ScoreSummary scores={scores} criteria={CRITERIA} />
              <Button type="submit" fullWidth disabled={!complete || saving} loading={saving}>Save evaluation</Button>
            </form>
            <h3>Reviews so far</h3>
            {reviews === null ? <Skeleton rows={2} /> : reviews.length === 0
              ? <p className="muted">Nobody has reviewed this project yet.</p>
              : reviews.map(review => <ReviewCard key={review.id} review={review} />)}
          </div>
        </div>
      </Dialog>
      {preview && <DocPreview file={preview} onClose={() => setPreview(null)} />}
    </>
  )
}

export default ExpertReviewDialog
