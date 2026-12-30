import './ui.css'

const STATUS_COLOUR = { approved: 'var(--success-ink)', 'under review': 'var(--accent-solid)', 'needs revision': 'var(--warning-ink)' }

/** Counts as labelled bars. Every value is written out, so colour and length only help. */
const Bars = ({ title, items, byStatus = false }) => {
  const max = Math.max(...items.map(i => i.value), 1)
  return (
    <figure className="bars">
      <figcaption>{title}</figcaption>
      <dl>
        {[...items].sort((a, b) => b.value - a.value).map(({ name, value }) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              <span className="bars-track"><span style={{ width: `${(value / max) * 100}%`, background: byStatus ? STATUS_COLOUR[name] || 'var(--text-muted)' : 'var(--accent-solid)' }} /></span>
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </figure>
  )
}

export default Bars
