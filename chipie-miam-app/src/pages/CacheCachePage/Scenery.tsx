import type { WorldId } from './levels'
import styles from './CacheCachePage.module.css'

interface Theme { sky: [string, string]; far: string; mid: string; ground: [string, string]; tuft: string; fence: string }

const THEMES: Record<WorldId, Theme> = {
  matin: { sky: ['#a8dcff', '#ffe9cf'], far: '#b5d8a4', mid: '#7fbd62', ground: ['#8fd05f', '#5ea53e'], tuft: '#4b9232', fence: '#f1dcb0' },
  midi: { sky: ['#62bdf7', '#d6f2ff'], far: '#9ecf8c', mid: '#63ac50', ground: ['#9bd45a', '#62a83c'], tuft: '#4a8c2e', fence: '#fff3d6' },
  couchant: { sky: ['#6a56a8', '#ffb070'], far: '#a4728a', mid: '#7d6a4c', ground: ['#b8924a', '#7c5c2c'], tuft: '#6b4c22', fence: '#d9a878' },
  nuit: { sky: ['#0b1236', '#34407a'], far: '#2b3766', mid: '#3c4c80', ground: ['#cfdcf5', '#8fa3cc'], tuft: '#7b91bd', fence: '#6a76a6' },
}

const noise = (i: number, k = 1) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return v - Math.floor(v)
}

/** Le jardin dessiné derrière les cachettes. */
export default function Scenery({ world, view = '0 0 300 380' }: { world: WorldId; view?: string }) {
  const t = THEMES[world]
  const night = world === 'nuit'
  return (
    <div className={styles.scenery} aria-hidden="true">
      <svg viewBox={view} preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
        <defs>
          <linearGradient id={`sky-${world}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={t.sky[0]} />
            <stop offset="100%" stopColor={t.sky[1]} />
          </linearGradient>
          <linearGradient id={`ground-${world}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={t.ground[0]} />
            <stop offset="100%" stopColor={t.ground[1]} />
          </linearGradient>
        </defs>
        <rect width="300" height="380" fill={`url(#sky-${world})`} />

        {night ? (
          <>
            {Array.from({ length: 40 }, (_, i) => <circle key={i} cx={noise(i) * 300} cy={noise(i, 2) * 90} r={0.5 + noise(i, 3)} fill="#fff" opacity={0.35 + noise(i, 4) * 0.65} />)}
            <circle cx="244" cy="34" r="18" fill="#fdf3c4" />
            <circle cx="252" cy="28" r="15" fill={t.sky[0]} />
          </>
        ) : (
          <>
            <circle cx={world === 'matin' ? 52 : world === 'midi' ? 240 : 212} cy={world === 'couchant' ? 88 : 36} r="30" fill="#fff3b0" opacity="0.4" />
            <circle cx={world === 'matin' ? 52 : world === 'midi' ? 240 : 212} cy={world === 'couchant' ? 88 : 36} r="18" fill={world === 'couchant' ? '#ffc25e' : '#fff0a0'} />
            {[[100, 30, 1], [190, 62, 0.7], [30, 80, 0.55]].map(([x, y, s], i) => (
              <g key={i} className={styles.cloud} style={{ animationDelay: `${-i * 7}s` }}>
                <g transform={`translate(${x} ${y}) scale(${s})`} fill="#fff" opacity="0.85">
                  <ellipse rx="26" ry="11" /><ellipse cx="-14" cy="4" rx="15" ry="9" /><ellipse cx="14" cy="-5" rx="15" ry="11" />
                </g>
              </g>
            ))}
          </>
        )}

        {/* collines et maison au loin */}
        <path d="M0 124 Q50 90 110 118 T230 108 T300 114 V380 H0 Z" fill={t.far} />
        <rect x="190" y="90" width="34" height="26" fill={night ? '#454d7a' : '#f6e6c8'} />
        <path d="M185 92 L207 72 L229 92 Z" fill={night ? '#2a2f55' : '#c25a40'} />
        <rect x="196" y="98" width="8" height="8" fill={night ? '#ffd96a' : '#8ac4e8'} />
        <rect x="211" y="98" width="8" height="18" fill="#8a5a34" />

        {/* arbres */}
        {[[24, 1], [64, 0.7], [270, 1.1], [150, 0.6]].map(([x, s], i) => (
          <g key={i} transform={`translate(${x} 142) scale(${s})`}>
            <rect x="-4" y="-26" width="8" height="30" fill="#7a5232" />
            <circle cy="-38" r="20" fill={t.mid} /><circle cx="-15" cy="-27" r="14" fill={t.mid} /><circle cx="15" cy="-28" r="15" fill={t.mid} />
            <circle cx="-6" cy="-45" r="7" fill="#fff" opacity={night ? 0.55 : 0.14} />
          </g>
        ))}

        {/* barrière */}
        <g fill={t.fence}>
          {Array.from({ length: 20 }, (_, i) => <path key={i} d={`M${i * 16 + 3} 150 V128 l4 -6 l4 6 V150 Z`} />)}
          <rect y="132" width="300" height="3" /><rect y="142" width="300" height="3" />
        </g>

        <path d="M0 148 Q75 140 150 148 T300 146 V380 H0 Z" fill={`url(#ground-${world})`} />

        {/* touffes d'herbe et fleurs */}
        {Array.from({ length: 34 }, (_, i) => {
          const x = noise(i, 7) * 300
          const y = 162 + noise(i, 8) * 212
          return (
            <g key={i}>
              <path d={`M${x - 5} ${y} q1 -7 2 -8 q2 4 2 7 q1 -10 3 -11 q2 5 1 11 q2 -7 4 -7 q0 4 -1 8 Z`} fill={t.tuft} />
              {!night && i % 3 === 0 && (
                <g transform={`translate(${x + 9} ${y - 3})`}>
                  {[0, 90, 180, 270].map(a => <circle key={a} cx={2.4 * Math.cos((a * Math.PI) / 180)} cy={2.4 * Math.sin((a * Math.PI) / 180)} r="2" fill={['#fff', '#ff9ec0', '#ffe14a', '#c9a6ff'][i % 4]} />)}
                  <circle r="1.4" fill="#f0a53a" />
                </g>
              )}
            </g>
          )
        })}
      </svg>

      {/* papillons le jour, neige et lucioles la nuit */}
      {night
        ? Array.from({ length: 22 }, (_, i) => (
          <i key={i} className={i < 15 ? styles.flake : styles.firefly} style={{ left: `${noise(i, 11) * 100}%`, top: `${i < 15 ? 0 : 35 + noise(i, 12) * 60}%`, animationDelay: `${-noise(i, 13) * 8}s` }} />
        ))
        : [0, 1, 2].map(i => (
          <span key={i} className={styles.butterfly} style={{ left: `${[12, 70, 44][i]}%`, top: `${[34, 26, 40][i]}%`, animationDelay: `${-i * 3}s` }}>
            <i style={{ background: ['#ffb340', '#ff7aa2', '#b58cff'][i] }} />
            <i style={{ background: ['#ffb340', '#ff7aa2', '#b58cff'][i] }} />
          </span>
        ))}
    </div>
  )
}
