import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useAuth } from '../AuthContext.jsx'
import { countries } from '../lib/countries.js'
import { startConversation } from '../lib/dm.js'
import { toneFor } from '../lib/tones.js'
import ReportDialog from '../components/ReportDialog.jsx'
import Icon from '../components/Icon.jsx'

// View somebody else's profile at /u/:id
export function PersonProfile() {
  const { id } = useParams()
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [p, setP] = useState(null)
  const [conditions, setConditions] = useState([])
  const [error, setError] = useState('')
  const [reporting, setReporting] = useState(false)

  useEffect(() => {
    if (!user) return
    api.get(`/users/${id}`).then(setP).catch((e) => setError(e.message))
    api.get('/conditions').then(setConditions).catch(() => {})
  }, [id, user])

  if (loading) return <div className="page"><p className="muted">Loading...</p></div>
  if (!user) return <Navigate to={`/join?next=/u/${id}`} replace />
  if (user.id === Number(id)) return <Navigate to="/profile" replace />
  if (error) return <div className="page page-narrow"><p className="error">{error}</p></div>
  if (!p) return <div className="page page-narrow"><p className="muted">Loading...</p></div>

  const cond = conditions.find((c) => c.id === p.conditionId)

  async function message() {
    try { navigate(`/messages/${await startConversation(p.id)}`) } catch (e) { setError(e.message) }
  }

  return (
    <div className="page page-narrow">
      <article className={`card profile-card ${toneFor(p.username)}`}>
        <span className={`avatar avatar-lg ${toneFor(p.username)}`}>{p.username.slice(0, 1).toUpperCase()}</span>
        <h1>{p.username}</h1>
        <p className="muted">{p.country || 'Somewhere in the world'}{cond && cond.id !== 'all' ? <> · <span className="tag">{cond.name}</span></> : null}</p>
        <p className="detail-text">{p.bio || 'This member has not written anything yet, but they are here, and that matters. 💜'}</p>
        <div className="detail-actions">
          <button className="btn" onClick={message}><Icon name="message" size={18} /> Send a message</button>
          <button className="btn btn-ghost" onClick={() => setReporting(true)}><Icon name="flag" size={16} /> Report</button>
        </div>
      </article>
      {reporting && <ReportDialog target={{ type: 'user', id: p.id }} onClose={() => setReporting(false)} />}
    </div>
  )
}

// Edit your own profile at /profile
export function MyProfile() {
  const { user, loading, setUser, logout } = useAuth()
  const navigate = useNavigate()
  const [conditions, setConditions] = useState([])
  const [form, setForm] = useState(null)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { api.get('/conditions').then(setConditions).catch(() => {}) }, [])
  useEffect(() => {
    if (user) setForm({ bio: user.bio || '', country: user.country || '', conditionId: user.conditionId || '' })
  }, [user])

  if (loading) return <div className="page"><p className="muted">Loading...</p></div>
  if (!user) return <Navigate to="/join?next=/profile" replace />
  if (!form) return null

  const set = (k) => (e) => { setSaved(false); setForm((f) => ({ ...f, [k]: e.target.value })) }

  async function save(e) {
    e.preventDefault()
    setError('')
    try {
      const { user: updated } = await api.put('/me', form)
      setUser(updated)
      setSaved(true)
    } catch (err) { setError(err.message) }
  }

  return (
    <div className="page page-narrow">
      <form className="card profile-card tone-0" onSubmit={save}>
        <span className="avatar avatar-lg tone-0">{user.username.slice(0, 1).toUpperCase()}</span>
        <h1>{user.username}</h1>
        <p className="muted">Only logged-in members can see your profile. Share as much or as little as feels right.</p>

        <label className="label" htmlFor="p-bio">About me</label>
        <textarea id="p-bio" rows={4} maxLength={300} value={form.bio} onChange={set('bio')}
          placeholder="A few words about you, what helps you, or what you hope to find here." />

        <label className="label" htmlFor="p-country">Country</label>
        <select id="p-country" value={form.country} onChange={set('country')}>
          <option value="">Prefer not to say</option>
          {countries.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>

        <label className="label" htmlFor="p-cond">Main condition</label>
        <select id="p-cond" value={form.conditionId} onChange={set('conditionId')}>
          <option value="">Prefer not to say</option>
          {conditions.filter((c) => c.id !== 'all').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>

        {error && <p className="error" role="alert">{error}</p>}
        {saved && <p className="success" role="status">Saved. Thank you for being part of this. 💜</p>}
        <div className="row-end">
          <button type="button" className="btn btn-ghost" onClick={() => { logout(); navigate('/') }}>Log out</button>
          <button className="btn">Save profile</button>
        </div>
        <p className="muted small center"><Link to="/messages">Go to my messages</Link></p>
      </form>
    </div>
  )
}
