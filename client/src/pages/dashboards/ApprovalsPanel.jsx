import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Button from '../../components/ui/Button'
import { adminAPI } from '../../services/api'
import { formatDateIST } from '../../utils/date'

/** Admin only: teacher and expert sign-ups that wait for a decision. */
const ApprovalsPanel = ({ hidden, onCount }) => {
  const [accounts, setAccounts] = useState(null)
  const [busy, setBusy] = useState(null)

  useEffect(() => {
    adminAPI.getApprovals()
      .then(({ data }) => setAccounts(data.accounts))
      .catch(() => { setAccounts([]); toast.error('Could not load the waiting accounts.') })
  }, [])

  useEffect(() => { onCount(accounts?.length || 0) }, [accounts, onCount])

  const decide = async (account, action) => {
    if (action === 'reject' && !window.confirm(`Reject ${account.username}? They will not be able to sign in.`)) return
    setBusy(account.id)
    try {
      const { data } = await adminAPI.decide(account.id, action)
      setAccounts(prev => prev.filter(a => a.id !== account.id))
      toast.success(data.message)
    } catch (error) {
      toast.error(error.response?.data?.message || 'That did not work. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="student-table-card" id="approvals" hidden={hidden}>
      <div className="section-header">
        <div>
          <h2>Account approvals</h2>
          <p>Teachers can read every project and experts every public one, so check who is asking.</p>
        </div>
      </div>
      {accounts === null ? (
        <p className="muted">Loading accounts…</p>
      ) : accounts.length === 0 ? (
        <p className="muted">Nobody is waiting. New teacher and expert sign-ups appear here.</p>
      ) : (
        <ul className="approval-list">
          {accounts.map(account => (
            <li key={account.id} className="approval-row">
              <div>
                <strong>{account.username}</strong>
                <span>{account.role}{account.branch ? ` · ${account.branch}` : ''} · {account.email}</span>
                <small>Asked on {formatDateIST(account.createdAt)}</small>
              </div>
              <div className="approval-actions">
                <Button size="sm" disabled={busy === account.id} onClick={() => decide(account, 'approve')} aria-label={`Approve ${account.username}`}>Approve</Button>
                <Button size="sm" variant="outline" disabled={busy === account.id} onClick={() => decide(account, 'reject')} aria-label={`Reject ${account.username}`}>Reject</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default ApprovalsPanel
