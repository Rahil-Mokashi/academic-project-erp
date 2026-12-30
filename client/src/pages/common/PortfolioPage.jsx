import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { User, Folder, CheckCircle, ArrowLeft } from 'lucide-react'
import { passportAPI, portfolioAPI } from '../../services/api'
import DashboardLayout from '../../components/layout/DashboardLayout'
import Button from '../../components/ui/Button'
import PhaseTrack from '../../components/ui/PhaseTrack'
import SkillEvidence from '../../components/ui/SkillEvidence'
import StatusChip from '../../components/ui/StatusChip'
import { useAuth } from '../../context/AuthContext'
import toast from 'react-hot-toast'

const PortfolioPage = () => {
    const { userId } = useParams()
    const navigate = useNavigate()
    const { logout } = useAuth()
    const [portfolio, setPortfolio] = useState(null)
    const [loading, setLoading] = useState(true)
    const [skills, setSkills] = useState([])

    useEffect(() => {
        const fetchPortfolio = async () => {
            try {
                const { data } = await portfolioAPI.get(userId)
                setPortfolio(data.portfolio)
            } catch {
                toast.error('Failed to load portfolio')
            } finally {
                setLoading(false)
            }
        }
        fetchPortfolio()
        passportAPI.get(userId).then(({ data }) => setSkills(data.passport.skills)).catch(() => {})
    }, [userId])

    const handleLogout = async () => {
        await logout()
        navigate('/')
    }

    if (loading) {
        return (
            <DashboardLayout onLogout={handleLogout}>
                <main className="page-content">
                    <p style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>Loading portfolio...</p>
                </main>
            </DashboardLayout>
        )
    }

    if (!portfolio) {
        return (
            <DashboardLayout onLogout={handleLogout}>
                <main className="page-content">
                    <p style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>Portfolio not found.</p>
                </main>
            </DashboardLayout>
        )
    }

    const { user, projects, stats } = portfolio

    return (
        <DashboardLayout onLogout={handleLogout}>
            <main className="page-content">
                <div style={{ maxWidth: '900px', margin: '0 auto' }}>
                    <Button variant="ghost" size="sm" icon={<ArrowLeft size={14} />} onClick={() => navigate(-1)} style={{ marginBottom: '16px' }}>
                        Back
                    </Button>

                    {/* Profile Header */}
                    <div style={{ background: 'var(--bg-secondary)', borderRadius: '16px', padding: '32px', marginBottom: '24px', display: 'flex', gap: '24px', alignItems: 'center', border: '1px solid var(--border-subtle)' }}>
                        <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: 'var(--accent-solid)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', fontWeight: 700, flexShrink: 0 }}>
                            {(user.username || '?')[0].toUpperCase()}
                        </div>
                        <div>
                            <h1 style={{ margin: '0 0 4px' }}>{user.username}</h1>
                            <p style={{ color: 'var(--text-muted)', margin: '0 0 8px' }}>
                                {user.branch} · {user.year || 'N/A'}
                            </p>
                            {user.bio && <p style={{ margin: 0 }}>{user.bio}</p>}
                        </div>
                    </div>

                    {/* Stats */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '24px' }}>
                        {[
                            { label: 'Projects', value: stats.totalProjects, icon: Folder },
                            { label: 'Phases Done', value: stats.completedPhases, icon: CheckCircle },
                            { label: 'Total Phases', value: stats.totalPhases, icon: User },
                        ].map(s => (
                            <div key={s.label} style={{ padding: '16px', background: 'var(--bg-secondary)', borderRadius: '12px', textAlign: 'center', border: '1px solid var(--border-subtle)' }}>
                                <s.icon size={20} style={{ color: 'var(--accent-text)', marginBottom: '4px' }} />
                                <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', margin: '0' }}>{s.label}</p>
                                <strong style={{ fontSize: '1.5rem' }}>{s.value}</strong>
                            </div>
                        ))}
                    </div>

                    {skills.length > 0 && (
                        <section style={{ marginBottom: '24px' }}>
                            <h2 style={{ marginBottom: '12px' }}>Skills</h2>
                            <SkillEvidence skills={skills} openFirst={false} />
                        </section>
                    )}

                    {/* Projects */}
                    <h2 style={{ marginBottom: '16px' }}>Projects</h2>
                    {projects.length === 0 ? (
                        <p style={{ color: 'var(--text-muted)' }}>No public projects to display.</p>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            {projects.map(project => {
                                return (
                                    <div key={project.id} style={{ background: 'var(--bg-secondary)', borderRadius: '12px', padding: '20px', border: '1px solid var(--border-subtle)' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                            <div>
                                                <h3 style={{ margin: '0 0 4px' }}>{project.title}</h3>
                                                <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', margin: '0 0 8px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                    <span>{project.uniqueProjectId}</span>
                                                    <span>·</span>
                                                    <StatusChip status={project.status} />
                                                    {project.sponsoredBy && (
                                                        <span style={{ padding: '2px 8px', background: 'rgba(255, 193, 7, 0.15)', color: 'var(--warning-ink)', border: '1px solid rgba(255, 193, 7, 0.3)', borderRadius: '12px', fontSize: '0.75rem', fontWeight: 600 }}>
                                                            Sponsor: {project.sponsoredBy}
                                                        </span>
                                                    )}
                                                </p>
                                            </div>
                                        </div>
                                        <p style={{ margin: '0 0 12px' }}>{project.description?.substring(0, 200)}</p>
                                        {(project.domainTags || []).length > 0 && (
                                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
                                                {project.domainTags.map((tag, i) => (
                                                    <span key={i} style={{ padding: '2px 10px', background: 'var(--accent-subtle)', borderRadius: '20px', fontSize: '0.8125rem' }}>{tag}</span>
                                                ))}
                                            </div>
                                        )}
                                        <PhaseTrack phases={project.phases || []} />
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>
            </main>
        </DashboardLayout>
    )
}

export default PortfolioPage
