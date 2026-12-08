import type { HideoutKind } from './levels'

const LEAVES: [number, number, number][] = [
  [22, 66, 18], [78, 66, 18], [34, 46, 20], [66, 46, 20], [50, 32, 19], [50, 62, 25], [30, 72, 16], [70, 72, 16], [50, 74, 18],
]

/** Une cachette dessinée (le bas touche le sol à y = 90). */
export default function Hideout({ kind }: { kind: HideoutKind }) {
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" style={{ display: 'block', overflow: 'visible' }} aria-hidden="true">
      {kind === 'bush' && (
        <g>
          {LEAVES.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={i % 3 === 0 ? '#3f8f34' : i % 3 === 1 ? '#4ea53f' : '#5db848'} />)}
          {[[36, 40], [62, 34], [26, 62], [72, 60], [50, 52], [44, 74]].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx="7" ry="3.5" fill="#8fd96c" opacity="0.8" transform={`rotate(${i % 2 ? 35 : -35} ${x} ${y})`} />
          ))}
          {[[28, 52], [68, 70], [58, 40]].map(([x, y], i) => (
            <g key={i}>
              {[0, 72, 144, 216, 288].map(a => <circle key={a} cx={x + 4 * Math.cos((a * Math.PI) / 180)} cy={y + 4 * Math.sin((a * Math.PI) / 180)} r="3" fill={i === 1 ? '#ffd1e0' : '#fff'} />)}
              <circle cx={x} cy={y} r="2.4" fill="#ffcc33" />
            </g>
          ))}
        </g>
      )}
      {kind === 'pot' && (
        <g>
          <path d="M16 34 L84 34 L74 90 Q50 95 26 90 Z" fill="#cf6f43" />
          <path d="M60 36 L84 34 L74 90 L62 92 Z" fill="#b25a33" />
          <rect x="10" y="22" width="80" height="16" rx="5" fill="#e08256" />
          <rect x="10" y="32" width="80" height="6" rx="3" fill="#b25a33" />
          <path d="M26 56 q12 9 24 0 q12 -9 24 0" stroke="#f4c09a" strokeWidth="4" fill="none" strokeLinecap="round" />
          <ellipse cx="30" cy="48" rx="4" ry="12" fill="rgba(255,255,255,0.18)" />
        </g>
      )}
      {kind === 'basket' && (
        <g>
          <path d="M20 36 Q50 -4 80 36" stroke="#a9743f" strokeWidth="7" fill="none" />
          <path d="M12 38 L88 38 L78 90 Q50 96 22 90 Z" fill="#c9924f" />
          {[48, 60, 72, 83].map((y, row) => (
            <g key={y}>
              {[0, 1, 2, 3, 4, 5].map(i => <ellipse key={i} cx={22 + i * 11.4 + (row % 2) * 5} cy={y} rx="5.6" ry="4.4" fill="#e0b070" />)}
            </g>
          ))}
          <rect x="8" y="32" width="84" height="10" rx="5" fill="#a9743f" />
          <path d="M60 34 q8 14 22 10 q-4 -14 -22 -10 Z" fill="#e5483c" />
        </g>
      )}
      {kind === 'pumpkin' && (
        <g>
          <ellipse cx="28" cy="60" rx="22" ry="31" fill="#e0701f" />
          <ellipse cx="72" cy="60" rx="22" ry="31" fill="#e0701f" />
          <ellipse cx="40" cy="60" rx="21" ry="33" fill="#f2862c" />
          <ellipse cx="60" cy="60" rx="21" ry="33" fill="#f2862c" />
          <ellipse cx="50" cy="60" rx="17" ry="34" fill="#ff9a3c" />
          <path d="M47 28 Q46 14 58 10 L62 17 Q54 19 55 28 Z" fill="#5a7a2c" />
          <path d="M57 24 Q76 8 82 24 Q68 30 57 24 Z" fill="#4ea53f" />
          <ellipse cx="38" cy="48" rx="5" ry="14" fill="rgba(255,255,255,0.2)" />
        </g>
      )}
      {kind === 'box' && (
        <g>
          <rect x="16" y="36" width="68" height="55" rx="3" fill="#c99a63" />
          <rect x="62" y="36" width="22" height="55" fill="#b3854f" />
          <path d="M16 36 L8 22 L46 24 L50 36 Z" fill="#dcb27c" />
          <path d="M84 36 L93 24 L54 22 L50 36 Z" fill="#d1a56e" />
          <rect x="44" y="36" width="12" height="55" fill="#e9cf9f" opacity="0.7" />
          <path d="M24 78 v-11 m0 0 l-4 5 m4 -5 l4 5" stroke="#7a5a34" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <ellipse cx="70" cy="62" rx="6" ry="9" fill="#7a5a34" opacity="0.35" />
        </g>
      )}
      {kind === 'snow' && (
        <g>
          <path d="M6 90 Q8 54 32 52 Q36 24 58 30 Q78 34 76 56 Q96 60 94 90 Z" fill="#f4f9ff" />
          <path d="M62 56 Q96 60 94 90 L54 91 Q70 76 62 56 Z" fill="#cfdff4" />
          <ellipse cx="42" cy="44" rx="9" ry="5" fill="#fff" />
          {[[24, 70], [46, 62], [58, 78], [34, 82], [74, 74]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.2" fill="#b9cdea" />)}
          <path d="M50 30 l0 -14 m0 6 l-7 -6 m7 3 l8 -7" stroke="#7a5a3a" strokeWidth="3" fill="none" strokeLinecap="round" />
        </g>
      )}
    </svg>
  )
}

/** Les oreilles de Chipie qui dépassent d'une cachette. */
export function Ears() {
  return (
    <svg viewBox="0 0 100 60" width="100%" height="100%" style={{ display: 'block', overflow: 'visible' }} aria-hidden="true">
      {[-1, 1].map(side => (
        <g key={side} transform={`translate(${50 + side * 15} 34) rotate(${side * 28})`}>
          <ellipse cx="0" cy="0" rx="10" ry="27" fill="#171a22" stroke="rgba(190,205,255,0.45)" strokeWidth="1.2" />
          <ellipse cx="0" cy="2" rx="4.5" ry="18" fill="#7a5844" />
        </g>
      ))}
      <ellipse cx="50" cy="54" rx="22" ry="12" fill="#171a22" />
    </svg>
  )
}
