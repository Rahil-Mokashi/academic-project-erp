import './ui.css'

/**
 * The project's phases as one segmented track. This is the app's recurring
 * picture of progress: board, tables, reviews and passport all use it.
 * Pass either phases, or completed and total when only the counts are known.
 */
const PhaseTrack = ({ phases, completed, total = 6, showCount = true, size = 'md' }) => {
  const segments = phases || Array.from({ length: total }, (_, i) => ({ phaseNumber: i + 1, completed: i < completed }))
  const done = segments.filter(p => p.completed).length
  const next = segments.findIndex(p => !p.completed)
  return (
    <div className={`phase-track phase-track--${size}`}>
      <div className="phase-track-bar" role="img" aria-label={`${done} of ${segments.length} phases complete`}>
        {segments.map((phase, i) => (
          <span
            key={phase.phaseNumber ?? i}
            className={phase.completed ? 'is-done' : i === next ? 'is-next' : ''}
            title={phase.phaseName ? `${phase.phaseName}: ${phase.completed ? 'complete' : 'not complete'}` : undefined}
          />
        ))}
      </div>
      {showCount && <span className="phase-track-count">{done}/{segments.length}<span className="phase-track-word"> phases</span></span>}
    </div>
  )
}

export default PhaseTrack
