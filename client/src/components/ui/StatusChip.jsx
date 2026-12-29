import './ui.css'

const LABELS = {
  pending: 'Pending',
  under_review: 'Under review',
  approved: 'Approved',
  needs_revision: 'Needs revision',
  archived: 'Archived',
}

/** Project status, coloured by meaning: green approved, amber needs work, blue in progress, grey waiting. */
const StatusChip = ({ status }) => {
  const key = String(status || '').toLowerCase().replaceAll(' ', '_')
  return <span className={`state-chip state-chip--${LABELS[key] ? key : 'none'}`}>{LABELS[key] || status || 'No project'}</span>
}

export default StatusChip
