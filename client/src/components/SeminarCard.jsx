import { Link } from 'react-router-dom'
import Icon from './Icon.jsx'
import TiltCard from './TiltCard.jsx'
import { formatWhen, startsIn } from '../lib/api.js'
import { toneFor } from '../lib/tones.js'

export default function SeminarCard({ s, conditionName, onRsvp }) {
  const status = startsIn(s.startsAt, s.durationMin)
  const over = status === 'Ended'
  return (
    <TiltCard className={`card seminar-card ${toneFor(s.conditionId)}`}>
      <span className="date-badge"><Icon name="calendar" size={14} /> {formatWhen(s.startsAt)}</span>
      <h3><Link to={`/seminars/${s.id}`} className="plain-link">{s.title}</Link></h3>
      {s.description && <p className="muted clamp">{s.description}</p>}
      <p className="muted small">
        Hosted by {s.hostName}{s.hostCountry ? ` · ${s.hostCountry}` : ''} · {s.durationMin} min
        {conditionName && s.conditionId !== 'all' ? <> · <span className="tag">{conditionName}</span></> : null}
      </p>
      <div className="group-foot">
        <span className="muted small"><Icon name="users" size={15} /> {s.attendeeCount} going · <strong>{status}</strong></span>
        {!over && onRsvp && (
          <button className={`btn btn-small ${s.going ? 'btn-ghost' : ''}`} onClick={() => onRsvp(s)}>
            {s.going ? 'You are going ✓' : 'I will attend'}
          </button>
        )}
      </div>
    </TiltCard>
  )
}
