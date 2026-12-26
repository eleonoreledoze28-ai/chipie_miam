import type { TerrainId } from './taupe'
import css from './TaupinierePage.module.css'

type Season = 'printemps' | 'ete' | 'automne' | 'hiver'

interface Props { terrain: TerrainId; hour: number; season: Season }

const SPOTS: [number, number][] = [[16, 150], [326, 168], [112, 188], [228, 190], [14, 246], [328, 262], [60, 280], [280, 282], [170, 104], [96, 360], [250, 358]]
const FLAKES = Array.from({ length: 16 }, (_, i) => ({ left: (i * 37) % 100, delay: (i * 0.7) % 6, dur: 4 + (i % 5) }))
const FLIES = Array.from({ length: 9 }, (_, i) => ({ left: 8 + ((i * 41) % 84), top: 30 + ((i * 29) % 60), delay: (i * 0.9) % 5 }))

const GROUND: Record<Season, [string, string]> = {
  printemps: ['#6cc46a', '#4fa050'],
  ete: ['#7fcf5a', '#5aaa3a'],
  automne: ['#b5a24a', '#8a7a30'],
  hiver: ['#e3edf3', '#bfd0dc'],
}

function Sky({ id, a, b, h = 120 }: { id: string; a: string; b: string; h?: number }) {
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>
      </defs>
      <rect width="340" height={h} fill={`url(#${id})`} />
    </>
  )
}

function Ground({ id, a, b }: { id: string; a: string; b: string }) {
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>
      </defs>
      <rect y="96" width="340" height="284" fill={`url(#${id})`} />
    </>
  )
}

const Fence = ({ color = '#d9b98a', dark = '#a8845a' }: { color?: string; dark?: string }) => (
  <g>
    {Array.from({ length: 17 }, (_, i) => (
      <path key={i} d={`M${i * 21 + 2},104 V78 L${i * 21 + 8},70 L${i * 21 + 14},78 V104 Z`} fill={color} stroke={dark} strokeWidth="1.2" />
    ))}
    <rect x="0" y="82" width="340" height="5" fill={color} stroke={dark} strokeWidth="1" />
    <rect x="0" y="94" width="340" height="5" fill={color} stroke={dark} strokeWidth="1" />
  </g>
)

function Pine({ x, s = 1, color = '#2f6b4a', snow = false }: { x: number; s?: number; color?: string; snow?: boolean }) {
  return (
    <g transform={`translate(${x} 100) scale(${s})`}>
      <rect x="-3" y="-8" width="6" height="12" fill="#6b4a2a" />
      <path d="M0,-70 L18,-34 L8,-34 L24,-10 L-24,-10 L-8,-34 L-18,-34 Z" fill={color} />
      {snow && <path d="M0,-70 L9,-52 L-9,-52 Z M-4,-34 L4,-34 L10,-24 L-10,-24 Z" fill="#fff" />}
    </g>
  )
}

/** Décor derrière le plateau : change avec le terrain, l'heure et la saison. */
export default function Scenery({ terrain, hour, season }: Props) {
  const night = hour < 6.5 || hour >= 20

  return (
    <div className={css.scene} aria-hidden="true">
      <svg viewBox="0 0 340 380" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
        {terrain === 'jardin' && (
          <>
            <Sky id="sk-j" a={night ? '#0d1b4a' : '#7ec8f5'} b={night ? '#27407a' : '#d6f0ff'} />
            {night
              ? <><circle cx="280" cy="38" r="17" fill="#fff6c8" /><circle cx="287" cy="33" r="15" fill="#27407a" /><g fill="#fff">{[[40, 20], [90, 50], [150, 26], [210, 56], [300, 80], [120, 84]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.4" />)}</g></>
              : <><circle cx="284" cy="38" r="18" fill="#ffe35a" /><circle cx="284" cy="38" r="26" fill="#ffe35a" opacity=".25" /><g fill="#fff" opacity=".9"><ellipse cx="70" cy="40" rx="30" ry="10" /><ellipse cx="90" cy="34" rx="20" ry="9" /><ellipse cx="200" cy="58" rx="26" ry="8" /></g></>}
            <ellipse cx="60" cy="108" rx="130" ry="30" fill={season === 'hiver' ? '#d4e2ea' : season === 'automne' ? '#a08a3a' : '#5fae5a'} />
            <ellipse cx="290" cy="112" rx="120" ry="26" fill={season === 'hiver' ? '#c8d8e2' : season === 'automne' ? '#8f7a30' : '#52a04e'} />
            <Ground id="gr-j" a={GROUND[season][0]} b={GROUND[season][1]} />
            <Fence />
            {season === 'automne' && SPOTS.map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="6" ry="3" transform={`rotate(${i * 40} ${x} ${y})`} fill={i % 2 ? '#e8963a' : '#c8501e'} />)}
            {season === 'hiver' && SPOTS.map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="14" ry="5" fill="#fff" opacity=".85" />)}
            {(season === 'printemps' || season === 'ete') && SPOTS.map(([x, y], i) => (
              <g key={i}>
                <circle cx={x} cy={y} r="2.4" fill="#ffe35a" />
                {[0, 72, 144, 216, 288].map(a => <circle key={a} cx={x + 4.6 * Math.cos((a * Math.PI) / 180)} cy={y + 4.6 * Math.sin((a * Math.PI) / 180)} r="2.6" fill={['#ff8fb0', '#fff', '#c6a8ff'][i % 3]} />)}
              </g>
            ))}
          </>
        )}

        {terrain === 'potager' && (
          <>
            <Sky id="sk-p" a={night ? '#0d1b4a' : '#8fd0f5'} b={night ? '#27407a' : '#e0f4ff'} />
            {night ? <circle cx="270" cy="40" r="16" fill="#fff6c8" /> : <circle cx="70" cy="40" r="18" fill="#ffe35a" />}
            <ellipse cx="170" cy="112" rx="200" ry="26" fill="#6aa850" />
            <Ground id="gr-p" a="#8a5a32" b="#6e4524" />
            {[130, 190, 250, 310, 360].map(y => <path key={y} d={`M0,${y} Q170,${y - 8} 340,${y}`} fill="none" stroke="#5a3818" strokeWidth="5" opacity=".55" />)}
            <Fence color="#c99a62" dark="#8a6030" />
            {[30, 90, 160, 230, 300].map((x, i) => (
              <g key={x} transform={`translate(${x} 100)`}>
                {i % 2 ? <g><circle r="9" fill="#7ac060" stroke="#3f8a30" strokeWidth="1.6" /><path d="M-6,0 Q0,-9 6,0" fill="none" stroke="#3f8a30" /></g>
                  : <g><path d="M-5,0 Q0,-14 5,0 M0,0 Q-8,-12 -9,-6 M0,0 Q8,-12 9,-6" fill="none" stroke="#4cb050" strokeWidth="2.4" strokeLinecap="round" /><path d="M-5,0 H5 L0,9 Z" fill="#f58a2a" /></g>}
              </g>
            ))}
          </>
        )}

        {terrain === 'neige' && (
          <>
            <Sky id="sk-n" a="#aacbe6" b="#eef6fb" />
            <circle cx="276" cy="36" r="14" fill="#fffbe0" opacity=".9" />
            <path d="M-10,104 L60,40 L100,76 L150,28 L210,86 L260,48 L350,104 Z" fill="#c4d6e6" />
            <path d="M60,40 L74,54 L60,52 L50,54 Z M150,28 L166,46 L150,44 L136,48 Z M260,48 L274,62 L260,60 L248,64 Z" fill="#fff" />
            <Ground id="gr-n" a="#f4f9fd" b="#cfe0ee" />
            <Pine x={30} s={0.9} snow color="#3b7a58" /><Pine x={64} s={0.7} snow color="#3b7a58" /><Pine x={300} s={0.95} snow color="#3b7a58" />
            <g transform="translate(236 92)">
              <circle cy="-6" r="13" fill="#fff" stroke="#b9cfdf" /><circle cy="-24" r="9" fill="#fff" stroke="#b9cfdf" />
              <circle cx="-3" cy="-26" r="1.2" fill="#222" /><circle cx="3" cy="-26" r="1.2" fill="#222" /><path d="M0,-24 L7,-22.5 L0,-21 Z" fill="#f58a2a" />
              <rect x="-9" y="-19" width="18" height="3" fill="#e0405a" />
            </g>
            {SPOTS.map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="13" ry="4" fill="#fff" opacity=".9" />)}
          </>
        )}

        {terrain === 'nuit' && (
          <>
            <Sky id="sk-t" a="#050a24" b="#1d2d62" />
            <g fill="#fff">{[[20, 16], [64, 44], [110, 20], [158, 58], [200, 24], [236, 70], [310, 18], [50, 84], [130, 90], [290, 82]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1.2 : 1.8} opacity={0.6 + (i % 4) * 0.1} />)}</g>
            <circle cx="262" cy="46" r="30" fill="#fff6c8" opacity=".18" /><circle cx="262" cy="46" r="20" fill="#fff6c8" />
            <circle cx="255" cy="40" r="3" fill="#e8dca0" /><circle cx="270" cy="52" r="4" fill="#e8dca0" />
            <ellipse cx="170" cy="112" rx="200" ry="26" fill="#133224" />
            <Ground id="gr-t" a="#1f4a3a" b="#0f2a20" />
            <Pine x={34} s={1} color="#0c2418" /><Pine x={70} s={0.75} color="#0c2418" /><Pine x={292} s={1.05} color="#0c2418" /><Pine x={322} s={0.7} color="#0c2418" />
            {[[40, 160], [300, 200], [24, 270], [310, 300], [150, 124]].map(([x, y], i) => (
              <g key={i} transform={`translate(${x} ${y})`}><path d="M-8,0 Q0,-14 8,0 Z" fill={i % 2 ? '#c06bff' : '#ff6b9a'} /><rect x="-2" y="0" width="4" height="6" fill="#e8dcc8" /><circle cx="-2" cy="-5" r="1.2" fill="#fff" /></g>
            ))}
          </>
        )}
      </svg>
      {terrain === 'neige' && FLAKES.map((f, i) => <span key={i} className={css.flake} style={{ left: `${f.left}%`, animationDelay: `${f.delay}s`, animationDuration: `${f.dur}s` }} />)}
      {(terrain === 'nuit' || (terrain === 'jardin' && night)) && FLIES.map((f, i) => <span key={i} className={css.firefly} style={{ left: `${f.left}%`, top: `${f.top}%`, animationDelay: `${f.delay}s` }} />)}
    </div>
  )
}
