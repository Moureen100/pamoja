import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useAuth } from '../AuthContext.jsx'
import Icon from '../components/Icon.jsx'
import SeminarCard from '../components/SeminarCard.jsx'
import { fireConfetti } from '../lib/confetti.js'

const pad = (n) => String(n).padStart(2, '0')
const toLocalInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`

export default function Seminars() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const past = params.get('when') === 'past'
  const condition = params.get('condition') || ''

  const [conditions, setConditions] = useState([])
  const [events, setEvents] = useState(null)
  const [error, setError] = useState('')
  const [hosting, setHosting] = useState(false)
  const [note, setNote] = useState('')

  useEffect(() => { api.get('/conditions').then(setConditions).catch(() => {}) }, [])

  const load = () => {
    const qs = new URLSearchParams()
    if (past) qs.set('when', 'past')
    if (condition) qs.set('condition', condition)
    return api.get(`/events?${qs}`).then(setEvents).catch((e) => setError(e.message))
  }
  useEffect(() => { load() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [past, condition, user])

  const setParam = (k, v) => {
    const next = new URLSearchParams(params)
    v ? next.set(k, v) : next.delete(k)
    setParams(next, { replace: true })
  }

  async function rsvp(s) {
    if (!user) return navigate(`/join?next=/seminars/${s.id}`)
    try {
      const r = await api.post(`/events/${s.id}/rsvp`)
      setEvents((list) => list.map((x) => (x.id === s.id ? { ...x, going: r.going, attendeeCount: r.attendeeCount } : x)))
      if (r.going) { setNote("You're in! See you there 🎉 Your meeting link is on the seminar page."); fireConfetti({ count: 70, duration: 1800 }) }
      else setNote('')
    } catch (e) { setError(e.message) }
  }

  const condName = (id) => conditions.find((c) => c.id === id)?.name

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Online seminars</h1>
          <p className="muted">Free live talks from people who care. Join from anywhere, or host one to spread awareness.</p>
        </div>
        <button className="btn btn-coral" onClick={() => (user ? setHosting(true) : navigate('/join?next=/seminars'))}>
          <Icon name="plus" size={18} /> Host a seminar
        </button>
      </div>

      <div className="tabs tabs-wide" role="tablist">
        <button type="button" role="tab" aria-selected={!past} onClick={() => setParam('when', '')}>Upcoming</button>
        <button type="button" role="tab" aria-selected={past} onClick={() => setParam('when', 'past')}>Past</button>
      </div>

      <div className="filters filters-one">
        <select value={condition} onChange={(e) => setParam('condition', e.target.value)} aria-label="Condition">
          <option value="">All topics</option>
          {conditions.map((c) => <option key={c.id} value={c.id}>{c.id === 'all' ? 'General awareness (all conditions)' : c.name}</option>)}
        </select>
      </div>

      {note && <div className="welcome-banner" role="status"><div><strong>{note}</strong></div><button className="icon-btn" onClick={() => setNote('')} aria-label="Dismiss"><Icon name="x" size={18} /></button></div>}
      {error && <p className="error" role="alert">{error}</p>}
      {!events && !error && <p className="muted">Loading seminars...</p>}
      {events && events.length === 0 && (
        <p className="empty">{past ? 'No past seminars yet.' : 'No seminars are scheduled yet. Be the first to host one, your knowledge could change someone\'s day. 💜'}</p>
      )}

      <div className="card-grid">
        {events?.map((s) => <SeminarCard key={s.id} s={s} conditionName={condName(s.conditionId)} onRsvp={rsvp} />)}
      </div>

      {hosting && <HostDialog conditions={conditions} onClose={() => setHosting(false)} onCreated={(id) => navigate(`/seminars/${id}`)} />}
    </div>
  )
}

function HostDialog({ conditions, onClose, onCreated }) {
  const soon = new Date(Date.now() + 24 * 3600 * 1000)
  const [form, setForm] = useState({ title: '', description: '', conditionId: 'all', start: toLocalInput(soon), durationMin: 60, joinUrl: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { id } = await api.post('/events', {
        title: form.title,
        description: form.description,
        conditionId: form.conditionId,
        startsAt: new Date(form.start).toISOString(),
        durationMin: Number(form.durationMin),
        joinUrl: form.joinUrl,
      })
      fireConfetti()
      onCreated(id)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Host a seminar" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button>
        <h3>Host an online seminar</h3>
        <p className="hint">Thank you for sharing what you know. Talks about living well, treatment, nutrition, mental health or breaking myths are all welcome. Please do not promote unproven cures.</p>

        <label className="label" htmlFor="s-title">Title</label>
        <input id="s-title" value={form.title} onChange={set('title')} minLength={5} maxLength={120} required placeholder="e.g. Living well with diabetes: 5 daily habits" />

        <label className="label" htmlFor="s-desc">What will people learn?</label>
        <textarea id="s-desc" rows={3} value={form.description} onChange={set('description')} maxLength={2000} />

        <label className="label" htmlFor="s-cond">Topic</label>
        <select id="s-cond" value={form.conditionId} onChange={set('conditionId')}>
          {conditions.map((c) => <option key={c.id} value={c.id}>{c.id === 'all' ? 'General awareness (all conditions)' : c.name}</option>)}
        </select>

        <div className="two-col">
          <div>
            <label className="label" htmlFor="s-start">Starts (your local time)</label>
            <input id="s-start" type="datetime-local" value={form.start} min={toLocalInput(new Date())} onChange={set('start')} required />
          </div>
          <div>
            <label className="label" htmlFor="s-dur">Length</label>
            <select id="s-dur" value={form.durationMin} onChange={set('durationMin')}>
              {[30, 45, 60, 90, 120, 180].map((m) => <option key={m} value={m}>{m} minutes</option>)}
            </select>
          </div>
        </div>

        <label className="label" htmlFor="s-url">Meeting link <span className="optional">(optional)</span></label>
        <input id="s-url" type="url" value={form.joinUrl} onChange={set('joinUrl')} placeholder="Paste a Zoom, Google Meet or Teams link" />
        <p className="hint">Leave it empty and we create a free Jitsi Meet video room for you. Only people who say they are coming can see the link.</p>

        {error && <p className="error" role="alert">{error}</p>}
        <div className="row-end">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn" disabled={busy}>{busy ? 'Scheduling...' : 'Schedule seminar'}</button>
        </div>
      </form>
    </div>
  )
}
