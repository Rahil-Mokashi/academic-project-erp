import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import DashboardLayout from '../../components/layout/DashboardLayout'
import { useAuth } from '../../context/AuthContext'
import { projectAPI, notificationAPI } from '../../services/api'
import Button from '../../components/ui/Button'
import PhaseTrack from '../../components/ui/PhaseTrack'
import Skeleton from '../../components/ui/Skeleton'
import StatusChip from '../../components/ui/StatusChip'
import { FolderOpen, CheckCircle, Users, BookOpen, BarChart2, BadgeCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import './HomeDashboard.css'

const CACHE_KEY_PREFIX = 'aprs_home_cache_v2'
const CACHE_TTL = 2 * 60 * 1000 // 2 minutes

const getCacheKey = (user) => `${CACHE_KEY_PREFIX}_${user?.id || 'anon'}_${user?.role || 'na'}`

const getCache = (cacheKey) => {
  try {
    const raw = localStorage.getItem(cacheKey)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (Date.now() - parsed.ts > CACHE_TTL) {
      localStorage.removeItem(cacheKey)
      return null
    }
    return parsed.data
  } catch { return null }
}

const setCache = (cacheKey, data) => {
  try { localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data })) } catch { /* ignore */ }
}

const roleLinks = {
  student: [
    { label: 'My Projects', path: '/student', icon: FolderOpen },
    { label: 'Task Board', path: '/student', icon: CheckCircle },
    { label: 'Skill Passport', path: '/passport', icon: BadgeCheck },
    { label: 'My Profile', path: '/profile', icon: Users },
  ],
  teacher: [
    { label: 'Review Projects', path: '/teacher', icon: FolderOpen },
    { label: 'Student Tracker', path: '/teacher', icon: Users },
    { label: 'Branch Overview', path: '/teacher/branches', icon: BarChart2 },
  ],
  expert: [
    { label: 'Project Catalog', path: '/expert#project-catalog', icon: BookOpen },
    { label: 'Top Students', path: '/expert#top-students', icon: Users },
    { label: 'My Profile', path: '/profile', icon: BarChart2 },
  ],
  admin: [
    { label: 'Admin Dashboard', path: '/teacher', icon: FolderOpen },
    { label: 'Branch Overview', path: '/teacher/branches', icon: BarChart2 },
    { label: 'My Profile', path: '/profile', icon: Users },
  ],
}

const HomeDashboard = () => {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [projectStats, setProjectStats] = useState({ total: 0, pending: 0, approved: 0, inProgress: 0 })
  const [recentNotifs, setRecentNotifs] = useState([])
  const [myProjects, setMyProjects] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    const cacheKey = getCacheKey(user)

    // Try cache first
    const cached = getCache(cacheKey)
    if (cached) {
      setProjectStats(cached.projectStats)
      setRecentNotifs(cached.recentNotifs)
      setMyProjects(cached.myProjects || [])
      setLoading(false)
      return
    }

    const load = async () => {
      try {
        const [projRes, notifRes] = await Promise.all(
          user.role === 'student'
            ? [
              projectAPI.getByStudent(user.id),
              notificationAPI.getAll({ limit: 5 }),
            ]
            : [
              projectAPI.getAll({ limit: 100 }),
              notificationAPI.getAll({ limit: 5 }),
            ]
        )
        const all = projRes.data.projects || []
        const stats = {
          total: user.role === 'student' ? all.length : (projRes.data.pagination?.total || all.length),
          pending: all.filter(p => p.status === 'pending').length,
          approved: all.filter(p => p.status === 'approved').length,
          inProgress: all.filter(p => p.status === 'under_review' || p.status === 'needs_revision').length,
        }
        const notifs = notifRes.data.notifications?.slice(0, 4) || []
        const mine = user.role === 'student'
          ? all.slice(0, 3).map(({ id, title, status, phases }) => ({ id, title, status, phases }))
          : []
        setProjectStats(stats)
        setRecentNotifs(notifs)
        setMyProjects(mine)
        setCache(cacheKey, { projectStats: stats, recentNotifs: notifs, myProjects: mine })
      } catch {
        toast.error('Failed to load dashboard data.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [user])

  const links = useMemo(() => roleLinks[user?.role] || roleLinks.student, [user?.role])

  const nextPhase = (project) => project.phases.find(p => !p.completed)
  const figures = [
    ['Projects', projectStats.total],
    ['Waiting for review', projectStats.pending],
    ['Approved', projectStats.approved],
    ['In review or revision', projectStats.inProgress],
  ]

  return (
    <DashboardLayout>
      <main className="page-content">
        <div className="page-heading">
          <h1>Welcome back, {user?.username || 'there'}</h1>
          <p>{user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : ''}{user?.branch ? `, ${user.branch}` : ''}</p>
        </div>

        <div className="home-layout">
          <div className="home-main">
            {user?.role === 'student' ? (
              <section>
                <h2>Your projects</h2>
                {loading ? <Skeleton rows={2} height={88} /> : myProjects.length === 0 ? (
                  <div className="home-empty">
                    <p>You have no project yet. Start one, and its six phases appear here.</p>
                    <Button onClick={() => navigate('/student')}>Start a project</Button>
                  </div>
                ) : myProjects.map(project => (
                  <button key={project.id} type="button" className="home-project" onClick={() => navigate('/student')}>
                    <span className="home-project-head"><strong>{project.title}</strong><StatusChip status={project.status} /></span>
                    <PhaseTrack phases={project.phases} size="lg" />
                    <span className="home-project-next">{nextPhase(project) ? `Next: ${nextPhase(project).phaseName}` : 'All phases complete'}</span>
                  </button>
                ))}
              </section>
            ) : (
              <section>
                <h2>{user?.role === 'expert' ? 'Public projects' : 'All projects'}</h2>
                <dl className="figure-row">
                  {figures.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{loading ? '–' : value}</dd></div>)}
                </dl>
              </section>
            )}

            <section>
              <h2>Latest notifications</h2>
              {loading ? <Skeleton rows={2} /> : recentNotifs.length === 0 ? <p>Nothing new. Reviews, invitations and announcements will show up here.</p> : (
                <ul className="notif-preview-list">
                  {recentNotifs.map(n => (
                    <li key={n.id} className={`notif-preview-item${n.read ? '' : ' unread'}`}>
                      <span className="notif-title">{n.title}</span>
                      <span className="notif-msg">{n.message}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <nav className="quick-links" aria-label="Shortcuts">
            <h2>Go to</h2>
            {links.map(({ label, path, icon: Icon }) => (
              <button key={label} type="button" className="quick-link-btn" onClick={() => navigate(path)}>
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </div>
      </main>
    </DashboardLayout>
  )
}

export default HomeDashboard
