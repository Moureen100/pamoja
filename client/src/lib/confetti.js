// Small canvas confetti burst. Does nothing for people who prefer reduced motion.
const COLORS = ['#6B5BC2', '#FF7A6B', '#FFC83D', '#2FC79A', '#4AA8E0', '#FF6FA3']

export function fireConfetti({ count = 140, duration = 2400 } = {}) {
  if (typeof window === 'undefined') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const canvas = document.createElement('canvas')
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '9999' })
  canvas.setAttribute('aria-hidden', 'true')
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const W = window.innerWidth
  const H = window.innerHeight
  canvas.width = W * dpr
  canvas.height = H * dpr
  document.body.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)

  const pieces = Array.from({ length: count }, (_, i) => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.25,
    y: H * 0.62,
    vx: (Math.random() - 0.5) * 15,
    vy: -(7 + Math.random() * 11),
    g: 0.3 + Math.random() * 0.12,
    w: 6 + Math.random() * 6,
    h: 4 + Math.random() * 5,
    r: Math.random() * 6,
    vr: (Math.random() - 0.5) * 0.4,
    c: COLORS[i % COLORS.length],
  }))

  const start = performance.now()
  const frame = (now) => {
    const t = now - start
    ctx.clearRect(0, 0, W, H)
    for (const p of pieces) {
      p.vy += p.g
      p.vx *= 0.99
      p.x += p.vx
      p.y += p.vy
      p.r += p.vr
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.r)
      ctx.globalAlpha = Math.max(0, 1 - t / duration)
      ctx.fillStyle = p.c
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
      ctx.restore()
    }
    if (t < duration) requestAnimationFrame(frame)
    else canvas.remove()
  }
  requestAnimationFrame(frame)
}
