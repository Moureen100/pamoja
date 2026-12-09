const TOKEN_KEY = 'ccc_token'
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')

export const serverUrl = (path) => `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`

export const getToken = () => {
  try { return localStorage.getItem(TOKEN_KEY) } catch { return null }
}
export const setToken = (t) => {
  try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY) } catch { /* private mode */ }
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  if (body) headers['Content-Type'] = 'application/json'
  const res = await fetch(serverUrl(`/api${path}`), { method, headers, body: body ? JSON.stringify(body) : undefined })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(data.error || 'Something went wrong')
    err.status = res.status
    throw err
  }
  return data
}

export const api = {
  get: (p) => request(p),
  post: (p, body) => request(p, { method: 'POST', body: body || {} }),
  put: (p, body) => request(p, { method: 'PUT', body: body || {} }),
  del: (p) => request(p, { method: 'DELETE' }),
}

// XMLHttpRequest instead of fetch so we can show upload progress.
export function uploadVideo(formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', serverUrl('/api/videos'))
    const token = getToken()
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100))
    xhr.onload = () => {
      let data = {}
      try { data = JSON.parse(xhr.responseText) } catch { /* ignore */ }
      xhr.status >= 200 && xhr.status < 300 ? resolve(data) : reject(new Error(data.error || 'Upload failed'))
    }
    xhr.onerror = () => reject(new Error('Network error during upload'))
    xhr.send(formData)
  })
}

// Server timestamps are UTC "YYYY-MM-DD HH:MM:SS".
export function timeAgo(sqlDate) {
  const then = new Date(sqlDate.replace(' ', 'T') + 'Z').getTime()
  const s = Math.max(1, Math.floor((Date.now() - then) / 1000))
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`
  return new Date(then).toLocaleDateString()
}

export const parseSql = (sql) => new Date(sql.replace(' ', 'T') + 'Z')

// "Sat 14 Nov, 3:00 PM" in the viewer's own time zone.
export function formatWhen(sql) {
  return parseSql(sql).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}

export const myTimeZone = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone } catch { return '' }
}

// "starts in 3 days", "live now", "ended"
export function startsIn(sql, durationMin = 60) {
  const start = parseSql(sql).getTime()
  const end = start + durationMin * 60000
  const now = Date.now()
  if (now >= end) return 'Ended'
  if (now >= start) return 'Live now'
  const mins = Math.round((start - now) / 60000)
  if (mins < 60) return `Starts in ${mins} min`
  if (mins < 60 * 24) return `Starts in ${Math.round(mins / 60)} h`
  const days = Math.round(mins / 1440)
  return `Starts in ${days} ${days === 1 ? 'day' : 'days'}`
}

// The meeting room opens 15 minutes before the start and closes when it ends.
export function roomIsOpen(sql, durationMin = 60) {
  const start = parseSql(sql).getTime()
  const now = Date.now()
  return now >= start - 15 * 60000 && now <= start + durationMin * 60000
}

export function downloadIcs(ev) {
  const fmt = (d) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
  const esc = (t) => String(t || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
  const start = parseSql(ev.startsAt)
  const end = new Date(start.getTime() + ev.durationMin * 60000)
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pamoja//Seminars//EN', 'BEGIN:VEVENT',
    `UID:seminar-${ev.id}@pamoja`, `DTSTAMP:${fmt(new Date())}`, `DTSTART:${fmt(start)}`, `DTEND:${fmt(end)}`,
    `SUMMARY:${esc(ev.title)}`,
    `DESCRIPTION:${esc((ev.description || '') + (ev.joinUrl ? `\nJoin: ${ev.joinUrl}` : ''))}`,
    `URL:${window.location.origin}/seminars/${ev.id}`,
    'END:VEVENT', 'END:VCALENDAR',
  ]
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'seminar.ics'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
