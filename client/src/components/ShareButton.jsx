import { useState } from 'react'
import Icon from './Icon.jsx'

// Spreads awareness: native share sheet on phones, copy-link fallback, and a WhatsApp shortcut.
export default function ShareButton({ path, title, text }) {
  const [copied, setCopied] = useState(false)
  const url = `${window.location.origin}${path}`
  const message = `${text || title} ${url}`

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title, text: text || title, url })
        return
      } catch (e) {
        if (e.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    } catch {
      window.prompt('Copy this link to share', url)
    }
  }

  return (
    <span className="share">
      <button type="button" className="pill" onClick={share}>
        <Icon name={copied ? 'check' : 'share'} size={16} /> {copied ? 'Link copied' : 'Share'}
      </button>
      <a className="pill pill-wa" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
        WhatsApp
      </a>
    </span>
  )
}
