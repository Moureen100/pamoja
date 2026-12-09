import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api, serverUrl, uploadVideo, timeAgo } from '../lib/api.js'
import { useAuth } from '../AuthContext.jsx'
import Icon from '../components/Icon.jsx'
import ReportDialog from '../components/ReportDialog.jsx'
import ShareButton from '../components/ShareButton.jsx'
import { toneFor } from '../lib/tones.js'
import { Link } from 'react-router-dom'

const MAX_MB = 100

export default function Videos() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const condition = params.get('condition') || ''
  const q = params.get('q') || ''

  const [conditions, setConditions] = useState([])
  const [videos, setVideos] = useState(null)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [reporting, setReporting] = useState(null)

  useEffect(() => { api.get('/conditions').then(setConditions).catch(() => {}) }, [])

  const load = () => {
    const qs = new URLSearchParams()
    if (condition) qs.set('condition', condition)
    if (q) qs.set('q', q)
    return api.get(`/videos?${qs}`).then(setVideos).catch((e) => setError(e.message))
  }

  useEffect(() => {
    const t = setTimeout(load, q ? 250 : 0)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [condition, q, user])

  const setParam = (k) => (e) => {
    const next = new URLSearchParams(params)
    e.target.value ? next.set(k, e.target.value) : next.delete(k)
    setParams(next, { replace: true })
  }

  const requireLogin = (fn) => (...a) => (user ? fn(...a) : navigate('/join?next=/videos'))

  const like = requireLogin(async (v) => {
    try {
      const r = await api.post(`/videos/${v.id}/like`)
      setVideos((list) => list.map((x) => (x.id === v.id ? { ...x, liked: r.liked, likes: r.likes } : x)))
    } catch (e) { setError(e.message) }
  })

  async function remove(v) {
    if (!window.confirm('Delete this video? This cannot be undone.')) return
    try {
      await api.del(`/videos/${v.id}`)
      setVideos((list) => list.filter((x) => x.id !== v.id))
    } catch (e) { setError(e.message) }
  }

  const condLabel = (id) => conditions.find((c) => c.id === id)?.name

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Awareness videos</h1>
          <p className="muted">Real stories and tips from people living with chronic conditions. Watch, share and help awareness grow. 🌍</p>
        </div>
        <button className="btn" onClick={requireLogin(() => setUploading(true))}>
          <Icon name="upload" size={18} /> Upload a video
        </button>
      </div>

      <div className="filters">
        <input type="search" placeholder="Search videos" value={q} onChange={setParam('q')} aria-label="Search videos" />
        <select value={condition} onChange={setParam('condition')} aria-label="Condition">
          <option value="">All conditions</option>
          {conditions.filter((c) => c.id !== 'all').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {!videos && !error && <p className="muted">Loading videos...</p>}
      {videos && videos.length === 0 && <p className="empty">No videos yet. Share the first one, your story could be exactly what someone needs. 💜</p>}

      <div className="card-grid">
        {videos?.map((v) => (
          <article key={v.id} className={`card video-card ${toneFor(v.conditionId || 'all')}`}>
            <video src={serverUrl(v.url)} controls preload="metadata" playsInline />
            <div className="video-body">
              <h3><Link to={`/videos/${v.id}`} className="plain-link">{v.title}</Link></h3>
              {v.description && <p className="muted clamp">{v.description}</p>}
              <p className="muted small">
                {v.username}{v.country ? ` · ${v.country}` : ''} · {timeAgo(v.createdAt)}
                {condLabel(v.conditionId) && <> · <span className="tag">{condLabel(v.conditionId)}</span></>}
              </p>
              <div className="video-actions">
                <ShareButton path={`/videos/${v.id}`} title={v.title} text={`Watch this awareness video: ${v.title}`} />
                <button className={`pill ${v.liked ? 'pill-on' : ''}`} onClick={() => like(v)} aria-pressed={v.liked}>
                  <Icon name="thumb" size={16} filled={v.liked} /> {v.likes}
                </button>
                {user?.id === v.userId ? (
                  <button className="pill" onClick={() => remove(v)}><Icon name="trash" size={16} /> Delete</button>
                ) : (
                  <button className="pill" onClick={requireLogin(() => setReporting({ type: 'video', id: v.id }))}>
                    <Icon name="flag" size={16} /> Report
                  </button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      {uploading && (
        <UploadDialog conditions={conditions} onClose={() => setUploading(false)} onDone={() => { setUploading(false); load() }} />
      )}
      {reporting && <ReportDialog target={reporting} onClose={() => setReporting(null)} />}
    </div>
  )
}

function UploadDialog({ conditions, onClose, onDone }) {
  const fileRef = useRef(null)
  const [form, setForm] = useState({ title: '', description: '', conditionId: '' })
  const [file, setFile] = useState(null)
  const [progress, setProgress] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  function pick(e) {
    const f = e.target.files[0]
    setError('')
    if (!f) return setFile(null)
    if (f.size > MAX_MB * 1024 * 1024) {
      setFile(null)
      return setError(`That video is ${(f.size / 1048576).toFixed(0)} MB. The limit is ${MAX_MB} MB.`)
    }
    setFile(f)
  }

  async function submit(e) {
    e.preventDefault()
    if (!file) return setError('Choose a video first')
    const fd = new FormData()
    fd.append('title', form.title)
    fd.append('description', form.description)
    if (form.conditionId) fd.append('conditionId', form.conditionId)
    fd.append('video', file)
    setBusy(true)
    setError('')
    try {
      await uploadVideo(fd, setProgress)
      onDone()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Upload a video" onClick={busy ? undefined : onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <button type="button" className="icon-btn modal-close" onClick={onClose} disabled={busy} aria-label="Close"><Icon name="x" size={18} /></button>
        <h3>Upload an awareness video</h3>
        <p className="hint">
          Share your story, everyday tips or facts about a condition. Please do not give personal medical
          advice to others, promote unproven cures, or show graphic content.
        </p>

        <label className="label" htmlFor="v-file">Video file <span className="optional">(MP4, WebM or MOV, up to {MAX_MB} MB)</span></label>
        <input id="v-file" ref={fileRef} type="file" accept="video/mp4,video/webm,video/quicktime" onChange={pick} required />

        <label className="label" htmlFor="v-title">Title</label>
        <input id="v-title" value={form.title} onChange={set('title')} maxLength={100} required />

        <label className="label" htmlFor="v-desc">Description</label>
        <textarea id="v-desc" rows={3} value={form.description} onChange={set('description')} maxLength={1000} />

        <label className="label" htmlFor="v-cond">Condition <span className="optional">(optional)</span></label>
        <select id="v-cond" value={form.conditionId} onChange={set('conditionId')}>
          <option value="">General awareness</option>
          {conditions.filter((c) => c.id !== 'all').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>

        {busy && (
          <div className="progress" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div style={{ width: `${progress}%` }} />
          </div>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row-end">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn" disabled={busy}>{busy ? `Uploading ${progress}%` : 'Upload'}</button>
        </div>
      </form>
    </div>
  )
}
