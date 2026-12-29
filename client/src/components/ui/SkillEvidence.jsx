import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import PhaseTrack from './PhaseTrack'
import { formatDateIST } from '../../utils/date'
import './SkillEvidence.css'

const STATES = {
  claimed: { step: 1, label: 'Claimed', meaning: 'Listed by the student. No finished work here yet.' },
  built: { step: 2, label: 'Built', meaning: 'Used in a project with at least one finished phase.' },
  reviewed: { step: 3, label: 'Reviewed', meaning: 'That project was also scored by a teacher or industry expert.' },
}
const roleLabel = { teacher: 'Teacher', admin: 'Admin', expert: 'Industry expert' }

export const StateMark = ({ state }) => (
  <span className={`skill-state skill-state--${state}`}>
    <span className="skill-state-steps" aria-hidden="true">{[1, 2, 3].map(i => <i key={i} className={i <= STATES[state].step ? 'is-on' : ''} />)}</span>
    {STATES[state].label}
  </span>
)

export const StateLegend = () => (
  <dl className="skill-legend">
    {Object.keys(STATES).map(key => <div key={key}><dt><StateMark state={key} /></dt><dd>{STATES[key].meaning}</dd></div>)}
  </dl>
)

const Evidence = ({ item }) => (
  <li>
    <div className="evidence-project">
      <strong>{item.title}</strong>
      <span>{item.teamSize > 1 ? `Team of ${item.teamSize}` : 'Solo project'}</span>
    </div>
    <PhaseTrack completed={item.completedPhases} total={item.totalPhases} />
    {item.reviews.length === 0 ? <p className="evidence-review">Not reviewed yet</p> : item.reviews.map((review, i) => (
      <p key={i} className="evidence-review">
        <b>{review.averageScore}/10</b> project average over {review.criteria} {review.criteria === 1 ? 'criterion' : 'criteria'}, {roleLabel[review.reviewerRole] || 'Reviewer'}, {formatDateIST(review.date)}
      </p>
    ))}
  </li>
)

const Skill = ({ skill, startOpen }) => {
  const [open, setOpen] = useState(startOpen)
  const hasBody = skill.evidence.length > 0 || skill.nextStep
  return (
    <li className="skill">
      <h3>
        <button type="button" aria-expanded={open} disabled={!hasBody} onClick={() => setOpen(o => !o)}>
          <span className="skill-name">{skill.name}</span>
          <StateMark state={skill.state} />
          {hasBody && <ChevronDown size={18} aria-hidden="true" />}
        </button>
      </h3>
      <div className={`skill-body${open ? ' is-open' : ''}`}>
        {skill.evidence.length > 0 && <ul>{skill.evidence.map(item => <Evidence key={item.projectId} item={item} />)}</ul>}
        {skill.nextStep && <p className="skill-next"><b>Next step</b> {skill.nextStep}</p>}
      </div>
    </li>
  )
}

/** Skills with the trail behind each one. The first one starts open to show how it works. */
const SkillEvidence = ({ skills, openFirst = true }) => (
  <ul className="skill-list">
    {skills.map((skill, i) => <Skill key={skill.name} skill={skill} startOpen={openFirst && i === 0} />)}
  </ul>
)

export default SkillEvidence
