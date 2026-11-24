import { useState } from 'react'

// Skin tones from deep brown to very light, each with a slightly darker shade for the neck.
const SKIN = {
  deep:   ['#5C3A21', '#4A2E1A'],
  brown:  ['#8A5A3C', '#734B31'],
  south:  ['#B97A4B', '#A0663C'],
  tan:    ['#D9A073', '#C28A5F'],
  east:   ['#F0CBA0', '#DDB387'],
  light:  ['#F7DCC0', '#E6C4A2'],
}

const INK = '#2B1D1A'

// One smiling person, drawn as a shoulders-and-head portrait.
// Local coordinates: (0,0) is the bottom centre, the head sits around y = -160.
function Person({ x, y, s = 1, skin, hair = 'short', hairColor = INK, top, scarf, extra, glasses = false }) {
  const [tone, shade] = SKIN[skin]
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {/* hair that sits behind the head */}
      {hair === 'afro' && <circle cx="0" cy="-174" r="64" fill={hairColor} />}
      {hair === 'curls' && [[-46, -176], [-40, -200], [-20, -214], [0, -220], [20, -214], [40, -200], [46, -176]].map(([cx, cy]) => (
        <circle key={`${cx}${cy}`} cx={cx} cy={cy} r="18" fill={hairColor} />
      ))}
      {hair === 'long' && <path d="M -50 -165 Q -58 -105 -68 -86 L 68 -86 Q 58 -105 50 -165 Q 42 -214 0 -214 Q -42 -214 -50 -165 Z" fill={hairColor} />}
      {hair === 'hijab' && <path d="M -54 -160 Q -60 -220 0 -222 Q 60 -220 54 -160 Q 58 -105 76 -84 L -76 -84 Q -58 -105 -54 -160 Z" fill={scarf} />}

      {/* body, neck and collar */}
      <path d="M -80 0 C -80 -55 -54 -98 0 -98 C 54 -98 80 -55 80 0 Z" fill={top} />
      <rect x="-80" y="-1" width="160" height="90" fill={top} />
      <rect x="-14" y="-114" width="28" height="24" rx="9" fill={shade} />
      <path d="M -20 -98 L 0 -76 L 20 -98 Z" fill={tone} />

      {/* ears and head */}
      <circle cx="-42" cy="-158" r="7" fill={tone} />
      <circle cx="42" cy="-158" r="7" fill={tone} />
      <ellipse cx="0" cy="-160" rx="42" ry="48" fill={tone} />

      {/* hair or scarf that sits in front */}
      {(hair === 'short' || hair === 'afro' || hair === 'curls' || hair === 'long') && (
        <path d="M -43 -162 Q -48 -214 0 -213 Q 48 -214 43 -162 Q 32 -192 0 -190 Q -32 -192 -43 -162 Z" fill={hairColor} />
      )}
      {hair === 'hijab' && (
        <>
          <path d="M -44 -164 Q -46 -208 0 -208 Q 46 -208 44 -164 Q 30 -186 0 -186 Q -30 -186 -44 -164 Z" fill={scarf} />
          <path d="M -42 -126 Q 0 -102 42 -126 L 64 -84 L -64 -84 Z" fill={scarf} />
        </>
      )}
      {hair === 'headscarf' && (
        <>
          <path d="M -45 -168 Q -50 -218 0 -218 Q 50 -218 45 -168 Q 24 -188 0 -186 Q -24 -188 -45 -168 Z" fill={scarf} />
          {[[-22, -203], [0, -209], [22, -203], [-34, -190], [34, -190]].map(([cx, cy]) => <circle key={`${cx}`} cx={cx} cy={cy} r="3" fill="#fff" opacity=".85" />)}
          <ellipse cx="46" cy="-200" rx="15" ry="8" transform="rotate(-28 46 -200)" fill={scarf} />
          <ellipse cx="38" cy="-211" rx="15" ry="8" transform="rotate(32 38 -211)" fill={scarf} />
          <path d="M 44 -196 Q 62 -184 66 -166" stroke={scarf} strokeWidth="7" strokeLinecap="round" fill="none" />
        </>
      )}

      {/* face: happy closed eyes, rosy cheeks, big open smile */}
      <circle cx="-27" cy="-146" r="8" fill="#FF6F8A" opacity=".3" />
      <circle cx="27" cy="-146" r="8" fill="#FF6F8A" opacity=".3" />
      <path d="M -23 -163 Q -16 -173 -9 -163 M 9 -163 Q 16 -173 23 -163" stroke={INK} strokeWidth="3.6" strokeLinecap="round" fill="none" />
      <path d="M 0 -158 Q 5 -151 0 -149" stroke={shade} strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <path d="M -21 -142 Q 0 -116 21 -142 Z" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      {glasses && (
        <g stroke="#3B2B26" strokeWidth="2.6" fill="none">
          <circle cx="-16" cy="-164" r="12" /><circle cx="16" cy="-164" r="12" /><path d="M -4 -165 Q 0 -168 4 -165" />
        </g>
      )}

      {/* the small clue about the condition */}
      {extra === 'cgm' && (
        <g><circle cx="58" cy="-60" r="10" fill="#fff" stroke="#E2DBF5" strokeWidth="2" /><circle cx="58" cy="-60" r="3.5" fill="#2FC79A" /></g>
      )}
      {extra === 'cannula' && (
        <g stroke="#8FD3F0" strokeWidth="3" fill="none" strokeLinecap="round">
          <path d="M -5 -151 L -5 -148 M 5 -151 L 5 -148" />
          <path d="M -5 -149 Q -30 -138 -44 -160 Q -52 -120 -30 -90" />
          <path d="M 5 -149 Q 30 -138 44 -160 Q 52 -120 30 -90" />
        </g>
      )}
      {extra === 'red-ribbon' && (
        <path transform="translate(-36 -66)" d="M0 0 C -7 -10 -13 -2 -5 6 L 7 20 M0 0 C 7 -10 13 -2 5 6 L -7 20" stroke="#E5383B" strokeWidth="4.5" fill="none" strokeLinecap="round" />
      )}
      {extra === 'purple-ribbon' && (
        <path transform="translate(-36 -66)" d="M0 0 C -7 -10 -13 -2 -5 6 L 7 20 M0 0 C 7 -10 13 -2 5 6 L -7 20" stroke="#7B4FD0" strokeWidth="4.5" fill="none" strokeLinecap="round" />
      )}
      {extra === 'cane' && (
        <g>
          <path d="M -64 90 L -64 -44 Q -64 -68 -82 -68 Q -100 -68 -100 -50" stroke="#8B5E34" strokeWidth="8" fill="none" strokeLinecap="round" />
          <circle cx="-98" cy="-46" r="10" fill={tone} />
        </g>
      )}
    </g>
  )
}

function Illustration() {
  return (
    <svg viewBox="0 0 740 440" role="img" aria-labelledby="sf-title sf-desc" className="smile-svg">
      <title id="sf-title">Six smiling people who live with chronic conditions</title>
      <desc id="sf-desc">
        An illustration of six smiling people of different backgrounds and ages standing together: a Black woman with
        an afro and a glucose monitor on her arm, a South Asian man with an oxygen tube, a woman wearing a hijab with a
        purple awareness ribbon, an East Asian woman in a colourful headscarf, a Latina woman with a red ribbon, and an
        older white man with glasses and a walking cane.
      </desc>
      <defs>
        <linearGradient id="sf-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFE9A8" /><stop offset=".5" stopColor="#FFD3E4" /><stop offset="1" stopColor="#CDEBFB" />
        </linearGradient>
        <clipPath id="sf-clip"><rect width="740" height="440" rx="28" /></clipPath>
      </defs>
      <g clipPath="url(#sf-clip)">
        <rect width="740" height="440" fill="url(#sf-bg)" />
        <circle cx="90" cy="70" r="95" fill="#fff" opacity=".35" />
        <circle cx="650" cy="90" r="120" fill="#FFC83D" opacity=".35" />
        <circle cx="380" cy="30" r="70" fill="#2FC79A" opacity=".22" />
        {/* floating hearts and sparkles */}
        {[[120, 60, '#FF6FA3'], [610, 50, '#8E7CE0'], [370, 40, '#FF7A6B'], [690, 200, '#FF6FA3'], [40, 190, '#4AA8E0']].map(([cx, cy, c], i) => (
          <path key={i} transform={`translate(${cx} ${cy}) scale(${i % 2 ? 1.1 : 0.9})`} d="M0 10 C -18 -4 -14 -18 -6 -18 C -2 -18 0 -14 0 -12 C 0 -14 2 -18 6 -18 C 14 -18 18 -4 0 10 Z" fill={c} opacity=".85" />
        ))}
        {[[220, 90], [520, 100], [300, 130], [450, 120], [70, 120], [670, 140]].map(([cx, cy], i) => (
          <path key={i} transform={`translate(${cx} ${cy})`} d="M0 -9 L2.5 -2.5 L9 0 L2.5 2.5 L0 9 L-2.5 2.5 L-9 0 L-2.5 -2.5 Z" fill={i % 2 ? '#FFC83D' : '#fff'} />
        ))}

        {/* back row first, then front row, so heads overlap naturally */}
        <Person x={197} y={398} s={0.95} skin="south" hair="short" top="#4AA8E0" extra="cannula" />
        <Person x={441} y={398} s={0.95} skin="brown" hair="hijab" scarf="#8E7CE0" top="#FF6FA3" extra="purple-ribbon" />
        <Person x={685} y={398} s={0.95} skin="tan" hair="long" hairColor="#3A2418" top="#FFC83D" extra="red-ribbon" />

        <Person x={75} y={445} skin="deep" hair="afro" hairColor="#1E1412" top="#2FC79A" extra="cgm" />
        <Person x={319} y={445} skin="east" hair="headscarf" scarf="#FF7A6B" top="#8E7CE0" />
        <Person x={563} y={445} skin="light" hair="short" hairColor="#C9C9D3" top="#FF8FB1" extra="cane" glasses />
      </g>
    </svg>
  )
}

// Shows the photo at client/public/images/community.jpg (currently an AI-generated image).
// If that file is missing, it falls back to the illustration above.
// If you replace it with real photos, remove the AI-generated caption below.
export default function SmilingFaces() {
  const [photo, setPhoto] = useState(true)
  return (
    <div className="smile-frame">
      {photo ? (
        <img
          className="smile-photo"
          src="/images/community.jpg"
          alt="Ten smiling people of different ages and backgrounds standing together outside a hospital. Some use a wheelchair, crutches, a prosthetic leg, a portable oxygen machine, a glucose sensor or an insulin pump."
          onError={() => setPhoto(false)}
          onLoad={(e) => { if (!e.target.naturalWidth) setPhoto(false) }}
        />
      ) : <Illustration />}
      <span className="smile-badge">💜 Sick, but smiling</span>
      {photo && <span className="smile-ai">AI-generated image</span>}
    </div>
  )
}
