import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useAuth } from '../AuthContext.jsx'
import Icon from '../components/Icon.jsx'
import TiltCard from '../components/TiltCard.jsx'
import CreateGroup from '../components/CreateGroup.jsx'
import { toneByIndex } from '../lib/tones.js'
import { fireConfetti } from '../lib/confetti.js'

const emoji = ['🌟', '🏆', '🙏', '☀️', '🎈', '💐']

export default function Celebrate() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [rooms, setRooms] = useState(null)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    api.get('/groups?kind=celebration').then(setRooms).catch((e) => setError(e.message))
  }, [user])

  async function join(r) {
    if (!user) return navigate(`/join?next=/celebrate/${r.id}`)
    try {
      await api.post(`/groups/${r.id}/join`)
      navigate(`/celebrate/${r.id}`)
    } catch (e) { setError(e.message) }
  }

  return (
    <div className="page">
      <section className="celebrate-hero">
        <h1>Celebration rooms 🎉</h1>
        <p>Living with a chronic condition takes strength every single day. Here, every win is welcome,
          big or small. Share it, and let the world cheer for you.</p>
        <div className="hero-actions center-actions">
          <button className="btn btn-sun" onClick={() => fireConfetti()}>🎊 Celebrate!</button>
          <button className="btn btn-outline-light" onClick={() => (user ? setCreating(true) : navigate('/join?next=/celebrate'))}>
            <Icon name="plus" size={18} /> Open a new room
          </button>
        </div>
      </section>

      {error && <p className="error" role="alert">{error}</p>}
      {!rooms && !error && <p className="muted">Loading rooms...</p>}

      <div className="card-grid">
        {rooms?.map((r, i) => (
          <TiltCard key={r.id} className={`card room-card ${toneByIndex(i + 1)}`}>
            <span className="room-emoji" aria-hidden="true">{emoji[i % emoji.length]}</span>
            <h3>{r.name}</h3>
            <p className="muted clamp">{r.description}</p>
            <div className="group-foot">
              <span className="muted"><Icon name="users" size={15} /> {r.memberCount.toLocaleString()} {r.memberCount === 1 ? 'member' : 'members'}{r.country ? ` · ${r.country}` : ''}</span>
              {r.joined
                ? <Link className="btn btn-small" to={`/celebrate/${r.id}`}>Enter room</Link>
                : <button className="btn btn-small" onClick={() => join(r)}>Join the party</button>}
            </div>
          </TiltCard>
        ))}
      </div>

      {creating && <CreateGroup kind="celebration" conditions={[]} onClose={() => setCreating(false)} onCreated={(id) => navigate(`/celebrate/${id}`)} />}
    </div>
  )
}
