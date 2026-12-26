import type { Kind } from './taupe'

interface RabbitProps { fur: string; inner: string; line: string; closed?: boolean; baby?: boolean; bow?: boolean }

function Rabbit({ fur, inner, line, closed, baby, bow }: RabbitProps) {
  return (
    <g transform={baby ? 'translate(50 110) scale(.74) translate(-50 -110)' : undefined}>
      <ellipse cx="50" cy="110" rx="30" ry="16" fill={fur} stroke={line} strokeWidth="2.5" />
      <ellipse cx="33" cy="34" rx="11" ry="29" transform="rotate(-8 33 34)" fill={fur} stroke={line} strokeWidth="2.5" />
      <ellipse cx="67" cy="34" rx="11" ry="29" transform="rotate(8 67 34)" fill={fur} stroke={line} strokeWidth="2.5" />
      <ellipse cx="33" cy="36" rx="5.5" ry="21" transform="rotate(-8 33 36)" fill={inner} />
      <ellipse cx="67" cy="36" rx="5.5" ry="21" transform="rotate(8 67 36)" fill={inner} />
      <ellipse cx="50" cy="76" rx="35" ry="30" fill={fur} stroke={line} strokeWidth="2.5" />
      <ellipse cx="27" cy="83" rx="6.5" ry="4.2" fill="#ff9db4" opacity=".65" />
      <ellipse cx="73" cy="83" rx="6.5" ry="4.2" fill="#ff9db4" opacity=".65" />
      {closed ? (
        <>
          <path d="M30,73 Q37,80 44,73" fill="none" stroke={line} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M56,73 Q63,80 70,73" fill="none" stroke={line} strokeWidth="2.8" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="37" cy="72" r="5" fill="#2a1a10" /><circle cx="35.5" cy="70.3" r="1.7" fill="#fff" />
          <circle cx="63" cy="72" r="5" fill="#2a1a10" /><circle cx="61.5" cy="70.3" r="1.7" fill="#fff" />
        </>
      )}
      <ellipse cx="50" cy="81" rx="4.2" ry="3" fill="#f06f8f" />
      <path d="M50,84 V86 M50,86 Q45,91 41,87 M50,86 Q55,91 59,87" fill="none" stroke={line} strokeWidth="2" strokeLinecap="round" />
      {bow && <path d="M64,50 L76,44 L76,58 Z M64,50 L52,44 L52,58 Z" fill="#ff6b9a" stroke={line} strokeWidth="1.8" strokeLinejoin="round" transform="translate(6 -4) scale(.8)" />}
    </g>
  )
}

function Carrot() {
  return (
    <g>
      <ellipse cx="38" cy="26" rx="6" ry="17" transform="rotate(-28 38 26)" fill="#4cb050" stroke="#2d7a31" strokeWidth="2" />
      <ellipse cx="50" cy="20" rx="6.5" ry="19" fill="#5cc460" stroke="#2d7a31" strokeWidth="2" />
      <ellipse cx="62" cy="26" rx="6" ry="17" transform="rotate(28 62 26)" fill="#4cb050" stroke="#2d7a31" strokeWidth="2" />
      <path d="M22,46 Q50,32 78,46 L58,110 Q50,118 42,110 Z" fill="#f58a2a" stroke="#b9560f" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M32,64 H42 M58,82 H69 M40,92 H48" stroke="#c9660f" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="42" cy="58" r="3.6" fill="#2a1a10" /><circle cx="58" cy="58" r="3.6" fill="#2a1a10" />
      <circle cx="41" cy="56.8" r="1.2" fill="#fff" /><circle cx="57" cy="56.8" r="1.2" fill="#fff" />
      <path d="M44,67 Q50,74 56,67" fill="none" stroke="#7a3a08" strokeWidth="2.2" strokeLinecap="round" />
      <ellipse cx="34" cy="66" rx="4" ry="2.6" fill="#ff9db4" opacity=".7" /><ellipse cx="66" cy="66" rx="4" ry="2.6" fill="#ff9db4" opacity=".7" />
    </g>
  )
}

function Mole() {
  return (
    <g>
      <ellipse cx="50" cy="110" rx="32" ry="16" fill="#7a5a48" stroke="#4a3326" strokeWidth="2.5" />
      <ellipse cx="50" cy="74" rx="37" ry="33" fill="#7a5a48" stroke="#4a3326" strokeWidth="2.5" />
      <path d="M26,52 Q50,24 74,52 Z" fill="#ffd54a" stroke="#b8860b" strokeWidth="2.4" strokeLinejoin="round" />
      <rect x="22" y="50" width="56" height="7" rx="3" fill="#ffc21a" stroke="#b8860b" strokeWidth="2" />
      <ellipse cx="50" cy="88" rx="18" ry="13" fill="#a07a64" />
      <path d="M50,76 l3,5 l-3,3 l-3,-3 Z" fill="#f08fa8" stroke="#c05878" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="35" cy="68" r="3.4" fill="#1a1008" /><circle cx="65" cy="68" r="3.4" fill="#1a1008" />
      <path d="M26,62 L43,66 M74,62 L57,66" stroke="#2a1a10" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M38,91 Q50,102 62,91" fill="#3a1a1a" stroke="#2a1008" strokeWidth="2" strokeLinejoin="round" />
      <path d="M45,93 v4 h4 v-3 M51,93.5 v3.5 h4 v-4" fill="#fff" stroke="#fff" strokeWidth="1" />
    </g>
  )
}

function Heart() {
  return (
    <g>
      <path d="M50,108 C6,76 14,32 50,56 C86,32 94,76 50,108 Z" fill="#ff5a7a" stroke="#c0304e" strokeWidth="3" strokeLinejoin="round" />
      <ellipse cx="30" cy="56" rx="6" ry="9" transform="rotate(-30 30 56)" fill="#fff" opacity=".55" />
      <circle cx="40" cy="72" r="3.6" fill="#2a1a10" /><circle cx="60" cy="72" r="3.6" fill="#2a1a10" />
      <circle cx="39" cy="70.8" r="1.2" fill="#fff" /><circle cx="59" cy="70.8" r="1.2" fill="#fff" />
      <path d="M44,81 Q50,88 56,81" fill="none" stroke="#7a1030" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  )
}

/** Personnage qui sort d'un trou (dessin 100 × 120) */
export default function Visitor({ kind }: { kind: Kind }) {
  return (
    <svg viewBox="0 0 100 120" width="100%" height="100%" aria-hidden="true" focusable="false">
      {kind === 'awake' && <Rabbit fur="#f3ece0" inner="#f7b6c6" line="#5b4636" />}
      {kind === 'sleep' && <Rabbit fur="#e6e0f0" inner="#d9bfe8" line="#4a3f66" closed />}
      {kind === 'gold' && <Rabbit fur="#ffd54a" inner="#fff0a8" line="#a8740a" bow />}
      {kind === 'baby' && <Rabbit fur="#fbe3cf" inner="#ffc2d1" line="#6b4a38" bow />}
      {kind === 'carrot' && <Carrot />}
      {kind === 'mole' && <Mole />}
      {kind === 'heart' && <Heart />}
    </svg>
  )
}
