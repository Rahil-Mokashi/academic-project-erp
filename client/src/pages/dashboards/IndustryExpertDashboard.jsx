import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { LayoutGrid, Search } from 'lucide-react'
import toast from 'react-hot-toast'
import DashboardLayout from '../../components/layout/DashboardLayout'
import Button from '../../components/ui/Button'
import PhaseTrack from '../../components/ui/PhaseTrack'
import Skeleton from '../../components/ui/Skeleton'
import StatusChip from '../../components/ui/StatusChip'
import { Stars } from '../../components/ui/ScoreScale'
import ExpertReviewDialog from './ExpertReviewDialog'
import { projectAPI, analyticsAPI, categoryAPI } from '../../services/api'
import './IndustryExpertDashboard.css'

const branches = ['CSE', 'CSBS', 'IT', 'Mechanical', 'Electrical', 'Civil', 'A&R']
const phaseFilters = [
  { id: '', label: 'Any', test: () => true },
  { id: 'early', label: '0 to 2 complete', test: n => n <= 2 },
  { id: 'middle', label: '3 to 4 complete', test: n => n === 3 || n === 4 },
  { id: 'late', label: '5 or more complete', test: n => n >= 5 },
]
const noFilters = { branch: '', domain: '', phases: '', year: '', category: '' }

const yearOf = (project) => String(new Date(project.createdAt).getFullYear())

const IndustryExpertDashboard = () => {
  const location = useLocation()
  const [projects, setProjects] = useState(null)
  const [categories, setCategories] = useState([])
  const [filters, setFilters] = useState(noFilters)
  const [searchTerm, setSearchTerm] = useState('')
  const [selected, setSelected] = useState(null)
  const [rankDomain, setRankDomain] = useState('')
  const [topStudents, setTopStudents] = useState(null)
  const [deptBranch, setDeptBranch] = useState('CSBS')
  const [deptStats, setDeptStats] = useState(null)

  useEffect(() => {
    projectAPI.getAll({ visibility: 'public', limit: 100 })
      .then(({ data }) => setProjects(data.projects))
      .catch(() => { setProjects([]); toast.error('Could not load the projects. Please reload the page.') })
    categoryAPI.getAll().then(({ data }) => setCategories(data.categories)).catch(() => {})
  }, [])

  useEffect(() => {
    setTopStudents(null)
    analyticsAPI.getTopStudents({ limit: 10, ...(rankDomain ? { domain: rankDomain } : {}) })
      .then(({ data }) => setTopStudents(data.students))
      .catch(() => setTopStudents([]))
  }, [rankDomain])

  useEffect(() => {
    setDeptStats(null)
    analyticsAPI.getDepartmentStats(encodeURIComponent(deptBranch))
      .then(({ data }) => setDeptStats(data))
      .catch(() => setDeptStats({ failed: true }))
  }, [deptBranch])

  // Links such as /expert#top-students from the home page
  useEffect(() => {
    if (!location.hash || projects === null) return
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [location.hash, projects === null]) // eslint-disable-line react-hooks/exhaustive-deps

  const all = projects || []
  const projectBranches = useMemo(() => [...new Set((projects || []).map(p => p.studentBranch).filter(Boolean))].sort(), [projects])
  const domains = useMemo(() => [...new Set((projects || []).flatMap(p => p.domainTags || []))].sort(), [projects])
  const years = useMemo(() => [...new Set((projects || []).map(yearOf))].sort().reverse(), [projects])

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    const phaseTest = phaseFilters.find(f => f.id === filters.phases).test
    return (projects || []).filter(p =>
      (!filters.branch || p.studentBranch === filters.branch) &&
      (!filters.domain || (p.domainTags || []).includes(filters.domain)) &&
      (!filters.year || yearOf(p) === filters.year) &&
      (!filters.category || String(p.categoryId) === filters.category) &&
      phaseTest(p.stars || 0) &&
      (!term || [p.title, p.studentName, p.uniqueProjectId].some(text => (text || '').toLowerCase().includes(term))))
  }, [projects, filters, searchTerm])

  const totals = [
    { label: 'Public projects', value: all.length },
    { label: 'Approved by teachers', value: all.filter(p => p.status === 'approved').length },
    { label: 'All six phases complete', value: all.filter(p => p.stars >= 6).length },
  ]

  const select = (label, field, options) => (
    <label>
      {label}
      <select value={filters[field]} onChange={e => setFilters(prev => ({ ...prev, [field]: e.target.value }))}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  )

  return (
    <DashboardLayout>
      <main className="page-content">
        <div className="page-heading">
          <h1>Industry Expert Review</h1>
          <p>Read public student projects from every branch and score the ones you know about.</p>
        </div>
        <div className="expert-dashboard">
          <dl className="figure-row">
            {totals.map(t => <div key={t.label}><dt>{t.label}</dt><dd>{projects === null ? '–' : t.value}</dd></div>)}
          </dl>

          <section className="projects-section" id="project-catalog">
            <div className="section-heading">
              <h2>Projects</h2>
              <p aria-live="polite">{projects === null ? 'Loading' : `${filtered.length} of ${all.length} shown`}</p>
            </div>
            <div className="filter-panel">
              <div className="search-wrapper">
                <Search size={18} aria-hidden="true" />
                <input type="search" aria-label="Search projects" placeholder="Title, student or project ID" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
              </div>
              <div className="filter-grid">
                {select('Branch', 'branch', [['', 'All'], ...projectBranches.map(b => [b, b])])}
                {select('Domain', 'domain', [['', 'All'], ...domains.map(d => [d, d])])}
                {select('Phases', 'phases', phaseFilters.map(f => [f.id, f.label]))}
                {select('Year', 'year', [['', 'All'], ...years.map(y => [y, y])])}
                {categories.length > 0 && select('Category', 'category', [['', 'All'], ...categories.map(c => [String(c.id), c.name])])}
              </div>
            </div>

            {projects === null ? <Skeleton rows={3} height={120} /> : filtered.length === 0 ? (
              <div className="empty-state">
                <LayoutGrid size={24} />
                <p>{all.length === 0 ? 'No student has published a project yet.' : 'No project matches these filters.'}</p>
                {all.length > 0 && <Button variant="outline" size="sm" onClick={() => { setFilters(noFilters); setSearchTerm('') }}>Clear filters</Button>}
              </div>
            ) : (
              <div className="projects-grid">
                {filtered.map(project => (
                  <article key={project.id} className="project-card">
                    <div className="project-head">
                      <h3>{project.title}</h3>
                      <StatusChip status={project.status} />
                    </div>
                    <p className="project-byline">{project.studentName} · {project.studentBranch} · {project.uniqueProjectId}</p>
                    <p className="project-desc">{project.description}</p>
                    <div className="tag-row">
                      {(project.domainTags || []).map(tag => <span key={tag}>{tag}</span>)}
                      {project.sponsoredBy && <span className="sponsor-chip">Sponsor: {project.sponsoredBy}</span>}
                    </div>
                    <div className="project-footer">
                      <PhaseTrack completed={project.stars || 0} total={Math.max(6, project.stars || 0)} size="sm" />
                      <Button variant="outline" size="sm" onClick={() => setSelected(project)} aria-label={`Review ${project.title}`}>Review</Button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="analytics-section" id="top-students">
            <div className="analytics-header">
              <div className="section-heading">
                <h2>Students by review score</h2>
                <p>Average stars from teacher and expert reviews of public projects. Few reviews means a weak signal.</p>
              </div>
              <label className="analytics-filter-label">
                Domain
                <select value={rankDomain} onChange={e => setRankDomain(e.target.value)}>
                  <option value="">All domains</option>
                  {domains.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </label>
            </div>
            {topStudents === null ? <Skeleton rows={3} /> : topStudents.length === 0 ? (
              <p className="muted">No students found{rankDomain ? ` for ${rankDomain}` : ''}.</p>
            ) : (
              <ol className="student-leaderboard">
                {topStudents.map(s => (
                  <li key={s.studentId} className="student-rank-card">
                    <div className="rank-info">
                      <strong>{s.studentName}</strong>
                      <span>{s.branch || 'No branch'} · {s.projectCount} project{s.projectCount !== 1 ? 's' : ''} · {s.phasesComplete} phases complete</span>
                    </div>
                    <div className="rank-score">
                      {s.reviewCount === 0 ? <span>Not reviewed yet</span> : (
                        <>
                          <span className="rank-score-value"><strong>{s.averageRating}</strong> <Stars value={Math.round(s.averageRating)} /></span>
                          <span>{s.reviewCount} review{s.reviewCount !== 1 ? 's' : ''}</span>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="analytics-section">
            <div className="analytics-header">
              <div className="section-heading">
                <h2>Branch figures</h2>
                <p>How many public projects a branch has, and in which domains</p>
              </div>
              <label className="analytics-filter-label">
                Branch
                <select value={deptBranch} onChange={e => setDeptBranch(e.target.value)}>
                  {[...new Set([...branches, ...projectBranches])].map(b => <option key={b} value={b}>{b}</option>)}
                </select>
              </label>
            </div>
            {deptStats === null ? <Skeleton rows={2} /> : deptStats.failed ? <p>These figures could not be loaded.</p> : (
              <>
                <dl className="figure-row">
                  <div><dt>Students</dt><dd>{deptStats.totalStudents}</dd></div>
                  <div><dt>Projects</dt><dd>{deptStats.totalProjects}</dd></div>
                  <div><dt>Approved</dt><dd>{deptStats.approvedProjects}</dd></div>
                  <div><dt>Pending</dt><dd>{deptStats.pendingProjects}</dd></div>
                  <div><dt>Phases complete, average</dt><dd>{deptStats.averageStars}</dd></div>
                </dl>
                {deptStats.domainDistribution.length > 0 && (
                  <div className="dept-bar-chart">
                    {[...deptStats.domainDistribution].sort((a, b) => b.count - a.count).map(item => (
                      <div key={item.domain} className="bar-item">
                        <span className="bar-label">{item.domain}</span>
                        <div className="bar-track">
                          <div className="bar-fill" style={{ width: `${(item.count / Math.max(...deptStats.domainDistribution.map(d => d.count))) * 100}%` }} />
                        </div>
                        <span className="bar-count">{item.count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        {selected && <ExpertReviewDialog project={selected} onClose={() => setSelected(null)} />}
      </main>
    </DashboardLayout>
  )
}

export default IndustryExpertDashboard
