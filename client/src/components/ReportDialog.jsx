import { useState } from 'react'
import { api } from '../lib/api.js'
import Icon from './Icon.jsx'

// Used for reporting a message, a video or a person to the moderators.
export default function ReportDialog({ target, onClose }) {
  const [reason, setReason] = useState('')
  const [state, setState] = useState('idle') // idle | sending | done
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    setState('sending')
    setError('')
    try {
      await api.post('/reports', { targetType: target.type, targetId: target.id, reason })
      setState('done')
    } catch (err) {
      setError(err.message)
      setState('idle')
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Report" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn modal-close" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button>
        {state === 'done' ? (
          <>
            <h3>Thank you</h3>
            <p className="muted">Your report was sent to the moderators. You can also block the person so you no longer see their messages.</p>
            <button className="btn" onClick={onClose}>Close</button>
          </>
        ) : (
          <form onSubmit={submit}>
            <h3>Report this {target.type}</h3>
            <label className="label" htmlFor="reason">What is wrong?</label>
            <textarea id="reason" rows={4} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)}
              placeholder="Spam, harassment, harmful medical claims, anything that feels unsafe..." required />
            {error && <p className="error" role="alert">{error}</p>}
            <div className="row-end">
              <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
              <button className="btn" disabled={state === 'sending'}>{state === 'sending' ? 'Sending...' : 'Send report'}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
