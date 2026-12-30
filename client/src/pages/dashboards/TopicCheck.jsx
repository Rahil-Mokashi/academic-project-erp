import { useEffect, useState } from 'react'
import { GitFork, Lightbulb } from 'lucide-react'
import Button from '../../components/ui/Button'
import { projectAPI } from '../../services/api'
import { useDebounce } from '../../utils/useDebounce'
import './TopicCheck.css'

export const SharedTerms = ({ terms }) => (
  <p className="shared-terms">Words in common: {terms.map((term, i) => <span key={term}>{i > 0 && ', '}<mark>{term}</mark></span>)}</p>
)

/** While a student types a new idea: what looks similar already. It never blocks. */
const TopicCheck = ({ title, description, onOpen }) => {
  const query = useDebounce(`${title.trim()}\n${description.trim().slice(0, 500)}`, 600)
  const [result, setResult] = useState(null)

  useEffect(() => {
    const [typedTitle, ...rest] = query.split('\n')
    if (typedTitle.length < 6) { setResult(null); return undefined }
    let current = true
    projectAPI.getSimilar({ title: typedTitle, description: rest.join(' ') })
      .then(({ data }) => { if (current) setResult(data) })
      .catch(() => { if (current) setResult(null) }) // a hint, so failing quietly is fine
    return () => { current = false }
  }, [query])

  const count = result ? result.matches.length + result.privateMatches : 0
  return (
    <div aria-live="polite">
      {count > 0 && (
        <aside className="topic-check">
          <h3><Lightbulb size={17} aria-hidden="true" /> Similar work exists here</h3>
          <p>You can still submit yours. Reading or continuing earlier work may save you time.</p>
          {result.matches.length > 0 && (
            <ul>
              {result.matches.map(match => (
                <li key={match.id}>
                  <div>
                    <strong>{match.title}</strong>
                    {match.sharedTerms.length > 0 ? <SharedTerms terms={match.sharedTerms} /> : <p className="shared-terms">The titles are spelled almost the same.</p>}
                  </div>
                  {match.canFork && <Button size="sm" variant="outline" icon={<GitFork size={14} />} onClick={() => onOpen(match.id)}>See it</Button>}
                </li>
              ))}
            </ul>
          )}
          {result.privateMatches > 0 && <p>{result.privateMatches === 1 ? 'A similar private project exists.' : `${result.privateMatches} similar private projects exist.`} Ask your mentor about it.</p>}
        </aside>
      )}
    </div>
  )
}

export default TopicCheck
