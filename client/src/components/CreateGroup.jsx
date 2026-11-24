import { useState } from 'react'
import { api } from '../lib/api.js'
import { countries } from '../lib/countries.js'
import Icon from './Icon.jsx'

// Shared by the Groups page (kind="support") and the Celebrate page (kind="celebration").
export default function CreateGroup({ kind = 'support', conditions, onClose, onCreated }) {
  const celebration = kind === 'celebration'
  const [form, setForm] = useState({ conditionId: '', name: '', description: '', country: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const { id } = await api.post('/groups', { ...form, kind })
      onCreated(id)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={celebration ? 'New celebration room' : 'New group'} onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button>
        <h3>{celebration ? 'Open a celebration room' : 'Start a new group'}</h3>
        <p className="hint">{celebration ? 'A happy space for wins, milestones and good news.' : 'A new group is a new home for someone. Thank you for building it.'}</p>

        {!celebration && (
          <>
            <label className="label" htmlFor="g-cond">Condition</label>
            <select id="g-cond" value={form.conditionId} onChange={set('conditionId')} required>
              <option value="">Choose one</option>
              {conditions.filter((c) => c.id !== 'all').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </>
        )}
        <label className="label" htmlFor="g-name">{celebration ? 'Room name' : 'Group name'}</label>
        <input id="g-name" value={form.name} onChange={set('name')} maxLength={60} required
          placeholder={celebration ? 'e.g. Uganda Victory Room' : 'e.g. Diabetes moms in Kampala'} />
        <label className="label" htmlFor="g-desc">What is it for?</label>
        <textarea id="g-desc" rows={3} value={form.description} onChange={set('description')} maxLength={300} />
        <label className="label" htmlFor="g-country">Country <span className="optional">(leave empty for worldwide)</span></label>
        <select id="g-country" value={form.country} onChange={set('country')}>
          <option value="">Worldwide</option>
          {countries.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row-end">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn" disabled={busy}>{busy ? 'Creating...' : 'Create'}</button>
        </div>
      </form>
    </div>
  )
}
