import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, downloadIcs, formatWhen, myTimeZone, roomIsOpen, startsIn } from '../lib/api.js'
import { useAuth } from '../AuthContext.jsx'
import Icon from '../components/Icon.jsx'
import ShareButton from '../components/ShareButton.jsx'
import ReportDialog from '../components/ReportDialog.jsx'
import { fireConfetti } from '../lib/confetti.js'
import { toneFor } from '../lib/tones.js'

export default function SeminarPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [s, setS] = useState(null)
  const [conditions, setConditions] = useState([])
  const [error, setError] = useState('')
  const [reporting, setReporting] = useState(false)
  const [, tick] = useState(0)

  const load = () => api.get(`/events/${id}`).then(setS).catch((e) => setError(e.message))
  useEffect(() => { load() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id, user])
  useEffect(() => { api.get('/conditions').then(setConditions).catch(() => {}) }, [])
  // Refresh the countdown and the join button every 30 seconds.
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(t) }, [])

  if (error) return <div className="page"><p className="error">{error}</p><Link to="/seminars" className="btn btn-ghost">Back to seminars</Link></div>
  if (!s) return <div className="page"><p className="muted">Loading...</p></div>

  const status = startsIn(s.startsAt, s.durationMin)
  const ended = status === 'Ended'
  const open = roomIsOpen(s.startsAt, s.durationMin)
  const topic = conditions.find((c) => c.id === s.conditionId)?.name

  async function rsvp() {
    if (!user) return navigate(`/join?next=/seminars/${s.id}`)
    try {
      const r = await api.post(`/events/${s.id}/rsvp`)
      if (r.going) fireConfetti({ count: 80, duration: 1800 })
      await load()
    } catch (e) { setError(e.message) }
  }

  async function remove() {
    if (!window.confirm('Cancel and delete this seminar?')) return
    try { await api.del(`/events/${s.id}`); navigate('/seminars') } catch (e) { setError(e.message) }
  }

  return (
    <div className="page page-narrow">
      <Link to="/seminars" className="back">&larr; All seminars</Link>
      <article className={`card seminar-detail ${toneFor(s.conditionId)}`}>
        <span className="date-badge"><Icon name="calendar" size={14} /> {formatWhen(s.startsAt)}</span>
        <h1>{s.title}</h1>
        <p className="muted">
          Hosted by <Link to={`/u/${s.hostId}`}>{s.hostName}</Link>{s.hostCountry ? ` · ${s.hostCountry}` : ''} · {s.durationMin} minutes
          {topic && s.conditionId !== 'all' ? <> · <span className="tag">{topic}</span></> : null}
        </p>
        <p className="status-line"><Icon name="clock" size={16} /> <strong>{status}</strong> · {s.attendeeCount} {s.attendeeCount === 1 ? 'person is' : 'people are'} going</p>
        {myTimeZone() && <p className="muted small">Times shown in your time zone ({myTimeZone()}).</p>}

        {s.description && <p className="detail-text">{s.description}</p>}

        {!ended && (
          <div className="detail-actions">
            {s.going || s.isHost ? (
              <>
                {open && s.joinUrl ? (
                  <a className="btn btn-sun-dark" href={s.joinUrl} target="_blank" rel="noopener noreferrer">
                    <Icon name="video" size={18} /> Join the seminar now
                  </a>
                ) : (
                  <button className="btn" disabled><Icon name="clock" size={18} /> Room opens 15 minutes before the start</button>
                )}
                {!s.isHost && <button className="btn btn-ghost" onClick={rsvp}>Cancel my spot</button>}
              </>
            ) : (
              <button className="btn" onClick={rsvp}>I will attend 🎉</button>
            )}
            <button className="btn btn-ghost" onClick={() => downloadIcs(s)}><Icon name="calendar" size={16} /> Add to my calendar</button>
          </div>
        )}
        {ended && <p className="empty">This seminar has ended. Thank you to everyone who joined. 💜</p>}

        <div className="detail-share">
          <p className="label">Help spread awareness: invite someone who could use this</p>
          <ShareButton path={`/seminars/${s.id}`} title={s.title} text={`Join this free online seminar: ${s.title}`} />
        </div>

        <div className="detail-foot">
          {s.isHost
            ? <button className="pill" onClick={remove}><Icon name="trash" size={16} /> Cancel seminar</button>
            : <button className="pill" onClick={() => (user ? setReporting(true) : navigate(`/join?next=/seminars/${s.id}`))}><Icon name="flag" size={16} /> Report</button>}
        </div>
      </article>
      {reporting && <ReportDialog target={{ type: 'event', id: s.id }} onClose={() => setReporting(false)} />}
    </div>
  )
}
