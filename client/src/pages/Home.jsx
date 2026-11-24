import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import TiltCard from '../components/TiltCard.jsx'
import Icon from '../components/Icon.jsx'
import { api, formatWhen, startsIn } from '../lib/api.js'
import { toneFor } from '../lib/tones.js'
import { dailyEncouragement, encouragements } from '../lib/encouragement.js'
import { fireConfetti } from '../lib/confetti.js'
import SmilingFaces from '../components/SmilingFaces.jsx'
import { brand } from '../brand.js'
import { useAuth } from '../AuthContext.jsx'

// Three.js is large, so it loads after the page text is already visible.
const HeroScene = lazy(() => import('../three/HeroScene.jsx'))

const ways = [
  { to: '/groups', icon: 'users', tone: 'tone-0', title: 'Support groups', body: 'Join a room for your condition and talk with people who truly understand.' },
  { to: '/messages', icon: 'message', tone: 'tone-1', title: 'Talk one-to-one', body: 'Found someone you connect with? Send a private message and become friends.' },
  { to: '/celebrate', icon: 'sparkle', tone: 'tone-2', title: 'Celebrate together', body: 'Every win counts. Share good news in our celebration rooms and get cheered on.' },
  { to: '/seminars', icon: 'calendar', tone: 'tone-3', title: 'Online seminars', body: 'Attend live talks from anywhere, or host your own to spread awareness.' },
  { to: '/videos', icon: 'video', tone: 'tone-4', title: 'Awareness videos', body: 'Watch and share real stories and tips. Upload yours to help others.' },
  { to: '/join', icon: 'lock', tone: 'tone-5', title: 'Private and safe', body: 'No real name, email or photo needed. Report or block anyone, anytime.' },
]

export default function Home() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [conditions, setConditions] = useState([])
  const [seminars, setSeminars] = useState([])

  useEffect(() => {
    api.get('/stats').then(setStats).catch(() => {})
    api.get('/conditions').then(setConditions).catch(() => {})
    api.get('/events').then((e) => setSeminars(e.slice(0, 3))).catch(() => {})
  }, [])

  const quotes = [encouragements[0], encouragements[4], encouragements[10]]

  return (
    <>
      <section className="hero">
        <Suspense fallback={null}><HeroScene className="hero-scene" shiftRight /></Suspense>
        <div className="hero-copy">
          <p className="eyebrow">{brand.name} · {brand.tagline}</p>
          <h1>You are not managing this alone</h1>
          <p className="lede">
            Meet people around the world who live with the same condition. Talk, celebrate, learn
            and share. Free, private and full of kindness.
          </p>
          <div className="hero-actions">
            <Link to={user ? '/groups' : '/join'} className="btn btn-sun">{user ? 'Open my groups' : 'Join the community'}</Link>
            <Link to="/seminars" className="btn btn-outline-light">See upcoming seminars</Link>
          </div>
          {stats && (
            <dl className="stats">
              <div><dt>Members</dt><dd>{stats.members.toLocaleString()}</dd></div>
              <div><dt>Countries</dt><dd>{stats.countries.toLocaleString()}</dd></div>
              <div><dt>Groups</dt><dd>{stats.groups.toLocaleString()}</dd></div>
              <div><dt>Seminars</dt><dd>{(stats.seminars ?? 0).toLocaleString()}</dd></div>
              <div><dt>Videos</dt><dd>{stats.videos.toLocaleString()}</dd></div>
            </dl>
          )}
        </div>
      </section>

      <section className="encourage-band" aria-label="Today's encouragement">
        <span className="band-icon"><Icon name="sparkle" size={22} /></span>
        <p><strong>Today&apos;s encouragement:</strong> {dailyEncouragement()}</p>
      </section>

      <section className="section smile-section">
        <SmilingFaces />
        <div className="smile-copy">
          <p className="eyebrow eyebrow-dark">Strong, together</p>
          <h2>Behind every smile is a story</h2>
          <p>
            Living with a chronic condition is hard, and still, so many of us find reasons to smile.
            A good day, a kind word, someone who finally understands.
          </p>
          <p>
            Our members come from every country, background and age. Different lives, one shared
            truth: <strong>you do not have to carry this alone.</strong>
          </p>
          <div className="hero-actions">
            <Link to={user ? '/groups' : '/join'} className="btn">{user ? 'Find my group' : 'Meet your people'}</Link>
            <Link to="/celebrate" className="btn btn-ghost">Visit the celebration rooms</Link>
          </div>
        </div>
      </section>

      <section className="section">
        <h2>Six ways to feel less alone</h2>
        <p className="muted center">{brand.meaning}. Here is how we do it, together.</p>
        <div className="feature-grid">
          {ways.map((f) => (
            <TiltCard key={f.title} as={Link} to={f.to} className={`feature-card ${f.tone}`}>
              <span className="feature-icon"><Icon name={f.icon} /></span>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </TiltCard>
          ))}
        </div>
      </section>

      <section className="section section-sun">
        <h2>Coming up: online seminars</h2>
        <p className="muted center">Free live talks. Join from your phone or computer, wherever you are.</p>
        {seminars.length === 0 ? (
          <p className="empty">No seminars are scheduled yet. Be the first to host one and spread awareness.</p>
        ) : (
          <div className="card-grid">
            {seminars.map((s) => (
              <Link key={s.id} to={`/seminars/${s.id}`} className={`card seminar-card ${toneFor(s.conditionId)}`}>
                <span className="date-badge">{formatWhen(s.startsAt)}</span>
                <h3>{s.title}</h3>
                <p className="muted small">Hosted by {s.hostName} · {s.attendeeCount} going</p>
                <span className="tag">{startsIn(s.startsAt, s.durationMin)}</span>
              </Link>
            ))}
          </div>
        )}
        <p className="center"><Link to="/seminars" className="btn btn-coral">All seminars</Link></p>
      </section>

      <section className="section">
        <h2>Find your people</h2>
        <p className="muted center">Pick a condition to see the groups for it.</p>
        <div className="chip-grid">
          {conditions.filter((c) => c.id !== 'all').map((c) => (
            <Link key={c.id} to={`/groups?condition=${c.id}`} className={`chip ${toneFor(c.id)}`}>
              <Icon name={c.icon} size={18} />
              <span>{c.name}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="section section-tint">
        <h2>Words to carry with you</h2>
        <div className="quote-grid">
          {quotes.map((q, i) => (
            <blockquote key={q} className={`quote tone-${[1, 3, 4][i]}`}>{q}</blockquote>
          ))}
        </div>
      </section>

      <section className="cta-band">
        <h2>Your story can help someone today</h2>
        <p>Say hello in a group, send a cheer, host a seminar or share a video. Every bit of kindness grows.</p>
        <div className="hero-actions center-actions">
          <Link to={user ? '/celebrate' : '/join'} className="btn btn-sun">{user ? 'Visit the celebration rooms' : `Join ${brand.name} free`}</Link>
          <button className="btn btn-outline-light" onClick={() => fireConfetti()}>Throw some confetti</button>
        </div>
      </section>
    </>
  )
}
