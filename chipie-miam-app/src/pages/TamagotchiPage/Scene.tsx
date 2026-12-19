import { useId, type ReactNode } from 'react'
import { celestial, lightAt, type SceneWeather } from './skyLight'
import type { Season } from './tamagotchiData'
import css from './Scene.module.css'

interface Props {
  hour: number
  season: Season
  weather: SceneWeather
  background: string | null
  decorations: string[]
  /** 0 à 1 : niveau d'eau dans la gamelle */
  bowl: number
  /** 0 à 1 : foin dans la mangeoire */
  hay: number
  /** Chipie et ce qui bouge devant le décor du fond */
  children?: ReactNode
  /** éléments au premier plan (au-dessus de Chipie, sous la lumière) */
  foreground?: ReactNode
}

const W = 400
const H = 320
export const BOWL_PX = 250
export const RACK_PX = 342

const GROUND: Record<Season, [string, string]> = {
  printemps: ['#93d96d', '#5aa84a'],
  ete: ['#7fcb45', '#4c9a2a'],
  automne: ['#b09a5c', '#7f6b3c'],
  hiver: ['#f4f8fc', '#cddae8'],
}
const FOLIAGE: Record<Season, [string, string]> = {
  printemps: ['#6cc872', '#3f9d4a'],
  ete: ['#4aa83f', '#2d7d2f'],
  automne: ['#ee9230', '#c0561e'],
  hiver: ['#8a7767', '#6b5a4a'],
}

// Nombres pseudo-aléatoires stables : le décor ne bouge pas à chaque affichage
const rnd = (i: number, k = 1) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return x - Math.floor(x)
}

function Cloud({ x, y, s, tone, dur, delay }: { x: number; y: number; s: number; tone: string; dur: number; delay: number }) {
  return (
    <g className={css.cloud} style={{ animationDuration: `${dur}s`, animationDelay: `${delay}s` }}>
      <g transform={`translate(${x} ${y}) scale(${s})`} fill={tone}>
        <ellipse cx="0" cy="0" rx="34" ry="13" />
        <circle cx="-12" cy="-9" r="14" />
        <circle cx="10" cy="-13" r="17" />
        <circle cx="24" cy="-4" r="11" />
      </g>
    </g>
  )
}

function RoundTree({ x, y, s, c1, c2, snow, blossom }: { x: number; y: number; s: number; c1: string; c2: string; snow?: boolean; blossom?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-6 0 L-4 -46 L4 -46 L6 0 Z" fill="#6b4a32" />
      <path d="M2 0 L4 -46 L6 -40 L8 0 Z" fill="#553a27" />
      <circle cx="-17" cy="-62" r="25" fill={c2} />
      <circle cx="17" cy="-64" r="26" fill={c2} />
      <circle cx="0" cy="-82" r="28" fill={c1} />
      <circle cx="-8" cy="-60" r="24" fill={c1} />
      <circle cx="-9" cy="-92" r="10" fill="#fff" opacity="0.12" />
      {blossom && [[-20, -70], [14, -86], [22, -60], [-6, -98], [4, -64]].map(([bx, by], i) => <circle key={i} cx={bx} cy={by} r="3.2" fill="#ffd6e4" />)}
      {snow && <path d="M-40 -64 Q-18 -92 0 -108 Q22 -94 44 -66 Q20 -76 0 -76 Q-22 -76 -40 -64 Z" fill="#fff" opacity="0.9" />}
    </g>
  )
}

function Pine({ x, y, s, c1, c2, snow }: { x: number; y: number; s: number; c1: string; c2: string; snow?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-4" y="-14" width="8" height="16" fill="#5b3f2a" />
      <path d="M0 -112 L-30 -56 L-12 -58 L-38 -10 L38 -10 L12 -58 L30 -56 Z" fill={c2} />
      <path d="M0 -112 L-18 -62 L-7 -63 L-24 -30 L0 -30 Z" fill={c1} />
      {snow && <path d="M0 -112 L-14 -80 Q0 -86 14 -80 Z M-22 -50 Q0 -58 22 -50 L26 -44 L-26 -44 Z" fill="#fff" opacity="0.92" />}
    </g>
  )
}

function Flower({ x, y, c, s = 1 }: { x: number; y: number; c: string; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 0 Q1 -8 0 -14" stroke="#3f8a35" strokeWidth="1.8" fill="none" />
      <ellipse cx="-3.4" cy="-6" rx="3.6" ry="1.5" fill="#4aa83f" transform="rotate(-25 -3.4 -6)" />
      {[0, 72, 144, 216, 288].map(a => <ellipse key={a} cx="0" cy="-19" rx="2.6" ry="4.4" fill={c} transform={`rotate(${a} 0 -15)`} />)}
      <circle cx="0" cy="-15" r="2.3" fill="#ffcf40" />
    </g>
  )
}

function Mushroom({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-4 0 Q-6 -10 -3 -14 L3 -14 Q6 -10 4 0 Z" fill="#f4ead6" />
      <path d="M-15 -13 Q0 -34 15 -13 Q0 -9 -15 -13 Z" fill="#d93a3a" />
      <circle cx="-5" cy="-19" r="2.4" fill="#fff" /><circle cx="5" cy="-22" r="2" fill="#fff" /><circle cx="8" cy="-16" r="1.6" fill="#fff" />
    </g>
  )
}

function Lantern({ x, y, lit }: { x: number; y: number; lit: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <line x1="0" y1="-30" x2="0" y2="-8" stroke="#5b4636" strokeWidth="1.6" />
      <path d="M-7 -8 L7 -8 L9 14 L-9 14 Z" fill={lit ? '#ffcf6b' : '#d9534f'} stroke="#7a2a24" strokeWidth="1.6" />
      <rect x="-9" y="-11" width="18" height="4" rx="1.5" fill="#7a2a24" />
      <rect x="-9" y="14" width="18" height="4" rx="1.5" fill="#7a2a24" />
      <path d="M-4 -4 L-5 12 M4 -4 L5 12" stroke="#7a2a24" strokeWidth="1" opacity="0.5" />
    </g>
  )
}

function Butterfly({ cls, c }: { cls: string; c: string }) {
  return (
    <g className={cls}>
      <g className={css.flap}>
        <ellipse cx="-5" cy="-2" rx="6" ry="4.5" fill={c} transform="rotate(-20 -5 -2)" />
        <ellipse cx="5" cy="-2" rx="6" ry="4.5" fill={c} transform="rotate(20 5 -2)" />
        <ellipse cx="-4" cy="3" rx="4" ry="3" fill={c} opacity="0.8" />
        <ellipse cx="4" cy="3" rx="4" ry="3" fill={c} opacity="0.8" />
      </g>
      <rect x="-0.8" y="-5" width="1.6" height="10" rx="0.8" fill="#4b3527" />
    </g>
  )
}

export default function Scene({ hour, season, weather, background, decorations, bowl, hay, children, foreground }: Props) {
  const uid = useId().replace(/:/g, '')
  const forcedNight = background === 'bg_night'
  const light = lightAt(forcedNight ? 23.2 : hour)
  const sky = celestial(forcedNight ? 23.2 : hour)
  const night = light.night
  const stormy = weather === 'orage'
  const rainy = weather === 'pluie' || stormy
  const snowy = weather === 'neige'
  const cloudy = weather !== 'soleil'
  const dimSky = rainy ? 0.55 : cloudy ? 0.22 : 0

  const beach = background === 'bg_beach'
  const forest = background === 'bg_forest'
  const garden = background === 'bg_garden'
  const [g1, g2] = beach ? ['#f3dfa8', '#dcb86a'] : forest ? ['#5a9a52', '#356f3e'] : snowy && season !== 'hiver' ? GROUND[season] : GROUND[season]
  const [f1, f2] = forest ? ['#2f7d46', '#1e5b34'] : FOLIAGE[season]
  const winter = season === 'hiver'
  const autumn = season === 'automne'
  const has = (id: string) => decorations.includes(id)
  const litLamps = night > 0.35

  // Position du soleil / de la lune
  const bx = 50 + sky.p * 300
  const by = 150 - Math.sin(sky.p * Math.PI) * 112
  const bodyAlpha = (sky.body === 'sun' ? 1 - night : 0.4 + night * 0.6) * (rainy ? 0.25 : cloudy ? 0.7 : 1)

  const cloudTone = night > 0.5 ? '#3a4272' : rainy ? '#7d8796' : cloudy ? '#dfe6ee' : '#ffffff'
  const cloudAlpha = night > 0.5 ? 0.55 : 0.92

  return (
    <div className={css.scene}>
      <svg className={css.layer} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={light.top} />
            <stop offset="1" stopColor={light.bottom} />
          </linearGradient>
          <linearGradient id={`${uid}gr`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={g1} />
            <stop offset="1" stopColor={g2} />
          </linearGradient>
          <radialGradient id={`${uid}sun`}>
            <stop offset="0" stopColor="#fff7c8" />
            <stop offset="0.35" stopColor="#ffe27a" stopOpacity="0.9" />
            <stop offset="1" stopColor="#ffd25a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}moon`}>
            <stop offset="0" stopColor="#fffbe8" />
            <stop offset="0.4" stopColor="#f4efd2" stopOpacity="0.55" />
            <stop offset="1" stopColor="#dcd7ff" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width={W} height={H} fill={`url(#${uid}sky)`} />

        {/* étoiles */}
        <g opacity={Math.max(0, (night - 0.25) / 0.75)}>
          {Array.from({ length: 34 }, (_, i) => (
            <circle key={i} cx={rnd(i) * W} cy={rnd(i, 2) * 150} r={0.6 + rnd(i, 3) * 1.4} fill="#fff"
              className={css.twinkle} style={{ animationDelay: `${rnd(i, 4) * 3}s` }} />
          ))}
        </g>

        {/* soleil ou lune */}
        <g opacity={bodyAlpha}>
          {sky.body === 'sun' ? (
            <>
              <circle cx={bx} cy={by} r="54" fill={`url(#${uid}sun)`} />
              <circle cx={bx} cy={by} r="17" fill="#fff4b0" />
            </>
          ) : (
            <>
              <circle cx={bx} cy={by} r={forcedNight ? 62 : 46} fill={`url(#${uid}moon)`} />
              <circle cx={bx} cy={by} r={forcedNight ? 22 : 16} fill="#fbf6df" />
              <circle cx={bx - 5} cy={by - 3} r="3.2" fill="#e5deb8" /><circle cx={bx + 5} cy={by + 5} r="2.2" fill="#e5deb8" />
            </>
          )}
        </g>

        {/* nuages */}
        {(cloudy || night < 0.5) && (
          <g opacity={cloudAlpha}>
            <Cloud x={70} y={58} s={cloudy ? 1.3 : 0.9} tone={cloudTone} dur={90} delay={-10} />
            <Cloud x={250} y={36} s={cloudy ? 1.5 : 0.7} tone={cloudTone} dur={110} delay={-50} />
            {cloudy && <Cloud x={330} y={88} s={1.1} tone={cloudTone} dur={80} delay={-30} />}
            {rainy && <Cloud x={160} y={78} s={1.6} tone={cloudTone} dur={100} delay={-70} />}
          </g>
        )}

        {/* collines lointaines */}
        {beach ? (
          <g>
            <rect y="176" width={W} height="44" fill="#4aa8d8" />
            <rect y="176" width={W} height="44" fill="#ffffff" opacity={0.12 * (1 - night)} />
            <path d="M0 176 H400" stroke="#fff" strokeWidth="1.5" opacity="0.5" />
            {Array.from({ length: 7 }, (_, i) => <path key={i} className={css.wave} style={{ animationDelay: `${i * 0.6}s` }} d={`M${20 + i * 55} ${186 + (i % 3) * 9} q10 -5 20 0 t20 0`} stroke="#fff" strokeWidth="1.6" fill="none" opacity="0.55" />)}
          </g>
        ) : (
          <g>
            <path d="M0 196 Q60 150 140 184 T270 176 T400 186 V230 H0 Z" fill={forest ? '#3b6f55' : winter ? '#dfe8f2' : autumn ? '#b5875a' : '#6fbf73'} opacity="0.7" />
            <path d="M0 212 Q80 176 170 204 T330 196 T400 210 V240 H0 Z" fill={forest ? '#2f6347' : winter ? '#cbd9e8' : autumn ? '#a07546' : '#58ad5f'} opacity="0.9" />
          </g>
        )}

        {/* arbres du fond */}
        {forest ? (
          <g>
            <Pine x={40} y={232} s={1.15} c1="#2f7d46" c2="#1e5b34" snow={winter} />
            <Pine x={104} y={226} s={0.85} c1="#2f7d46" c2="#1e5b34" snow={winter} />
            <Pine x={298} y={226} s={0.9} c1="#2f7d46" c2="#1e5b34" snow={winter} />
            <Pine x={364} y={234} s={1.2} c1="#2f7d46" c2="#1e5b34" snow={winter} />
            <rect y="170" width={W} height="60" fill="#cfe3d8" opacity={0.16 * (1 - night * 0.6)} className={css.fog} />
          </g>
        ) : beach ? (
          <g transform="translate(46 232)">
            <path d="M0 0 Q6 -40 -2 -88" stroke="#8a6340" strokeWidth="7" fill="none" strokeLinecap="round" />
            {[-70, -32, 8, 46, 84].map((a, i) => <path key={i} d="M-2 -88 Q22 -112 54 -92 Q24 -100 -2 -88" fill="#3f9b4a" transform={`rotate(${a - 10} -2 -88)`} />)}
            <circle cx="-6" cy="-84" r="4" fill="#6b4a32" /><circle cx="2" cy="-82" r="4" fill="#6b4a32" />
          </g>
        ) : (
          <g>
            <RoundTree x={42} y={234} s={1.1} c1={f1} c2={f2} snow={winter} blossom={season === 'printemps'} />
            <RoundTree x={362} y={230} s={0.95} c1={f2} c2={f1} snow={winter} blossom={season === 'printemps'} />
            {/* haie et barrière */}
            <path d="M118 232 Q150 210 182 232 Q214 210 246 232 Z" fill={f2} opacity="0.75" />
            <g stroke={winter ? '#e8eef5' : '#caa874'} strokeWidth="3" strokeLinecap="round">
              {Array.from({ length: 9 }, (_, i) => <line key={i} x1={106 + i * 24} y1="212" x2={106 + i * 24} y2="236" />)}
              <line x1="104" y1="220" x2="298" y2="220" /><line x1="104" y1="230" x2="298" y2="230" />
            </g>
          </g>
        )}

        {garden && (
          <g>
            {[78, 116, 150, 184, 222, 258, 292].map((x, i) => (
              <g key={x} transform={`translate(${x} ${236 + (i % 2) * 3}) scale(${0.8 + (i % 3) * 0.12})`}>
                <path d="M0 0 L0 -44" stroke="#3f8a35" strokeWidth="3" />
                <ellipse cx="-7" cy="-18" rx="8" ry="3.4" fill="#4aa83f" transform="rotate(-25 -7 -18)" />
                {Array.from({ length: 12 }, (_, k) => <ellipse key={k} cx="0" cy="-53" rx="3.5" ry="8" fill="#ffc531" transform={`rotate(${k * 30} 0 -48)`} />)}
                <circle cx="0" cy="-48" r="7" fill="#6b4423" />
              </g>
            ))}
          </g>
        )}

        {/* sol */}
        <path d="M0 232 Q100 218 200 230 T400 226 V320 H0 Z" fill={`url(#${uid}gr)`} />
        <path d="M0 232 Q100 218 200 230 T400 226" stroke="#fff" strokeWidth="1.5" fill="none" opacity="0.25" />
        {/* brins d'herbe ou de sable sur le sol */}
        {Array.from({ length: 36 }, (_, i) => {
          const x = rnd(i, 5) * W
          const y = 244 + rnd(i, 6) * 70
          return <path key={i} d={`M${x} ${y} q2 -6 1 -9 M${x + 3} ${y} q0 -7 -2 -10`} stroke={beach ? '#c79d4f' : winter ? '#b7c7d9' : '#3f8a35'} strokeWidth="1.3" fill="none" opacity="0.5" strokeLinecap="round" />
        })}
        {/* chemin de terre */}
        {!beach && <path d="M120 320 Q160 268 230 252 Q300 244 330 252 Q270 262 232 280 Q200 296 196 320 Z" fill={winter ? '#e4d9c9' : '#c9a97a'} opacity="0.55" />}

        {/* flaques de pluie */}
        {rainy && [[110, 296], [270, 300]].map(([x, y], i) => (
          <g key={i}>
            <ellipse cx={x} cy={y} rx="30" ry="6" fill="#7fa8cf" opacity="0.5" />
            <ellipse cx={x} cy={y} rx="8" ry="2" fill="none" stroke="#fff" strokeWidth="1" className={css.ripple} style={{ animationDelay: `${i * 0.7}s` }} />
          </g>
        ))}

        {/* panier de Chipie */}
        <g transform="translate(96 276)">
          <ellipse cx="0" cy="12" rx="44" ry="9" fill="rgba(0,0,0,0.18)" />
          <path d="M-42 -2 Q-44 16 -26 20 L26 20 Q44 16 42 -2 Z" fill="#c79553" />
          {[2, 9, 16].map(y => <path key={y} d={`M-41 ${y} Q0 ${y + 5} 41 ${y}`} stroke="#9c6f37" strokeWidth="1.6" fill="none" />)}
          <ellipse cx="0" cy="-2" rx="42" ry="10" fill="#e9c98f" />
          <ellipse cx="0" cy="-1" rx="34" ry="7" fill="#f6a9b8" />
          <path d="M-22 -2 q4 -3 8 0 M8 -1 q4 -3 8 0" stroke="#fff" strokeWidth="1.6" fill="none" opacity="0.7" />
        </g>

        {/* gamelle d'eau */}
        <g transform={`translate(${BOWL_PX} 282)`}>
          <ellipse cx="0" cy="8" rx="28" ry="6" fill="rgba(0,0,0,0.18)" />
          <path d="M-24 -10 Q-22 10 0 10 Q22 10 24 -10 Z" fill="#5aa0d8" />
          <path d="M-24 -10 Q-22 10 0 10 Q22 10 24 -10" stroke="#3c7fb8" strokeWidth="2" fill="none" />
          <ellipse cx="0" cy="-10" rx="24" ry="6.5" fill="#6bb2ea" />
          <ellipse cx="0" cy="-9.5" rx={20 * Math.min(1, 0.2 + bowl)} ry={4.8 * Math.min(1, 0.2 + bowl)} fill={bowl > 0.05 ? '#bfe6ff' : '#4d8bc0'} opacity={bowl > 0.05 ? 0.95 : 0.4} />
          {bowl > 0.05 && <ellipse cx="-6" cy="-10" rx="5" ry="1.4" fill="#fff" opacity="0.8" />}
          <path d="M-12 -2 L12 -2" stroke="#fff" strokeWidth="1.6" opacity="0.4" strokeLinecap="round" />
        </g>

        {/* mangeoire à foin */}
        <g transform={`translate(${RACK_PX} 274)`}>
          <ellipse cx="0" cy="22" rx="32" ry="6" fill="rgba(0,0,0,0.18)" />
          <path d="M-28 -12 L28 -12 L24 20 L-24 20 Z" fill="#b98a52" />
          <path d="M-28 -12 L28 -12 L26 -6 L-26 -6 Z" fill="#d1a266" />
          {[-16, -5, 6, 17].map(x => <line key={x} x1={x} y1="-8" x2={x * 0.9} y2="18" stroke="#8a6334" strokeWidth="2" />)}
          {hay > 0.05 && (
            <g>
              {Array.from({ length: Math.round(8 + hay * 12) }, (_, i) => (
                <path key={i} d={`M${-20 + rnd(i, 7) * 40} ${-4 + rnd(i, 8) * 12} q${(rnd(i, 9) - 0.5) * 12} -12 ${(rnd(i, 10) - 0.5) * 20} -${14 + rnd(i, 11) * 10 * hay}`} stroke={i % 2 ? '#e3c456' : '#cfae3a'} strokeWidth="2" fill="none" strokeLinecap="round" />
              ))}
            </g>
          )}
        </g>

        {/* feuilles qui tombent en automne */}
        {autumn && Array.from({ length: 9 }, (_, i) => (
          <path key={i} className={css.leaf} d="M0 0 q5 -7 10 0 q-5 7 -10 0" fill={i % 2 ? '#e0842b' : '#c0561e'}
            style={{ left: 0, translate: `${20 + rnd(i, 12) * 360}px 0`, animationDelay: `${-rnd(i, 13) * 10}s`, animationDuration: `${8 + rnd(i, 14) * 5}s` }} />
        ))}
      </svg>

      {/* Chipie et tout ce qui bouge */}
      {children}

      <svg className={`${css.layer} ${css.front}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        {/* premier plan : herbe et fleurs */}
        <g fill={winter ? '#dbe6f1' : beach ? '#d4b270' : f2}>
          {Array.from({ length: 22 }, (_, i) => {
            const x = i * 19 + rnd(i, 15) * 10
            const hh = 12 + rnd(i, 16) * 12
            return <path key={i} d={`M${x} 322 Q${x - 3} ${322 - hh} ${x + 1} ${322 - hh - 4} Q${x + 5} ${322 - hh / 2} ${x + 8} 322 Z`} />
          })}
        </g>
        {!winter && !beach && !autumn && (
          <g>
            <Flower x={20} y={310} c="#ff7aa8" s={1.1} /><Flower x={168} y={316} c="#ffffff" s={0.9} /><Flower x={376} y={312} c="#ffcf40" s={1.1} />
            <Flower x={300} y={318} c={season === 'ete' ? '#ff9a3c' : '#c9a0ff'} s={1} />
          </g>
        )}
        {autumn && <g><Mushroom x={26} y={312} s={0.9} /><Mushroom x={372} y={314} s={0.7} /></g>}
        {winter && <g fill="#fff" opacity="0.95"><ellipse cx="40" cy="316" rx="34" ry="8" /><ellipse cx="350" cy="318" rx="42" ry="9" /></g>}
        {beach && (
          <g transform="translate(24 306)"><path d="M0 0 Q8 -10 16 0 Q8 4 0 0 Z" fill="#ff9ec0" /><path d="M2 0 Q8 -6 14 0" stroke="#fff" strokeWidth="1" fill="none" /></g>
        )}

        {/* objets de la boutique */}
        {has('mushrooms') && <g><Mushroom x={206} y={310} s={1.15} /><Mushroom x={226} y={314} s={0.8} /></g>}
        {has('flowers') && (
          <g>
            {[286, 302, 318, 334, 350].map((x, i) => <Flower key={x} x={x} y={306 + (i % 2) * 6} c={['#ff6b8b', '#ffd23f', '#c9a0ff', '#ff9a3c', '#ff6b8b'][i]} s={1 + (i % 3) * 0.12} />)}
          </g>
        )}
        {has('ball') && (
          <g transform="translate(150 306)">
            <ellipse cx="0" cy="10" rx="14" ry="3" fill="rgba(0,0,0,0.2)" />
            <circle r="12" fill="#f2c230" /><path d="M-11 -4 Q0 4 11 -4 M-11 4 Q0 -4 11 4" stroke="#fff" strokeWidth="1.8" fill="none" opacity="0.8" />
            <ellipse cx="-4" cy="-6" rx="4" ry="2.4" fill="#fff" opacity="0.55" />
          </g>
        )}
        {has('carrot_pile') && (
          <g transform="translate(26 296)">
            <ellipse cx="0" cy="20" rx="30" ry="6" fill="rgba(0,0,0,0.2)" />
            {[[-14, 8, -28], [0, 4, -8], [14, 8, 24], [-6, -4, -14], [8, -3, 12]].map(([x, y, r], i) => (
              <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
                <path d="M-4 0 L4 0 L0 28 Z" fill="#ff8a1f" /><path d="M-2 6 H2 M-1 13 H1" stroke="#d96a0a" strokeWidth="1" />
                <path d="M-3 0 Q-6 -10 -2 -12 M0 0 Q0 -12 2 -14 M3 0 Q6 -9 4 -12" stroke="#4aa83f" strokeWidth="2.2" fill="none" strokeLinecap="round" />
              </g>
            ))}
          </g>
        )}
        {has('butterflies') && (
          <g>
            <Butterfly cls={css.bfly1} c="#ff8fb3" />
            <Butterfly cls={css.bfly2} c="#8fd0ff" />
          </g>
        )}

        {foreground}

        {/* voile de lumière (heure, météo) */}
        <rect width={W} height={H} fill={light.tint} opacity={light.tintA} />
        {dimSky > 0 && <rect width={W} height={H} fill={night > 0.4 ? '#0c1020' : '#5c6678'} opacity={dimSky * 0.55} />}
        {stormy && <rect width={W} height={H} fill="#fff" className={css.lightning} />}
        {/* vignette de nuit */}
        {night > 0.05 && <rect width={W} height={H} fill={`url(#${uid}vig)`} opacity={night * 0.9} />}

        {/* pluie / neige */}
        {rainy && Array.from({ length: 36 }, (_, i) => (
          <line key={i} className={css.rain} x1={rnd(i, 17) * W} y1="-12" x2={rnd(i, 17) * W - 5} y2="2" stroke="#cfe6ff" strokeWidth="1.3" strokeLinecap="round"
            style={{ animationDelay: `${-rnd(i, 18) * 1.1}s`, animationDuration: `${0.55 + rnd(i, 19) * 0.3}s` }} />
        ))}
        {snowy && Array.from({ length: 34 }, (_, i) => (
          <circle key={i} className={css.snow} cx={rnd(i, 20) * W} cy="-8" r={1.3 + rnd(i, 21) * 1.8} fill="#fff"
            style={{ animationDelay: `${-rnd(i, 22) * 7}s`, animationDuration: `${5 + rnd(i, 23) * 4}s` }} />
        ))}

        {/* lanternes : s'allument à la nuit tombée */}
        {has('lanterns') && (
          <g>
            <path d="M8 6 Q100 26 190 8" stroke="#5b4636" strokeWidth="1.4" fill="none" opacity="0.6" />
            <path d="M210 8 Q300 26 392 6" stroke="#5b4636" strokeWidth="1.4" fill="none" opacity="0.6" />
            {[[50, 22], [112, 28], [166, 20], [236, 20], [296, 28], [352, 22]].map(([x, y], i) => (
              <g key={i}>
                {litLamps && <circle cx={x} cy={y + 8} r="36" fill="#ffd27a" opacity={0.28 * Math.min(1, night)} className={css.glow} />}
                <Lantern x={x} y={y} lit={litLamps} />
              </g>
            ))}
          </g>
        )}
        {/* lucioles par nuit calme */}
        {night > 0.5 && !rainy && !snowy && Array.from({ length: 10 }, (_, i) => (
          <circle key={i} className={css.firefly} cx={30 + rnd(i, 24) * 340} cy={170 + rnd(i, 25) * 110} r="2.2" fill="#e8ff8a"
            style={{ animationDelay: `${-rnd(i, 26) * 6}s`, animationDuration: `${5 + rnd(i, 27) * 4}s` }} />
        ))}
        <defs>
          <radialGradient id={`${uid}vig`} cx="0.5" cy="0.6" r="0.75">
            <stop offset="0.45" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#050818" stopOpacity="0.55" />
          </radialGradient>
        </defs>
      </svg>
    </div>
  )
}
