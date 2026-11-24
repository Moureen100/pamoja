import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api, timeAgo } from '../lib/api.js'
import { useAuth } from '../AuthContext.jsx'
import Icon from '../components/Icon.jsx'
import ReportDialog from '../components/ReportDialog.jsx'
import { startConversation } from '../lib/dm.js'
import { fireConfetti } from '../lib/confetti.js'
import { randomCelebrationPrompt, randomEncouragement } from '../lib/encouragement.js'

const POLL_MS = 3000

export default function GroupChat() {
  const { id } = useParams()
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const [group, setGroup] = useState(null)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [reporting, setReporting] = useState(null)
  const [moreFor, setMoreFor] = useState(null)
  const [prompt] = useState(randomCelebrationPrompt)
  const [nudge] = useState(randomEncouragement)
  const lastId = useRef(0)
  const listRef = useRef(null)
  const stickToBottom = useRef(true)

  const celebration = group?.kind === 'celebration'
  const loadGroup = useCallback(() => api.get(`/groups/${id}`).then(setGroup), [id])

  useEffect(() => {
    if (!user) return
    setMessages([])
    lastId.current = 0
    loadGroup().catch((e) => setError(e.message))
  }, [user, id, loadGroup])

  // Poll for new messages; pauses while the tab is hidden.
  useEffect(() => {
    if (!user) return
    let stopped = false
    const tick = async () => {
      if (document.hidden) return
      try {
        const fresh = await api.get(`/groups/${id}/messages?after=${lastId.current}`)
        if (stopped || fresh.length === 0) return
        lastId.current = fresh[fresh.length - 1].id
        setMessages((prev) => [...prev, ...fresh])
      } catch (e) {
        if (e.status === 401) setError('Your session expired. Please log in again.')
      }
    }
    tick()
    const t = setInterval(tick, POLL_MS)
    return () => { stopped = true; clearInterval(t) }
  }, [user, id])

  useEffect(() => {
    const el = listRef.current
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight
  }, [messages])

  const onScroll = () => {
    const el = listRef.current
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
  }

  if (loading) return <div className="page"><p className="muted">Loading...</p></div>
  if (!user) return <Navigate to={`/join?next=${pathname}`} replace />

  async function send(e) {
    e.preventDefault()
    const text = draft.trim()
    if (!text || sending) return
    setSending(true)
    setError('')
    try {
      await api.post(`/groups/${id}/messages`, { text })
      setDraft('')
      stickToBottom.current = true
      if (celebration) fireConfetti({ count: 110 })
      const fresh = await api.get(`/groups/${id}/messages?after=${lastId.current}`)
      if (fresh.length) {
        lastId.current = fresh[fresh.length - 1].id
        setMessages((prev) => [...prev, ...fresh])
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  async function cheer(m) {
    try {
      const r = await api.post(`/messages/${m.id}/cheer`)
      setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, cheers: r.cheers, cheered: r.cheered } : x)))
      if (r.cheered && celebration) fireConfetti({ count: 50, duration: 1600 })
    } catch (e) { setError(e.message) }
  }

  async function messagePerson(m) {
    try { navigate(`/messages/${await startConversation(m.userId)}`) } catch (e) { setError(e.message) }
  }

  async function join() {
    try { await api.post(`/groups/${id}/join`); await loadGroup() } catch (e) { setError(e.message) }
  }

  async function leave() {
    await api.post(`/groups/${id}/leave`).catch(() => {})
    navigate(celebration ? '/celebrate' : '/groups')
  }

  async function block(m) {
    if (!window.confirm(`Block ${m.username}? You will no longer see their messages.`)) return
    try {
      await api.post(`/blocks/${m.userId}`)
      setMessages((prev) => prev.filter((x) => x.userId !== m.userId))
    } catch (e) { setError(e.message) }
  }

  if (error && !group) {
    return <div className="page"><p className="error">{error}</p><Link to="/groups" className="btn btn-ghost">Back to groups</Link></div>
  }

  return (
    <div className="page page-narrow page-chat">
      <Link to={celebration ? '/celebrate' : '/groups'} className="back">&larr; {celebration ? 'All celebration rooms' : 'All groups'}</Link>
      <div className={`chat ${celebration ? 'chat-celebrate' : ''}`}>
        <div className="chat-head">
          <div>
            <h1 className="chat-title">{celebration ? '🎉 ' : ''}{group?.name || '...'}</h1>
            <p className="muted">
              {group ? `${group.memberCount} ${group.memberCount === 1 ? 'member' : 'members'} · ${group.country || 'Worldwide'}` : ''}
            </p>
          </div>
          {group?.joined && <button className="btn btn-small btn-ghost" onClick={leave}>Leave</button>}
        </div>

        <div className="chat-list" ref={listRef} onScroll={onScroll} aria-live="polite">
          {messages.length === 0 && (
            <p className="empty">
              {celebration
                ? `${prompt} Be the first to share, and we will throw the confetti. 🎊`
                : `No messages yet. Say hello, you might be exactly who someone needed today. 💜`}
            </p>
          )}
          {messages.map((m) => {
            const mine = m.userId === user.id
            return (
              <div key={m.id} className={`msg ${mine ? 'msg-mine' : ''}`}>
                <p className="msg-meta">
                  {mine ? <strong>You</strong> : <Link to={`/u/${m.userId}`} className="msg-name">{m.username}</Link>}
                  {m.country && !mine ? ` · ${m.country}` : ''} · {timeAgo(m.createdAt)}
                </p>
                <div className="msg-bubble">{m.text}</div>
                <div className="msg-actions">
                  <button className={`cheer ${m.cheered ? 'cheer-on' : ''}`} onClick={() => cheer(m)} aria-pressed={m.cheered}>
                    <Icon name="heart" size={14} filled={m.cheered} /> {celebration ? 'Cheer' : 'Support'}{m.cheers > 0 ? ` · ${m.cheers}` : ''}
                  </button>
                  {!mine && (
                    <>
                      <button type="button" className="more-btn" aria-expanded={moreFor === m.id} onClick={() => setMoreFor(moreFor === m.id ? null : m.id)}>⋯ More</button>
                      <span className={`msg-extra ${moreFor === m.id ? 'open' : ''}`}>
                        <button onClick={() => messagePerson(m)}><Icon name="message" size={14} /> Message</button>
                        <button onClick={() => setReporting({ type: 'message', id: m.id })}><Icon name="flag" size={14} /> Report</button>
                        <button onClick={() => block(m)}><Icon name="ban" size={14} /> Block</button>
                      </span>
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {group && !group.joined ? (
          <div className="chat-join">
            <p>Join {celebration ? 'this room' : 'this group'} to take part. We would love to have you. 💜</p>
            <button className="btn" onClick={join}>{celebration ? 'Join the party' : 'Join group'}</button>
          </div>
        ) : (
          <form className="chat-form" onSubmit={send}>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={1000} aria-label="Message"
              placeholder={celebration ? 'Share your win or good news...' : 'Write a message (be kind, you are among friends)'} />
            <button className="btn" disabled={sending || !draft.trim()} aria-label="Send"><Icon name="send" size={18} /></button>
          </form>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        {!celebration && <p className="chat-nudge">💜 {nudge}</p>}
      </div>
      {reporting && <ReportDialog target={reporting} onClose={() => setReporting(null)} />}
    </div>
  )
}
