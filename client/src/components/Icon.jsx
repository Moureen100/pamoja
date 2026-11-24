// Small inline icon set, so the app needs no icon font or extra package.
const paths = {
  droplet: 'M12 2c4 5 7 8.5 7 12a7 7 0 1 1-14 0c0-3.5 3-7 7-12z',
  heartbeat: 'M3 12h4l2-5 4 10 2-5h6',
  blood: 'M12 2c4 5 7 8.5 7 12a7 7 0 1 1-14 0c0-3.5 3-7 7-12zM9 14h6',
  ribbon: 'M12 3v7M9 10l3 3 3-3M8 21c0-3 2-5 4-5s4 2 4 5',
  brain: 'M9 3a3 3 0 0 0-3 3v1a3 3 0 0 0 0 6v1a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM15 3a3 3 0 0 1 3 3v1a3 3 0 0 1 0 6v1a3 3 0 0 1-6 0',
  lungs: 'M12 3v8M9 11c-2 0-4 2-4 6 0 2 1 3 2 3s2-2 2-4v-5zM15 11c2 0 4 2 4 6 0 2-1 3-2 3s-2-2-2-4v-5z',
  kidney: 'M9 4c-3 0-5 3-5 7s2 9 5 9c2 0 2-2 3-2s1 2 3 2c3 0 5-5 5-9s-2-7-5-7c-2 0-2 2-3 2s-1-2-3-2z',
  shield: 'M12 3l7 3v6c0 5-3 8-7 9-4-1-7-4-7-9V6z',
  bone: 'M6 12a2 2 0 1 0-2 2c0 1 .5 2 2 2s2-1 2-2h8c0 1 .5 2 2 2s2-1 2-2a2 2 0 1 0-2-2 2 2 0 1 0-2-2c0-1-.5-2-2-2s-2 1-2 2H10c0-1-.5-2-2-2s-2 1-2 2a2 2 0 1 0-2 2z',
  heart: 'M12 21s-7-4.4-9.5-9C.8 8.4 3 4 7 4c2 0 3.5 1 5 3 1.5-2 3-3 5-3 4 0 6.2 4.4 4.5 8-2.5 4.6-9.5 9-9.5 9z',
  cloud: 'M7 18a4 4 0 0 1 0-8 5 5 0 0 1 9.6-1.5A4.5 4.5 0 0 1 17 18H7z',
  flame: 'M12 2c1 3-2 4-2 7a3 3 0 0 0 6 0c1 2 1 4 0 6a6 6 0 1 1-7-11c1-1 2-1 3-2z',
  send: 'M3 11l18-8-8 18-2-8-8-2z',
  users: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 2.5-5 6-5s6 2 6 5M13 20c0-2.5 1.7-4.5 4-5 2.3.5 4 2.5 4 5',
  message: 'M4 5h16v11H8l-4 4V5z',
  flag: 'M5 3v18M5 4h13l-3 4 3 4H5',
  lock: 'M6 11V8a6 6 0 0 1 12 0v3M5 11h14v9H5z',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z',
  play: 'M7 4l13 8-13 8V4z',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  thumb: 'M7 11v9H4v-9h3zM7 11l4-8c1.5 0 2.5 1 2.2 2.5L12.7 9H19a2 2 0 0 1 2 2.4l-1.2 6A3 3 0 0 1 16.9 20H7',
  plus: 'M12 5v14M5 12h14',
  x: 'M6 6l12 12M18 6L6 18',
  share: 'M4 13v7h16v-7M12 15V3M7 8l5-5 5 5',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  mail: 'M3 6h18v12H3zM3 7l9 7 9-7',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18 16l.8 2.2L21 19l-2.2.8L18 22l-.8-2.2L15 19l2.2-.8z',
  check: 'M5 12l5 5 9-10',
  video: 'M3 6h12v12H3zM15 10l6-3v10l-6-3',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-6 8-6s8 2 8 6',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  ban: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM5.6 5.6l12.8 12.8',
}

export default function Icon({ name, size = 20, filled = false }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={paths[name] || paths.shield} />
    </svg>
  )
}
