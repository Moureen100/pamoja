import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, serverUrl, timeAgo } from '../lib/api.js'
import { useAuth } from '../AuthContext.jsx'
import Icon from '../components/Icon.jsx'
import ShareButton from '../components/ShareButton.jsx'
import ReportDialog from '../components/ReportDialog.jsx'

// One video on its own page, so it can be shared as a link anywhere (WhatsApp, Facebook, SMS).
export default function VideoPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [v, setV] = useState(null)
  const [error, setError] = useState('')
  const [reporting, setReporting] = useState(false)

  useEffect(() => { api.get(`/videos/${id}`).then(setV).catch((e) => setError(e.message)) }, [id, user])

  if (error) return <div className="page"><p className="error">{error}</p><Link to="/videos" className="btn btn-ghost">Back to videos</Link></div>
  if (!v) return <div className="page"><p className="muted">Loading...</p></div>

  async function like() {
    if (!user) return navigate(`/join?next=/videos/${id}`)
    try {
      const r = await api.post(`/videos/${id}/like`)
      setV((x) => ({ ...x, liked: r.liked, likes: r.likes }))
    } catch (e) { setError(e.message) }
  }

  return (
    <div className="page page-narrow">
      <Link to="/videos" className="back">&larr; All videos</Link>
      <article className="card video-detail">
        <video src={serverUrl(v.url)} controls playsInline preload="metadata" />
        <div className="video-body">
          <h1>{v.title}</h1>
          <p className="muted">Shared by {v.username}{v.country ? ` · ${v.country}` : ''} · {timeAgo(v.createdAt)}</p>
          {v.description && <p className="detail-text">{v.description}</p>}
          <div className="video-actions">
            <button className={`pill ${v.liked ? 'pill-on' : ''}`} onClick={like} aria-pressed={v.liked}><Icon name="thumb" size={16} filled={v.liked} /> {v.likes}</button>
            <ShareButton path={`/videos/${v.id}`} title={v.title} text={`Watch this awareness video: ${v.title}`} />
            {user?.id !== v.userId && (
              <button className="pill" onClick={() => (user ? setReporting(true) : navigate(`/join?next=/videos/${id}`))}><Icon name="flag" size={16} /> Report</button>
            )}
          </div>
        </div>
      </article>
      {reporting && <ReportDialog target={{ type: 'video', id: v.id }} onClose={() => setReporting(false)} />}
    </div>
  )
}
