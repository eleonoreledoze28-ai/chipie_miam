/* eslint-disable react-refresh/only-export-components -- fichier de données (dessins SVG), pas un composant */
import type { ReactNode } from 'react'
import { parseSpec, shade, tint, type ModelId } from './colorie'

/** Dessins à colorier (zones cliquables + décor), accessoires et motifs de peinture. */

export interface RegionDef {
  id: string
  tag: 'ellipse' | 'circle' | 'path' | 'rect'
  attrs: Record<string, string | number>
  fill: string
  stroke?: string
  sw?: number
  opacity?: number
}
export type Layer = { region: RegionDef } | { decor: ReactNode }
export interface ModelDef { id: ModelId; label: string; emoji: string; w: number; h: number; layers: Layer[]; dressable: boolean }

const INK = '#2a1a10'
const PAPER = '#fdfaf3'
const R = (id: string, tag: RegionDef['tag'], attrs: RegionDef['attrs'], fill = PAPER, extra: Partial<RegionDef> = {}): Layer =>
  ({ region: { id, tag, attrs, fill, stroke: INK, sw: 2, ...extra } })
const D = (node: ReactNode): Layer => ({ decor: node })

const FACE: ModelDef = {
  id: 'face', label: 'Chipie', emoji: '🐰', w: 200, h: 270, dressable: true,
  layers: [
    R('leftEar', 'ellipse', { cx: 68, cy: 52, rx: 24, ry: 48 }, '#f5f0e8'),
    R('rightEar', 'ellipse', { cx: 132, cy: 52, rx: 24, ry: 48 }, '#f5f0e8'),
    R('leftEarIn', 'ellipse', { cx: 68, cy: 55, rx: 13, ry: 33 }, '#ffb3c8', { stroke: 'none' }),
    R('rightEarIn', 'ellipse', { cx: 132, cy: 55, rx: 13, ry: 33 }, '#ffb3c8', { stroke: 'none' }),
    R('body', 'ellipse', { cx: 100, cy: 212, rx: 58, ry: 54 }, '#f5f0e8'),
    R('belly', 'ellipse', { cx: 100, cy: 218, rx: 34, ry: 38 }, '#ede8e0', { stroke: 'none' }),
    R('tail', 'circle', { cx: 153, cy: 197, r: 20 }, '#f5f0e8', { sw: 1.5 }),
    R('head', 'circle', { cx: 100, cy: 128, r: 58 }, '#f5f0e8'),
    R('leftCheek', 'ellipse', { cx: 70, cy: 140, rx: 15, ry: 10 }, '#ffb3c8', { stroke: 'none', opacity: 0.65 }),
    R('rightCheek', 'ellipse', { cx: 130, cy: 140, rx: 15, ry: 10 }, '#ffb3c8', { stroke: 'none', opacity: 0.65 }),
    D(<g>
      <circle cx="80" cy="118" r="13" fill="#fff" stroke={INK} strokeWidth="1.5" />
      <circle cx="120" cy="118" r="13" fill="#fff" stroke={INK} strokeWidth="1.5" />
      <circle cx="82" cy="119" r="6" fill="#1a0808" /><circle cx="122" cy="119" r="6" fill="#1a0808" />
      <circle cx="84" cy="116" r="2" fill="#fff" /><circle cx="124" cy="116" r="2" fill="#fff" />
    </g>),
    R('nose', 'ellipse', { cx: 100, cy: 146, rx: 8, ry: 5.5 }, '#f06080', { stroke: 'none' }),
    D(<g fill="none" strokeLinecap="round">
      <path d="M100,153 V157 M100,157 Q94,163 88,158 M100,157 Q106,163 112,158" stroke={INK} strokeWidth="1.6" />
      <g stroke="#8a7060" strokeWidth="1" opacity="0.5">
        <line x1="48" y1="144" x2="86" y2="147" /><line x1="48" y1="151" x2="86" y2="150" />
        <line x1="152" y1="144" x2="114" y2="147" /><line x1="152" y1="151" x2="114" y2="150" />
      </g>
    </g>),
  ],
}

const PROFIL: ModelDef = {
  id: 'profil', label: 'Chipie assise', emoji: '🪑', w: 240, h: 220, dressable: true,
  layers: [
    D(<ellipse cx="120" cy="206" rx="92" ry="9" fill="rgba(0,0,0,0.12)" />),
    R('earBack', 'ellipse', { cx: 160, cy: 46, rx: 13, ry: 38, transform: 'rotate(-12 160 46)' }, '#e6dfd2'),
    R('tail', 'circle', { cx: 36, cy: 152, r: 20 }, '#f5f0e8', { sw: 1.5 }),
    R('body', 'ellipse', { cx: 112, cy: 150, rx: 72, ry: 50 }, '#f5f0e8'),
    R('belly', 'ellipse', { cx: 134, cy: 174, rx: 36, ry: 22 }, '#ede8e0', { stroke: 'none' }),
    R('haunch', 'ellipse', { cx: 92, cy: 164, rx: 38, ry: 34 }, '#efe8da', { sw: 1.5 }),
    R('paw', 'ellipse', { cx: 168, cy: 197, rx: 22, ry: 10 }, '#f5f0e8', { sw: 1.5 }),
    R('head', 'ellipse', { cx: 172, cy: 108, rx: 40, ry: 34 }, '#f5f0e8'),
    R('earFront', 'ellipse', { cx: 184, cy: 46, rx: 13, ry: 38, transform: 'rotate(10 184 46)' }, '#f5f0e8'),
    R('earIn', 'ellipse', { cx: 184, cy: 50, rx: 6.5, ry: 26, transform: 'rotate(10 184 50)' }, '#ffb3c8', { stroke: 'none' }),
    R('cheek', 'ellipse', { cx: 176, cy: 120, rx: 10, ry: 7 }, '#ffb3c8', { stroke: 'none', opacity: 0.65 }),
    D(<g><circle cx="190" cy="100" r="5.5" fill="#1a0808" /><circle cx="191.8" cy="98" r="1.8" fill="#fff" /></g>),
    R('nose', 'ellipse', { cx: 209, cy: 112, rx: 5, ry: 4 }, '#f06080', { stroke: 'none' }),
    D(<g fill="none" strokeLinecap="round">
      <path d="M208,116 V119 Q203,124 197,121" stroke={INK} strokeWidth="1.4" />
      <g stroke="#8a7060" strokeWidth="1" opacity="0.55"><line x1="198" y1="112" x2="232" y2="106" /><line x1="198" y1="115" x2="234" y2="116" /></g>
    </g>),
  ],
}

const CAROTTE: ModelDef = {
  id: 'carotte', label: 'Carotte', emoji: '🥕', w: 200, h: 270, dressable: false,
  layers: [
    R('leafL', 'path', { d: 'M86 102 C60 80 40 56 34 36 C62 44 84 66 92 100 Z' }),
    R('leafR', 'path', { d: 'M114 102 C140 80 160 56 166 36 C138 44 116 66 108 100 Z' }),
    R('leafM', 'path', { d: 'M100 104 C88 62 94 30 100 8 C106 30 112 62 100 104 Z' }),
    R('root', 'path', { d: 'M100 98 C146 98 154 132 130 192 C119 222 109 248 100 262 C91 248 81 222 70 192 C46 132 54 98 100 98 Z' }),
    R('crown', 'ellipse', { cx: 100, cy: 100, rx: 36, ry: 11 }),
    D(<g fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" opacity="0.55">
      <path d="M62 150 Q72 154 80 150" /><path d="M120 176 Q130 180 138 174" /><path d="M66 196 Q74 200 82 196" />
      <path d="M112 214 Q120 217 126 212" />
    </g>),
    D(<g>
      <circle cx="84" cy="148" r="5" fill="#1a0808" /><circle cx="116" cy="148" r="5" fill="#1a0808" />
      <circle cx="85.6" cy="146.2" r="1.7" fill="#fff" /><circle cx="117.6" cy="146.2" r="1.7" fill="#fff" />
      <path d="M92 162 Q100 172 108 162" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
    </g>),
  ],
}

const POTAGER: ModelDef = {
  id: 'potager', label: 'Potager', emoji: '🏡', w: 300, h: 220, dressable: false,
  layers: [
    R('sky', 'rect', { x: 0, y: 0, width: 300, height: 150 }, PAPER, { stroke: 'none' }),
    R('sun', 'circle', { cx: 246, cy: 44, r: 26 }),
    R('cloud', 'path', { d: 'M40 76 a16 16 0 0 1 28 -12 a22 22 0 0 1 42 4 a14 14 0 0 1 6 28 H48 a13 13 0 0 1 -8 -20 Z' }),
    R('hill', 'path', { d: 'M0 128 Q70 92 150 120 T300 112 V220 H0 Z' }),
    R('fence', 'path', { d: 'M12 112H132V120H12Z M12 128H132V136H12Z M20 106H30V148H20Z M56 106H66V148H56Z M92 106H102V148H92Z M122 106H132V148H122Z' }, PAPER, { sw: 1.5 }),
    R('soil', 'rect', { x: 0, y: 160, width: 300, height: 60 }, PAPER, { stroke: 'none' }),
    D(<g stroke={INK} strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.4">
      <path d="M0 160 H300" /><path d="M20 180 H280" /><path d="M10 200 H290" />
    </g>),
    R('salade', 'ellipse', { cx: 64, cy: 168, rx: 30, ry: 20 }),
    R('carotte', 'path', { d: 'M138 158 L150 158 L144 198 Z' }),
    R('carotteTop', 'path', { d: 'M138 158 Q134 140 141 130 Q144 144 144 158 M150 158 Q156 142 148 128 Q146 144 144 158 Z' }),
    R('radis', 'circle', { cx: 206, cy: 176, r: 15 }),
    R('radisTop', 'path', { d: 'M206 162 Q196 144 188 146 Q196 154 202 163 M206 162 Q216 144 224 146 Q216 154 210 163 Z' }),
    R('tomate', 'circle', { cx: 262, cy: 172, r: 17 }),
    R('tomateTop', 'path', { d: 'M262 156 L254 160 L259 162 L262 158 L265 162 L270 160 Z' }),
  ],
}

export const MODELS: ModelDef[] = [FACE, PROFIL, CAROTTE, POTAGER]
export const modelOf = (id: ModelId) => MODELS.find(m => m.id === id)!
export const regionsOf = (m: ModelDef) => m.layers.flatMap(l => ('region' in l ? [l.region] : []))
export const defaultsOf = (m: ModelDef): Record<string, string> =>
  Object.fromEntries(regionsOf(m).map(r => [r.id, r.fill]))

// ===== Accessoires =====
export interface Accessory { id: string; label: string; emoji: string; slot: 'head' | 'eyes' | 'neck' }
export const ACCESSORIES: Accessory[] = [
  { id: 'bow', label: 'Nœud', emoji: '🎀', slot: 'neck' },
  { id: 'scarf', label: 'Écharpe', emoji: '🧣', slot: 'neck' },
  { id: 'hat', label: 'Chapeau', emoji: '🎩', slot: 'head' },
  { id: 'crown', label: 'Couronne', emoji: '👑', slot: 'head' },
  { id: 'flower', label: 'Fleur', emoji: '🌸', slot: 'head' },
  { id: 'glasses', label: 'Lunettes', emoji: '👓', slot: 'eyes' },
]

const SHAPES: Record<string, ReactNode> = {
  bow: (
    <g stroke="#a82a55" strokeWidth="1.4" strokeLinejoin="round">
      <path d="M0 0 L-26 -14 L-26 14 Z" fill="#f06a98" /><path d="M0 0 L26 -14 L26 14 Z" fill="#f06a98" />
      <circle r="6.5" fill="#d94a80" />
    </g>
  ),
  scarf: (
    <g stroke="#8a1f1f" strokeWidth="1.4" strokeLinejoin="round">
      <rect x="-58" y="-9" width="116" height="18" rx="9" fill="#e04a4a" />
      <path d="M26 5 H46 V46 L36 40 L26 46 Z" fill="#c93a3a" />
      <path d="M-40 -9 V9 M-14 -9 V9 M12 -9 V9" stroke="#f6c1c1" strokeWidth="2.5" fill="none" />
    </g>
  ),
  hat: (
    <g stroke="#111" strokeWidth="1.4" strokeLinejoin="round">
      <rect x="-17" y="-36" width="34" height="34" rx="3" fill="#2d2d38" />
      <rect x="-17" y="-12" width="34" height="8" fill="#c0392b" />
      <rect x="-28" y="-4" width="56" height="7" rx="3.5" fill="#2d2d38" />
    </g>
  ),
  crown: (
    <g stroke="#9a6a00" strokeWidth="1.4" strokeLinejoin="round">
      <path d="M-24 0 L-26 -24 L-12 -11 L0 -28 L12 -11 L26 -24 L24 0 Z" fill="#f6c93a" />
      <circle cx="0" cy="-8" r="3" fill="#e84a4a" stroke="none" /><circle cx="-14" cy="-6" r="2.2" fill="#3a78d8" stroke="none" /><circle cx="14" cy="-6" r="2.2" fill="#3a78d8" stroke="none" />
    </g>
  ),
  flower: (
    <g>
      {[0, 72, 144, 216, 288].map(a => <ellipse key={a} cx="0" cy="-10" rx="6.5" ry="9.5" fill="#ff8fb5" stroke="#c44a79" strokeWidth="1" transform={`rotate(${a})`} />)}
      <circle r="5.5" fill="#ffd23f" stroke="#c99500" strokeWidth="1" />
    </g>
  ),
  glasses: (
    <g fill="rgba(170,215,255,0.28)" stroke="#2b2b2b" strokeWidth="2.6">
      <circle cx="-20" cy="0" r="15" /><circle cx="20" cy="0" r="15" />
      <path d="M-5 -1 Q0 -5 5 -1" fill="none" /><path d="M-35 -3 L-48 -8 M35 -3 L48 -8" fill="none" />
    </g>
  ),
}

/** Position de chaque accessoire selon le dessin */
const PLACE: Partial<Record<ModelId, Record<string, string>>> = {
  face: {
    bow: 'translate(100 187)', scarf: 'translate(100 187)', hat: 'translate(100 76) scale(0.95)',
    crown: 'translate(100 76) scale(0.95)', flower: 'translate(124 72) scale(0.95)', glasses: 'translate(100 118)',
  },
  profil: {
    bow: 'translate(150 142) rotate(-25) scale(0.75)', scarf: 'translate(150 144) rotate(-38) scale(0.75)',
    hat: 'translate(178 80) rotate(8) scale(0.75)', crown: 'translate(178 80) rotate(8) scale(0.75)',
    flower: 'translate(160 70) scale(0.75)', glasses: 'translate(192 100) scale(0.45)',
  },
}

export function accessoryNode(model: ModelId, id: string): ReactNode {
  const t = PLACE[model]?.[id]
  if (!t || !SHAPES[id]) return null
  return <g key={id} transform={t} pointerEvents="none">{SHAPES[id]}</g>
}

// ===== Peinture : uni, motifs, dégradé, paillettes, arc-en-ciel =====
const idFor = (pid: string, kind: string, color: string) => `${pid}-${kind}-${color.slice(1)}`

export function paintFor(spec: string, pid: string): { fill: string; overlay: string | null } {
  const { kind, color } = parseSpec(spec)
  if (kind === 'c') return { fill: color, overlay: null }
  if (kind === 'p') return { fill: color, overlay: `url(#${pid}-glit)` }
  return { fill: `url(#${idFor(pid, kind, color)})`, overlay: null }
}

const RAINBOW = ['#ff5a5a', '#ff9a3d', '#ffe14d', '#5ad17a', '#4aa8ff', '#7a6cff', '#c05aff']

export function renderSpecDefs(specs: string[], pid: string): ReactNode {
  const seen = new Set<string>()
  const out: ReactNode[] = []
  let glitter = false
  specs.forEach(spec => {
    const { kind, color } = parseSpec(spec)
    if (kind === 'c') return
    if (kind === 'p') { glitter = true; return }
    const id = idFor(pid, kind, color)
    if (seen.has(id)) return
    seen.add(id)
    const bg = tint(color, 0.78)
    if (kind === 'd') out.push(
      <pattern key={id} id={id} width="14" height="14" patternUnits="userSpaceOnUse">
        <rect width="14" height="14" fill={bg} /><circle cx="7" cy="7" r="3.2" fill={color} />
      </pattern>)
    else if (kind === 's') out.push(
      <pattern key={id} id={id} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="12" height="12" fill={bg} /><rect width="6" height="12" fill={color} />
      </pattern>)
    else if (kind === 'h') out.push(
      <pattern key={id} id={id} width="20" height="20" patternUnits="userSpaceOnUse">
        <rect width="20" height="20" fill={bg} />
        <path d="M10 16 C2 10 3 3.5 7 4 C9 4.3 10 5.6 10 7 C10 5.6 11 4.3 13 4 C17 3.5 18 10 10 16 Z" fill={color} />
      </pattern>)
    else if (kind === 'f') out.push(
      <pattern key={id} id={id} width="22" height="22" patternUnits="userSpaceOnUse">
        <rect width="22" height="22" fill={bg} />
        {[0, 72, 144, 216, 288].map(a => <circle key={a} cx={11 + 3.6 * Math.cos((a * Math.PI) / 180)} cy={11 + 3.6 * Math.sin((a * Math.PI) / 180)} r="2.6" fill={color} />)}
        <circle cx="11" cy="11" r="1.9" fill="#ffe14d" />
      </pattern>)
    else if (kind === 'g') out.push(
      <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={tint(color, 0.55)} /><stop offset="0.5" stopColor={color} /><stop offset="1" stopColor={shade(color, 0.3)} />
      </linearGradient>)
    else if (kind === 'r') out.push(
      <linearGradient key={id} id={id} x1="0" y1="0" x2="1" y2="0.4">
        {RAINBOW.map((c, i) => <stop key={c} offset={i / (RAINBOW.length - 1)} stopColor={c} />)}
      </linearGradient>)
  })
  if (glitter) out.push(
    <pattern key="glit" id={`${pid}-glit`} width="26" height="26" patternUnits="userSpaceOnUse">
      {[[4, 5, 1.3], [15, 3, 0.9], [22, 11, 1.4], [9, 14, 0.9], [18, 20, 1.2], [3, 22, 0.9], [12, 24, 1]].map(([x, y, r]) =>
        <circle key={`${x}${y}`} cx={x} cy={y} r={r} fill={r > 1.1 ? '#fff' : '#ffe98a'} opacity="0.95" />)}
    </pattern>)
  return out.length ? <defs>{out}</defs> : null
}
