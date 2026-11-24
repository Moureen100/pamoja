import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import Navbar from './components/Navbar.jsx'
import Home from './pages/Home.jsx'
import AuthPage from './pages/AuthPage.jsx'
import Groups from './pages/Groups.jsx'
import Celebrate from './pages/Celebrate.jsx'
import GroupChat from './pages/GroupChat.jsx'
import Seminars from './pages/Seminars.jsx'
import SeminarPage from './pages/SeminarPage.jsx'
import Videos from './pages/Videos.jsx'
import VideoPage from './pages/VideoPage.jsx'
import Messages from './pages/Messages.jsx'
import { PersonProfile, MyProfile } from './pages/Profile.jsx'
import { brand } from './brand.js'

function ScrollToTop() {
  const { pathname } = useLocation()
  // Braces matter: an effect must not return a value other than a cleanup function.
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  // Chat screens hide the bottom tab bar and footer on phones so the message box stays in view.
  useEffect(() => {
    document.body.classList.toggle('chat-mode', /^\/(groups|celebrate|messages)\/\d+/.test(pathname))
  }, [pathname])
  return null
}

export default function App() {
  useEffect(() => { document.title = brand.title }, [])
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <ScrollToTop />
      <Navbar />
      <main id="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/join" element={<AuthPage />} />
          <Route path="/groups" element={<Groups />} />
          <Route path="/groups/:id" element={<GroupChat />} />
          <Route path="/celebrate" element={<Celebrate />} />
          <Route path="/celebrate/:id" element={<GroupChat />} />
          <Route path="/seminars" element={<Seminars />} />
          <Route path="/seminars/:id" element={<SeminarPage />} />
          <Route path="/videos" element={<Videos />} />
          <Route path="/videos/:id" element={<VideoPage />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/messages/:id" element={<Messages />} />
          <Route path="/u/:id" element={<PersonProfile />} />
          <Route path="/profile" element={<MyProfile />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="footer">
        <p className="footer-brand">{brand.name} · {brand.tagline} 💜</p>
        <p>
          {brand.name} is peer support, not medical advice. Always talk to your doctor about your care.
          In an emergency, call your local emergency number right away.
        </p>
      </footer>
    </>
  )
}
