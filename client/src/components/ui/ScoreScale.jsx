import { useId } from 'react'
import { starsFromRubric } from '../../../../shared/scoring.js'
import './ui.css'

const STEPS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

/** One rubric criterion, 0 to 10. It starts empty, so nobody saves a score they did not choose. */
export const ScoreScale = ({ label, value, onChange }) => {
  const name = useId()
  return (
    <fieldset className="score-scale">
      <legend>
        <span>{label}</span>
        <output className={value === undefined ? 'is-empty' : ''}>{value === undefined ? 'Not scored' : `${value} / 10`}</output>
      </legend>
      <div className="score-scale-steps">
        {STEPS.map(step => (
          <label key={step} className={value === step ? 'is-on' : value > step ? 'is-below' : ''}>
            <input type="radio" name={name} checked={value === step} onChange={() => onChange(step)} />
            <span>{step}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export const Stars = ({ value }) => (
  <span className="stars" role="img" aria-label={`${value} of 5 stars`}>
    {[1, 2, 3, 4, 5].map(i => <span key={i} className={i <= value ? 'is-on' : ''}>★</span>)}
  </span>
)

/** What the scores add up to, using the same function the server saves with. */
export const ScoreSummary = ({ scores, criteria }) => {
  const missing = criteria.filter(c => scores[c.key] === undefined).length
  const stars = starsFromRubric(scores)
  return (
    <p className="score-summary" aria-live="polite">
      {missing > 0
        ? `${missing} of ${criteria.length} criteria still to score`
        : <><Stars value={stars} /> saved as {stars} of 5</>}
    </p>
  )
}
