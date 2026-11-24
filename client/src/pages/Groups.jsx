import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useAuth } from '../AuthContext.jsx'
import Icon from '../components/Icon.jsx'
import TiltCard from '../components/TiltCard.jsx'
import CreateGroup from '../components/CreateGroup.jsx'
import { countries } from '../lib/countries.js'
import { toneFor } from '../lib/tones.js'
import { dailyEncouragement } from '../lib/encouragement.js'
import { brand } from '../brand.js'

export default function Groups() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const condition = params.get('condition') || ''
  const scope = params.get('scope') || ''
  const q = params.get('q') || ''

  const [conditions, setConditions] = useState([])
  const [groups, setGroups] = useState(null)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [welcome, setWelcome] = useState(!!location.state?.welcome)

  useEffect(() => { api.get('/conditions').then(setConditions).catch(() => {}) }, [])

  useEffect(() => {
    const qs = new URLSearchParams({ kind: 'support' })
    if (condition) qs.set('condition', condition)
    if (scope) qs.set('country', scope)
    if (q) qs.set('q', q)
    const t = setTimeout(() => {
      api.get(`/groups?${qs}`).then(setGroups).catch((e) => setError(e.message))
    }, q ? 250 : 0)
    return () => clearTimeout(t)
  }, [condition, scope, q, user])

  const setParam = (k) => (e) => {
    const next = new URLSearchParams(params)
    e.target.value ? next.set(k, e.target.value) : next.delete(k)
    setParams(next, { replace: true })
  }

  const condOf = (id) => conditions.find((c) => c.id === id)

  async function join(g) {
    if (!user) return navigate(`/join?next=/groups/${g.id}`)
    try {
      await api.post(`/groups/${g.id}/join`)
      navigate(`/groups/${g.id}`)
    } catch (e) { setError(e.message) }
  }

  return (
    <div className="page">
      {welcome && user && (
        <div className="welcome-banner" role="status">
          <div>
            <strong>Welcome to {brand.name}, {user.username}! 🎉</strong>
            <p>You found your people. Pick a group below, say hello, and remember: you belong here.</p>
          </div>
          <button className="icon-btn" onClick={() => setWelcome(false)} aria-label="Dismiss"><Icon name="x" size={18} /></button>
        </div>
      )}

      <div className="page-head">
        <div>
          <h1>Support groups</h1>
          <p className="muted">Pick a group and say hello. Someone here understands.</p>
        </div>
        <button className="btn" onClick={() => (user ? setCreating(true) : navigate('/join?next=/groups'))}>
          <Icon name="plus" size={18} /> New group
        </button>
      </div>

      <p className="daily"><Icon name="sparkle" size={18} /> {dailyEncouragement()}</p>

      <div className="filters">
        <input type="search" placeholder="Search groups" value={q} onChange={setParam('q')} aria-label="Search groups" />
        <select value={condition} onChange={setParam('condition')} aria-label="Condition">
          <option value="">All conditions</option>
          {conditions.filter((c) => c.id !== 'all').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={scope} onChange={setParam('scope')} aria-label="Region">
          <option value="">Everywhere</option>
          <option value="worldwide">Worldwide groups</option>
          {countries.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {!groups && !error && <p className="muted">Loading groups...</p>}
      {groups && groups.length === 0 && <p className="empty">No groups match yet. Be the first to start one. 💜</p>}

      <div className="card-grid">
        {groups?.map((g) => {
          const c = condOf(g.conditionId)
          return (
            <TiltCard key={g.id} className={`card group-card ${toneFor(g.conditionId)}`}>
              <div className="group-top">
                <span className="feature-icon"><Icon name={c?.icon || 'users'} /></span>
                <span className="tag">{g.country || 'Worldwide'}</span>
              </div>
              <h3>{g.name}</h3>
              <p className="muted clamp">{g.description}</p>
              <div className="group-foot">
                <span className="muted"><Icon name="users" size={15} /> {g.memberCount.toLocaleString()} {g.memberCount === 1 ? 'member' : 'members'}</span>
                {g.joined
                  ? <Link className="btn btn-small" to={`/groups/${g.id}`}>Open chat</Link>
                  : <button className="btn btn-small" onClick={() => join(g)}>Join</button>}
              </div>
            </TiltCard>
          )
        })}
      </div>

      {creating && <CreateGroup kind="support" conditions={conditions} onClose={() => setCreating(false)} onCreated={(id) => navigate(`/groups/${id}`)} />}
    </div>
  )
}
