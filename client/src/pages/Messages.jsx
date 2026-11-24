import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { api, timeAgo } from '../lib/api.js'
import { useAuth } from '../AuthContext.jsx'
import Icon from '../components/Icon.jsx'
import ReportDialog from '../components/ReportDialog.jsx'
import { toneFor } from '../lib/tones.js'

const initial = (name = '?') => name.slice(0, 1).toUpperCase()

export default function Messages() {
  const { id } = useParams()
  const { user, loading } = useAuth()
  const [inbox, setInbox] = useState(null)

  const loadInbox = () => api.get('/dm').then(setInbox).catch(() => setInbox([]))
  useEffect(() => {
    if (!user) return
    loadInbox()
    const t = setInterval(() => !document.hidden && loadInbox(), 8000)
    return () => clearInterval(t)
  }, [user, id])

  if (loading) return <div className="page"><p className="muted">Loading...</p></div>
  if (!user) return <Navigate to="/join?next=/messages" replace />

  return (
    <div className={`page ${id ? 'page-conv' : ''}`}>
      <h1>Messages</h1>
      <div className={`dm-layout ${id ? 'dm-has-open' : ''}`}>
        <aside className="dm-list" aria-label="Conversations">
          {inbox === null && <p className="muted pad">Loading...</p>}
          {inbox && inbox.length === 0 && (
            <p className="empty">No private chats yet. Open a group, find someone you connect with and press <strong>Message</strong>. 💜</p>
          )}
          {inbox?.map((c) => (
            <Link key={c.id} to={`/messages/${c.id}`} className={`dm-item ${String(c.id) === id ? 'dm-item-active' : ''}`}>
              <span className={`avatar ${toneFor(c.otherName)}`}>{initial(c.otherName)}</span>
              <span className="dm-item-body">
                <strong>{c.otherName}</strong>
                {c.isRequest && <span className="tag tag-coral">Request</span>}
                <span className="muted small clip">{c.lastText || 'Say hello'}</span>
              </span>
              {c.unread > 0 && <span className="badge badge-inline">{c.unread}</span>}
            </Link>
          ))}
        </aside>
        <section className="dm-pane">
          {id ? <Conversation key={id} id={id} me={user} onChanged={loadInbox} /> : (
            <div className="dm-placeholder">
              <Icon name="message" size={40} />
              <p>Pick a conversation, or start one from a group chat.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function Conversation({ id, me, onChanged }) {
  const navigate = useNavigate()
  const [meta, setMeta] = useState(null)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [reporting, setReporting] = useState(false)
  const lastId = useRef(0)
  const listRef = useRef(null)

  const loadMeta = () => api.get(`/dm/${id}`).then(setMeta).catch((e) => setError(e.message))
  useEffect(() => { loadMeta() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id])

  useEffect(() => {
    let stopped = false
    const tick = async () => {
      if (document.hidden) return
      try {
        const fresh = await api.get(`/dm/${id}/messages?after=${lastId.current}`)
        if (stopped || fresh.length === 0) return
        lastId.current = fresh[fresh.length - 1].id
        setMessages((prev) => [...prev, ...fresh])
        loadMeta()
        onChanged()
      } catch { /* shown by loadMeta */ }
    }
    tick()
    const t = setInterval(tick, 3000)
    return () => { stopped = true; clearInterval(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages])

  async function send(e) {
    e.preventDefault()
    const text = draft.trim()
    if (!text || sending) return
    setSending(true)
    setError('')
    try {
      await api.post(`/dm/${id}/messages`, { text })
      setDraft('')
      const fresh = await api.get(`/dm/${id}/messages?after=${lastId.current}`)
      if (fresh.length) {
        lastId.current = fresh[fresh.length - 1].id
        setMessages((prev) => [...prev, ...fresh])
      }
      await loadMeta()
      onChanged()
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  async function accept() {
    try { await api.post(`/dm/${id}/accept`); await loadMeta(); onChanged() } catch (e) { setError(e.message) }
  }
  async function decline(block) {
    if (block && !window.confirm(`Block ${meta.other.username}? They will not be able to message you.`)) return
    try { await api.post(`/dm/${id}/decline`, { block }); onChanged(); navigate('/messages') } catch (e) { setError(e.message) }
  }
  async function blockPerson() {
    if (!window.confirm(`Block ${meta.other.username}? You will no longer see this conversation.`)) return
    try { await api.post(`/blocks/${meta.other.id}`); onChanged(); navigate('/messages') } catch (e) { setError(e.message) }
  }

  if (error && !meta) return <div className="dm-placeholder"><p className="error">{error}</p><Link to="/messages" className="btn btn-ghost">Back</Link></div>
  if (!meta) return <p className="muted pad">Loading...</p>

  const locked = meta.waitingForOther

  return (
    <div className="dm-convo">
      <div className="dm-head">
        <Link to="/messages" className="dm-back" aria-label="Back to conversations">&larr;</Link>
        <span className={`avatar ${toneFor(meta.other.username)}`}>{initial(meta.other.username)}</span>
        <div className="dm-who">
          <Link to={`/u/${meta.other.id}`} className="dm-name">{meta.other.username}</Link>
          <p className="muted small">{meta.other.country || 'Somewhere in the world'}</p>
        </div>
        <div className="dm-tools">
          <button className="icon-btn" onClick={() => setReporting(true)} title="Report" aria-label="Report"><Icon name="flag" size={18} /></button>
          <button className="icon-btn" onClick={blockPerson} title="Block" aria-label="Block"><Icon name="ban" size={18} /></button>
        </div>
      </div>

      {meta.isRequest && (
        <div className="request-bar" role="region" aria-label="Message request">
          <p><strong>{meta.other.username}</strong> would like to chat with you. You decide. Replying accepts the request.</p>
          <div className="row-end">
            <button className="btn btn-small btn-ghost" onClick={() => decline(false)}>Decline</button>
            <button className="btn btn-small btn-ghost" onClick={() => decline(true)}>Decline and block</button>
            <button className="btn btn-small" onClick={accept}>Accept</button>
          </div>
        </div>
      )}

      <div className="chat-list dm-messages" ref={listRef} aria-live="polite">
        {messages.length === 0 && <p className="empty">{meta.isRequest ? 'Waiting for you to accept.' : 'Say hello. A kind first message goes a long way. 💜'}</p>}
        {messages.map((m) => {
          const mine = m.senderId === me.id
          return (
            <div key={m.id} className={`msg ${mine ? 'msg-mine' : ''}`}>
              <p className="msg-meta">{mine ? 'You' : meta.other.username} · {timeAgo(m.createdAt)}</p>
              <div className="msg-bubble">{m.text}</div>
            </div>
          )
        })}
      </div>

      {locked ? (
        <p className="chat-join">Your message request was sent. You can keep chatting once {meta.other.username} accepts. 💜</p>
      ) : (
        <form className="chat-form" onSubmit={send}>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={1000} aria-label="Message"
            placeholder={meta.status === 'pending' && !meta.isRequest ? 'Write a kind first message' : 'Write a message'} />
          <button className="btn" disabled={sending || !draft.trim()} aria-label="Send"><Icon name="send" size={18} /></button>
        </form>
      )}
      {error && <p className="error pad" role="alert">{error}</p>}
      {reporting && <ReportDialog target={{ type: 'user', id: meta.other.id }} onClose={() => setReporting(false)} />}
    </div>
  )
}
