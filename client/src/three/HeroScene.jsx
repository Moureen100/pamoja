import { useEffect, useRef } from 'react'
import * as THREE from 'three'

// A slowly turning globe of connected people. Pulses travel along the links
// to suggest messages and support moving between members worldwide.
export default function HeroScene({ nodeCount: requestedNodes = 54, className = '', shiftRight = false }) {
  const mountRef = useRef(null)

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    // Phones get fewer points and a lower pixel density so the page stays smooth and saves battery.
    const small = window.innerWidth < 600
    const nodeCount = small ? Math.min(requestedNodes, 34) : requestedNodes

    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      return // No WebGL: the CSS gradient behind the canvas still looks fine.
    }
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2))
    renderer.domElement.setAttribute('aria-hidden', 'true')
    mount.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)
    camera.position.set(0, 0, 9)

    scene.add(new THREE.AmbientLight(0xcfc6ff, 0.9))
    const key = new THREE.PointLight(0xffffff, 60, 40)
    key.position.set(5, 4, 7)
    scene.add(key)
    const rim = new THREE.PointLight(0xff8fc8, 55, 40)
    rim.position.set(-6, -3, -2)
    scene.add(rim)

    const world = new THREE.Group()
    scene.add(world)
    const disposables = []
    const track = (o) => { disposables.push(o); return o }

    // Core globe: soft glassy body plus a wireframe shell.
    const coreGeo = track(new THREE.IcosahedronGeometry(1.7, 3))
    const coreMat = track(new THREE.MeshStandardMaterial({
      color: 0x9b7cf5, roughness: 0.35, metalness: 0.1, transparent: true, opacity: 0.5, flatShading: true,
    }))
    world.add(new THREE.Mesh(coreGeo, coreMat))

    const wireGeo = track(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(1.74, 2)))
    const wireMat = track(new THREE.LineBasicMaterial({ color: 0xd6ccff, transparent: true, opacity: 0.28 }))
    world.add(new THREE.LineSegments(wireGeo, wireMat))

    // People: points spread over a shell with the Fibonacci spiral, lightly jittered.
    const pts = []
    const golden = Math.PI * (3 - Math.sqrt(5))
    for (let i = 0; i < nodeCount; i++) {
      const y = 1 - (i / (nodeCount - 1)) * 2
      const r = Math.sqrt(1 - y * y)
      const theta = golden * i
      const radius = 2.5 + (Math.sin(i * 12.9898) * 0.5 + 0.5) * 0.9
      pts.push(new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r).multiplyScalar(radius))
    }

    // Bright, friendly colours: white, sunshine, pink, mint, sky and lavender.
    const palette = [0xffffff, 0xffd166, 0xff8fab, 0x7ae7c7, 0x8ecae6, 0xc3b1ff]
    const nodeGeo = track(new THREE.SphereGeometry(1, 16, 16))
    pts.forEach((p, i) => {
      const mat = track(new THREE.MeshBasicMaterial({ color: palette[i % palette.length] }))
      const m = new THREE.Mesh(nodeGeo, mat)
      m.position.copy(p)
      m.scale.setScalar(0.035 + ((i * 37) % 10) / 10 * 0.055)
      world.add(m)
    })

    // Links: each person connects to their 2 nearest neighbours.
    const edges = []
    const seen = new Set()
    pts.forEach((p, i) => {
      pts
        .map((q, j) => ({ j, d: p.distanceTo(q) }))
        .filter((x) => x.j !== i)
        .sort((a, b) => a.d - b.d)
        .slice(0, 2)
        .forEach(({ j }) => {
          const key = i < j ? `${i}-${j}` : `${j}-${i}`
          if (!seen.has(key)) { seen.add(key); edges.push([i, j]) }
        })
    })
    const linePositions = []
    edges.forEach(([a, b]) => linePositions.push(pts[a].x, pts[a].y, pts[a].z, pts[b].x, pts[b].y, pts[b].z))
    const lineGeo = track(new THREE.BufferGeometry())
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3))
    const lineMat = track(new THREE.LineBasicMaterial({ color: 0xe3d4ff, transparent: true, opacity: 0.42 }))
    world.add(new THREE.LineSegments(lineGeo, lineMat))

    // Pulses travelling along random links.
    const pulseGeo = track(new THREE.SphereGeometry(0.09, 12, 12))
    const pulses = Array.from({ length: Math.min(14, edges.length) }, (_, i) => {
      const mat = track(new THREE.MeshBasicMaterial({ color: [0xffd166, 0xffffff, 0xff8fab, 0x7ae7c7][i % 4] }))
      const mesh = new THREE.Mesh(pulseGeo, mat)
      world.add(mesh)
      return { mesh, edge: edges[(i * 7) % edges.length], t: (i * 0.173) % 1, speed: 0.12 + (i % 5) * 0.03 }
    })

    // Size to the container.
    const resize = () => {
      const w = mount.clientWidth || 1
      const h = mount.clientHeight || 1
      renderer.setSize(w, h, false)
      renderer.domElement.style.width = '100%'
      renderer.domElement.style.height = '100%'
      camera.aspect = w / h
      // Pull back on narrow screens so the globe is never cropped.
      camera.position.z = w < 600 ? 11.5 : 9
      // On wide screens, park the globe to the right so the headline stays readable.
      world.position.x = shiftRight && w > 900 ? 2.9 : 0
      camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(mount)
    resize()

    // Gentle parallax following the pointer.
    const target = { x: 0, y: 0 }
    const onMove = (e) => {
      const rect = mount.getBoundingClientRect()
      target.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2
      target.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2
    }
    window.addEventListener('pointermove', onMove, { passive: true })

    const clock = new THREE.Clock()
    let raf = 0
    let running = false

    const frame = () => {
      const dt = Math.min(clock.getDelta(), 0.05)
      world.rotation.y += dt * 0.12
      world.rotation.x += (target.y * 0.25 - world.rotation.x) * 0.04
      camera.position.x += (target.x * 0.6 - camera.position.x) * 0.04
      camera.lookAt(0, 0, 0)

      pulses.forEach((p) => {
        p.t += dt * p.speed
        if (p.t >= 1) {
          p.t = 0
          p.edge = edges[Math.floor(Math.random() * edges.length)]
        }
        const a = pts[p.edge[0]]
        const b = pts[p.edge[1]]
        p.mesh.position.lerpVectors(a, b, p.t)
        p.mesh.scale.setScalar(0.6 + Math.sin(p.t * Math.PI) * 0.9)
      })
      renderer.render(scene, camera)
      if (running) raf = requestAnimationFrame(frame)
    }

    const start = () => {
      if (running || reduceMotion) return
      running = true
      clock.getDelta()
      raf = requestAnimationFrame(frame)
    }
    const stop = () => { running = false; cancelAnimationFrame(raf) }

    // Draw one still frame first, then animate only while visible.
    world.rotation.y = 0.6
    frame()
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()), { threshold: 0.01 })
    io.observe(mount)
    const onVis = () => (document.hidden ? stop() : start())
    document.addEventListener('visibilitychange', onVis)

    return () => {
      stop()
      io.disconnect()
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('visibilitychange', onVis)
      disposables.forEach((d) => d.dispose && d.dispose())
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [requestedNodes, shiftRight])

  return <div ref={mountRef} className={`scene ${className}`} />
}
