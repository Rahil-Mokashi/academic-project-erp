import './ui.css'

/** Placeholder rows while data loads. Screen readers hear "Loading" once. */
const Skeleton = ({ rows = 3, height = 56 }) => (
  <div role="status" style={{ display: 'grid', gap: '0.625rem' }}>
    <span className="sr-only">Loading</span>
    {Array.from({ length: rows }, (_, i) => <span key={i} className="skeleton" style={{ height }} />)}
  </div>
)

export default Skeleton
