import { useEffect, useState } from 'react'
import { NavLink, Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext.jsx'
import { api } from '../lib/api.js'
import { brand } from '../brand.js'
import Icon from './Icon.jsx'

const tabs = [
  { to: '/groups', label: 'Groups', icon: 'users' },
  { to: '/celebrate', label: 'Celebrate', icon: 'sparkle' },
  { to: '/seminars', label: 'Seminars', icon: 'calendar' },
  { to: '/videos', label: 'Videos', icon: 'video' },
]

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [unread, setUnread] = useState(0)

  // Check for new private messages every 20 seconds while logged in.
  useEffect(() => {
    if (!user) { setUnread(0); return }
    let stopped = false
    const check = () => {
      if (document.hidden) return
      api.get('/dm/unread').then((d) => !stopped && setUnread(d.count)).catch(() => {})
    }
    check()
    const t = setInterval(check, 20000)
    return () => { stopped = true; clearInterval(t) }
  }, [user])

  return (
    <>
    <header className="nav">
      <div className="nav-inner">
        <Link to="/" className="brand" aria-label={`${brand.name} home`}>
          <span className="brand-mark"><Icon name="heart" size={18} filled /></span>
          <span>{brand.name}</span>
        </Link>
        <nav className="nav-links" aria-label="Main">
          <NavLink to="/groups">Groups</NavLink>
          <NavLink to="/celebrate">Celebrate</NavLink>
          <NavLink to="/seminars">Seminars</NavLink>
          <NavLink to="/videos">Videos</NavLink>
        </nav>
        <div className="nav-user">
          {user ? (
            <>
              <Link to="/messages" className="nav-msg" aria-label={unread ? `Messages, ${unread} unread` : 'Messages'}>
                <Icon name="mail" size={20} />
                {unread > 0 && <span className="badge">{unread > 9 ? '9+' : unread}</span>}
              </Link>
              <Link to="/profile" className="nav-name" title="Your profile">{user.username}</Link>
              <Link to="/profile" className="nav-avatar" aria-label="Your profile">{user.username.slice(0, 1).toUpperCase()}</Link>
              <button className="btn btn-small btn-ghost nav-logout" onClick={() => { logout(); navigate('/') }}>Log out</button>
            </>
          ) : (
            <>
              <Link className="nav-login" to="/join?mode=login">Log in</Link>
              <Link className="btn btn-small" to="/join">Join free</Link>
            </>
          )}
        </div>
      </div>
    </header>
    <nav className="bottom-nav" aria-label="Main">
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to} className="tab">
          <Icon name={t.icon} size={22} />
          <span>{t.label}</span>
        </NavLink>
      ))}
      {user ? (
        <NavLink to="/messages" className="tab">
          <Icon name="mail" size={22} />
          <span>Messages</span>
          {unread > 0 && <span className="badge badge-tab">{unread > 9 ? '9+' : unread}</span>}
        </NavLink>
      ) : (
        <NavLink to="/join" className="tab">
          <Icon name="user" size={22} />
          <span>Join</span>
        </NavLink>
      )}
    </nav>
    </>
  )
}
