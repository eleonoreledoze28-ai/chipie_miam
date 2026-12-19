import type { Ref } from 'react'
import type { Act } from './life'
import css from './Bunny.module.css'

export type BunnyMood = 'excited' | 'happy' | 'content' | 'neutral' | 'sad'

interface Props {
  ref?: Ref<SVGSVGElement>
  pose: Act
  mood: BunnyMood
  accessory?: string | null
  /** chapeau de fête (anniversaire) */
  party?: boolean
  className?: string
}

const FUR = '#4b3527'
const FUR_DARK = '#33231a'
const FUR_LIGHT = '#69503c'
const BELLY = '#e6d4bb'
const PINK = '#eba3ab'

const CLOSED: Act[] = ['sleep', 'pet', 'groom', 'yawn']

/** Chipie dessinée en vectoriel, de profil, tournée vers la droite. Les poses sont animées en CSS. */
export default function Bunny({ ref, pose, mood, accessory, party, className }: Props) {
  const happy = mood === 'happy' || mood === 'excited'
  const sad = mood === 'sad'
  const closed = CLOSED.includes(pose)
  const blissful = pose === 'pet' || pose === 'groom'
  const chewing = pose === 'eat' || pose === 'graze' || pose === 'drink'

  return (
    <svg
      ref={ref}
      viewBox="0 0 200 190"
      className={[css.root, css['pose_' + pose], css['mood_' + mood], className].filter(Boolean).join(' ')}
      aria-hidden="true"
    >
      <ellipse className={css.shadow} cx="92" cy="180" rx="68" ry="7" fill="rgba(0,0,0,0.22)" />

      {/* corps */}
      <g className={css.torso}>
        <circle cx="33" cy="134" r="11.5" fill="#f6efe3" />
        <circle cx="30" cy="131" r="5" fill="#fff" opacity="0.8" />
        <path className={css.hindFoot} d="M42 177 Q40 166 60 166 L102 168 Q116 170 103 178 Z" fill={FUR_DARK} />
        <ellipse cx="92" cy="132" rx="60" ry="41" fill={FUR} />
        <ellipse cx="74" cy="138" rx="37" ry="33" fill={FUR_LIGHT} opacity="0.55" />
        <path d="M44 150 Q60 120 92 118" stroke={FUR_DARK} strokeWidth="2" fill="none" opacity="0.35" strokeLinecap="round" />
        <ellipse cx="128" cy="140" rx="22" ry="27" fill={FUR} />
        <path d="M126 122 Q140 134 132 160 Q122 156 120 140 Z" fill={BELLY} opacity="0.95" />
      </g>

      {/* tête (avec les oreilles) */}
      <g className={css.head}>
        {/* oreille du fond */}
        <g className={css.earFar}>
          <ellipse cx="140" cy="52" rx="9.5" ry="33" fill={FUR_DARK} />
          <ellipse cx="140" cy="54" rx="4.6" ry="25" fill={PINK} opacity="0.55" />
        </g>
        <ellipse cx="149" cy="99" rx="30" ry="26" fill={FUR} />
        <ellipse cx="146" cy="108" rx="25" ry="18" fill={FUR} />
        <ellipse cx="167" cy="108" rx="16" ry="12.5" fill={BELLY} className={css.muzzle} />
        <ellipse cx="156" cy="86" rx="14" ry="7" fill={FUR_LIGHT} opacity="0.4" />

        {/* oreille de devant */}
        <g className={css.earNear}>
          <ellipse cx="157" cy="50" rx="10.5" ry="35" fill={FUR} />
          <ellipse cx="157" cy="53" rx="5.2" ry="27" fill={PINK} opacity="0.62" />
          <path d="M153 20 Q157 17 161 20" stroke={FUR_LIGHT} strokeWidth="2" fill="none" opacity="0.5" strokeLinecap="round" />
        </g>

        {/* joue rose */}
        <ellipse cx="156" cy="110" rx="8" ry="4.5" fill="#ff8aa0" opacity={happy || blissful ? 0.5 : 0.22} />

        {/* œil */}
        {closed ? (
          <path
            d={blissful || happy ? 'M153 96 Q160 88.5 167 96' : 'M153 93 Q160 99 167 93'}
            stroke="#150e0a" strokeWidth="2.6" fill="none" strokeLinecap="round"
          />
        ) : (
          <g className={css.eye}>
            <ellipse cx="160" cy={sad ? 95 : 93} rx="6.2" ry="7" fill="#150e0a" />
            <g className={css.pupil}>
              <circle cx="158" cy={sad ? 92 : 90.2} r="2.5" fill="#fff" />
              <circle cx="162.2" cy={sad ? 97.5 : 95.6} r="1.1" fill="#fff" opacity="0.85" />
            </g>
          </g>
        )}
        {sad && !closed && <path d="M152 83 Q160 87 168 90" stroke={FUR_DARK} strokeWidth="2.6" fill="none" strokeLinecap="round" />}
        {pose === 'meh' && !closed && <path d="M152 86 L168 90" stroke={FUR_DARK} strokeWidth="2.6" strokeLinecap="round" />}

        {/* museau */}
        <g className={css.nose}>
          <ellipse cx="181" cy="102" rx="4.4" ry="3.3" fill={PINK} />
          <ellipse cx="180" cy="101" rx="1.5" ry="1" fill="#fff" opacity="0.6" />
        </g>
        <g className={css.mouth}>
          {pose === 'yawn' ? (
            <ellipse cx="177" cy="114" rx="6.5" ry="8" fill="#5b1f2a" />
          ) : chewing ? (
            <path d="M181 106 L181 109 M181 109 Q177 114 172 112" stroke={FUR_DARK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
          ) : sad || pose === 'meh' ? (
            <path d="M181 106 L181 109 M181 109 Q177 107 172 112" stroke={FUR_DARK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
          ) : happy ? (
            <path d="M181 106 L181 109 M181 109 Q177 118 170 112" stroke={FUR_DARK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
          ) : (
            <path d="M181 106 L181 109 M181 109 Q177 113 172 111.5" stroke={FUR_DARK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
          )}
        </g>
        <g stroke="#fff" strokeWidth="1" opacity="0.55" strokeLinecap="round" className={css.whiskers}>
          <line x1="174" y1="108" x2="198" y2="103" />
          <line x1="174" y1="110" x2="199" y2="111" />
          <line x1="173" y1="112" x2="196" y2="119" />
        </g>

        {/* accessoires de tête */}
        {accessory === 'top_hat' && (
          <g>
            <ellipse cx="148" cy="74" rx="22" ry="5" fill="#1e1e26" />
            <rect x="134" y="48" width="28" height="27" rx="3" fill="#2a2a34" />
            <rect x="134" y="64" width="28" height="6" fill="#c0392b" />
            <ellipse cx="148" cy="48" rx="14" ry="3.6" fill="#3a3a46" />
          </g>
        )}
        {accessory === 'flower_crown' && (
          <g>
            <path d="M126 82 Q148 68 172 84" stroke="#4a9a3a" strokeWidth="4" fill="none" strokeLinecap="round" />
            {[[130, 80, '#ff7aa8'], [142, 74, '#ffd23f'], [155, 74, '#fff'], [167, 79, '#ff7aa8']].map(([x, y, c], i) => (
              <g key={i}>
                {[0, 72, 144, 216, 288].map(a => (
                  <circle key={a} cx={(x as number) + 4.2 * Math.cos((a * Math.PI) / 180)} cy={(y as number) + 4.2 * Math.sin((a * Math.PI) / 180)} r="3.2" fill={c as string} />
                ))}
                <circle cx={x as number} cy={y as number} r="2.4" fill="#f59e0b" />
              </g>
            ))}
          </g>
        )}
        {accessory === 'glasses' && (
          <g fill="rgba(180,220,255,0.25)" stroke="#2b2b2b" strokeWidth="2.2">
            <circle cx="160" cy="93" r="11" />
            <path d="M149 91 L134 86" fill="none" strokeLinecap="round" />
            <path d="M171 95 L180 98" fill="none" strokeLinecap="round" />
          </g>
        )}
        {party && (
          <g>
            <path d="M136 80 L150 38 L166 80 Z" fill="#ff6b8b" />
            <path d="M141 66 L159 66 M144 55 L156 55" stroke="#ffd84a" strokeWidth="3" strokeLinecap="round" />
            <circle cx="150" cy="37" r="4.5" fill="#ffd84a" />
          </g>
        )}
      </g>

      {/* patte avant */}
      <g className={css.frontLeg}>
        <rect x="124" y="140" width="18" height="35" rx="9" fill={FUR} />
        <ellipse cx="139" cy="175" rx="14.5" ry="6.6" fill={FUR_DARK} stroke={FUR_LIGHT} strokeWidth="1.4" />
        <path d="M130 172 L130 176 M136 171.5 L136 176.5 M142 172 L142 176" stroke="#7a6048" strokeWidth="1.2" opacity="0.6" />
      </g>

      {/* accessoires de cou */}
      {accessory === 'bow_tie' && (
        <g transform="translate(136 125)">
          <path d="M0 0 L-14 -9 L-14 9 Z M0 0 L14 -9 L14 9 Z" fill="#d6304a" />
          <circle r="4.4" fill="#a8203a" />
        </g>
      )}
      {accessory === 'scarf' && (
        <g>
          <path d="M118 118 Q138 130 156 116 L158 128 Q138 142 117 130 Z" fill="#cc3b3b" />
          <path d="M128 130 L124 160 L138 158 L138 134 Z" fill="#b02f2f" />
          <path d="M118 124 Q138 136 157 122" stroke="#fff" strokeWidth="2.2" fill="none" opacity="0.6" strokeDasharray="5 5" />
        </g>
      )}
      {accessory === 'bandana' && (
        <g>
          <path d="M117 117 Q138 128 158 114 L150 138 Q138 150 126 136 Z" fill="#1f5fbf" />
          <circle cx="132" cy="128" r="1.8" fill="#fff" /><circle cx="141" cy="132" r="1.8" fill="#fff" />
          <circle cx="147" cy="124" r="1.8" fill="#fff" /><circle cx="136" cy="138" r="1.8" fill="#fff" />
        </g>
      )}

      {pose === 'sleep' && (
        <g className={css.zzz} fill="#fff" stroke="#6a7bd0" strokeWidth="0.6" fontWeight="800" fontFamily="system-ui,sans-serif">
          <text x="176" y="62" fontSize="16" className={css.z1}>z</text>
          <text x="186" y="44" fontSize="20" className={css.z2}>Z</text>
          <text x="172" y="26" fontSize="24" className={css.z3}>Z</text>
        </g>
      )}
    </svg>
  )
}
