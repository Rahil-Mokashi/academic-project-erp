import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import toast from 'react-hot-toast'
import Button from '../../components/ui/Button'
import Skeleton from '../../components/ui/Skeleton'
import { announcementAPI } from '../../services/api'
import { formatDateIST } from '../../utils/date'

/** Branch announcements. With canPost it also shows the form for teachers and admins. */
const AnnouncementsPanel = ({ branch, canPost = false }) => {
  const [items, setItems] = useState(null)
  const [form, setForm] = useState({ title: '', content: '' })
  const [posting, setPosting] = useState(false)

  useEffect(() => {
    setItems(null)
    announcementAPI.getAll(canPost ? { branch } : {})
      .then(({ data }) => setItems(data.announcements))
      .catch(() => { setItems([]); toast.error('Could not load announcements.') })
  }, [branch, canPost])

  const submit = async (event) => {
    event.preventDefault()
    setPosting(true)
    try {
      const { data } = await announcementAPI.create({ ...form, branch })
      setItems(prev => [data.announcement, ...(prev || [])])
      setForm({ title: '', content: '' })
      toast.success(data.message)
    } catch (error) {
      toast.error(error.response?.data?.message || 'The announcement was not posted.')
    } finally {
      setPosting(false)
    }
  }

  return (
    <div className="announcements-panel" id="announcements">
      <div className="section-header">
        <div>
          <h2>Announcements</h2>
          <p>{canPost ? `Every ${branch} student sees these and gets a notification` : 'From your teachers, to everyone in your branch'}</p>
        </div>
      </div>
      {canPost && (
        <form className="announcement-form" onSubmit={submit}>
          <input type="text" aria-label="Announcement title" placeholder="Title" required minLength={3} maxLength={255} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
          <textarea rows="3" aria-label="Announcement message" placeholder="Message" required minLength={3} maxLength={2000} value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))} />
          <Button size="sm" type="submit" icon={<Plus size={16} />} loading={posting}>Post to {branch}</Button>
        </form>
      )}
      {items === null ? <Skeleton rows={2} /> : items.length === 0 ? (
        <p className="muted">Nothing announced yet.</p>
      ) : (
        <div className="announcement-list">
          {items.map(item => (
            <article key={item.id} className="announcement-card">
              <h3>{item.title}</h3>
              <p>{item.content}</p>
              <small>{item.authorName ? `${item.authorName} · ` : ''}{formatDateIST(item.createdAt, { time: true })}</small>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

export default AnnouncementsPanel
