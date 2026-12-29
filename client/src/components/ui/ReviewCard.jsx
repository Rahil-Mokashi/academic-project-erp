import { formatDateIST } from '../../utils/date'
import { Stars } from './ScoreScale'
import './ui.css'

const roleLabel = { teacher: 'Teacher', admin: 'Admin', expert: 'Industry expert' }

/** One saved review: who, when, stars, each criterion and the comment. */
const ReviewCard = ({ review, projectTitle }) => {
  const scores = Object.entries(review.rubricScores || {})
  return (
    <article className="review-note">
      <header>
        <div>
          <strong>{review.reviewerName || 'Reviewer'}</strong>
          <span>{roleLabel[review.reviewerRole] || 'Reviewer'} · {formatDateIST(review.createdAt)}</span>
        </div>
        <Stars value={review.rating} />
      </header>
      {projectTitle && <p className="review-note-project">{projectTitle}</p>}
      {review.comment && <p className="review-note-comment">{review.comment}</p>}
      {scores.length > 0 && (
        <dl className="review-note-scores">
          {scores.map(([key, value]) => (
            <div key={key}><dt>{key}</dt><dd>{value}<small>/10</small></dd></div>
          ))}
        </dl>
      )}
    </article>
  )
}

export default ReviewCard
