import { lazy, Suspense, useRef, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../AuthContext.jsx'
import { countries } from '../lib/countries.js'
import { useEffect } from 'react'
import { api } from '../lib/api.js'
import { brand } from '../brand.js'

// Three.js is large, so it loads after the page text is already visible.
const HeroScene = lazy(() => import('../three/HeroScene.jsx'))

export default function AuthPage() {
  const { user, login, register } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [mode, setMode] = useState(params.get('mode') === 'login' ? 'login' : 'register')
  const [conditions, setConditions] = useState([])
  const [form, setForm] = useState({ username: '', password: '', country: '', conditionId: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const registeredRef = useRef(false)

  useEffect(() => { api.get('/conditions').then(setConditions).catch(() => {}) }, [])

  if (user) return <Navigate to={params.get('next') || '/groups'} replace state={{ welcome: registeredRef.current }} />

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (mode === 'login') await login(form.username, form.password)
      else { registeredRef.current = true; await register(form) }
      navigate(params.get('next') || '/groups', { replace: true, state: { welcome: mode === 'register' } })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="auth">
      <div className="auth-art">
        <Suspense fallback={null}><HeroScene nodeCount={34} /></Suspense>
        <div className="auth-art-copy">
          <h2>{mode === 'login' ? 'Welcome back' : `Welcome to ${brand.name}`}</h2>
          <p>{mode === 'login' ? 'We missed you. Your people are here.' : 'You belong here. Come as you are, share as much as you like, and be kind to yourself.'}</p>
        </div>
      </div>
      <form className="auth-card" onSubmit={submit}>
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'register'} onClick={() => setMode('register')}>Create account</button>
          <button type="button" role="tab" aria-selected={mode === 'login'} onClick={() => setMode('login')}>Log in</button>
        </div>

        <label className="label" htmlFor="username">Nickname</label>
        <input id="username" autoComplete="username" value={form.username} onChange={set('username')}
          placeholder="e.g. Sunrise92" minLength={3} maxLength={24} required />

        <label className="label" htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          value={form.password} onChange={set('password')} minLength={8} required />

        {mode === 'register' && (
          <>
            <label className="label" htmlFor="country">Country <span className="optional">(optional)</span></label>
            <select id="country" value={form.country} onChange={set('country')}>
              <option value="">Prefer not to say</option>
              {countries.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>

            <label className="label" htmlFor="condition">Your main condition <span className="optional">(optional)</span></label>
            <select id="condition" value={form.conditionId} onChange={set('conditionId')}>
              <option value="">I will choose later</option>
              {conditions.filter((c) => c.id !== 'all').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>

            <p className="hint">
              No email or real name needed. Because there is no email, we cannot reset a lost password, so keep it somewhere safe.
            </p>
          </>
        )}

        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-block" disabled={busy}>
          {busy ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Join the community'}
        </button>
      </form>
    </section>
  )
}
