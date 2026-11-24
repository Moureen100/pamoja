import { useRef } from 'react'

// Card that tilts in 3D toward the pointer. Skipped for touch and reduced motion.
export default function TiltCard({ as: Tag = 'div', className = '', children, ...props }) {
  const ref = useRef(null)
  const enabled = () =>
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const onMove = (e) => {
    if (!enabled()) return
    const el = ref.current
    const r = el.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width - 0.5
    const py = (e.clientY - r.top) / r.height - 0.5
    el.style.setProperty('--ry', `${px * 10}deg`)
    el.style.setProperty('--rx', `${-py * 10}deg`)
  }
  const onLeave = () => {
    const el = ref.current
    el.style.setProperty('--ry', '0deg')
    el.style.setProperty('--rx', '0deg')
  }

  return (
    <Tag ref={ref} className={`tilt ${className}`} onPointerMove={onMove} onPointerLeave={onLeave} {...props}>
      {children}
    </Tag>
  )
}
