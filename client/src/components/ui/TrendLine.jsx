import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts'

/** Projects created per month. In its own file so the chart library loads only when a report is opened. */
const TrendLine = ({ data }) => (
  <figure className="bars">
    <figcaption>Projects created per month</figcaption>
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={data} margin={{ left: -24, right: 8 }}>
        <CartesianGrid vertical={false} stroke="var(--border-primary)" />
        <XAxis dataKey="month" tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} tickLine={false} />
        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-secondary)', borderRadius: 8, color: 'var(--text-primary)' }} />
        <Line type="linear" dataKey="projects" name="Projects" stroke="var(--accent)" strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  </figure>
)

export default TrendLine
