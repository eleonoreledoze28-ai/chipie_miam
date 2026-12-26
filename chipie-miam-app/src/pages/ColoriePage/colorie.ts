import { dayKey, yesterdayKey } from '../MemoryPage/memory'

/** Types, couleurs, sauvegardes et défi du jour du coloriage (sans React). */

export type ModelId = 'face' | 'profil' | 'carotte' | 'potager'
export type Tool = 'fill' | 'brush' | 'pencil' | 'marker' | 'eraser'
/** c = uni, d = pois, s = rayures, h = cœurs, f = fleurs, g = dégradé, p = paillettes, r = arc-en-ciel */
export type Kind = 'c' | 'd' | 's' | 'h' | 'f' | 'g' | 'p' | 'r'

export interface Stroke { t: Exclude<Tool, 'fill'>; c: string; w: number; p: number[] }
export interface Snap { fills: Record<string, string>; strokes: Stroke[]; acc: string[] }
export interface Work { id: string; model: ModelId; date: number; thumb: string; snap: Snap }

export const KINDS: { id: Kind; label: string }[] = [
  { id: 'c', label: 'Uni' }, { id: 'd', label: 'Pois' }, { id: 's', label: 'Rayures' }, { id: 'h', label: 'Cœurs' },
  { id: 'f', label: 'Fleurs' }, { id: 'g', label: 'Dégradé' }, { id: 'p', label: 'Paillettes' }, { id: 'r', label: 'Arc-en-ciel' },
]

export const TOOLS: { id: Tool; label: string; emoji: string }[] = [
  { id: 'fill', label: 'Remplir', emoji: '🪣' },
  { id: 'brush', label: 'Pinceau', emoji: '🖌️' },
  { id: 'pencil', label: 'Crayon', emoji: '✏️' },
  { id: 'marker', label: 'Feutre', emoji: '🖍️' },
  { id: 'eraser', label: 'Gomme', emoji: '🧽' },
]

export const PALETTE = [
  '#f5f0e8', '#c0b8b0', '#ffb3c8', '#f06080', '#c89060', '#b8a8f8',
  '#80e8b8', '#f8e060', '#f0a050', '#80c8f8', '#e0b0f8', '#f8c8a0',
  '#6b4a38', '#2a1a10', '#ffffff', '#e84a4a', '#3a78d8', '#4caf50',
]

// ===== Couleurs =====
export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const toHex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
/** Mélange avec du blanc (t = 0 → couleur, t = 1 → blanc) */
export function tint(hex: string, t: number) {
  const [r, g, b] = hexToRgb(hex)
  return toHex(r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t)
}
/** Mélange avec du noir */
export function shade(hex: string, t: number) {
  const [r, g, b] = hexToRgb(hex)
  return toHex(r * (1 - t), g * (1 - t), b * (1 - t))
}
export function hsl(hex: string): [number, number, number] {
  const [r0, g0, b0] = hexToRgb(hex).map(v => v / 255)
  const max = Math.max(r0, g0, b0), min = Math.min(r0, g0, b0)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return [0, 0, l]
  const s = d / (1 - Math.abs(2 * l - 1))
  let h = max === r0 ? ((g0 - b0) / d) % 6 : max === g0 ? (b0 - r0) / d + 2 : (r0 - g0) / d + 4
  h *= 60
  if (h < 0) h += 360
  return [h, s, l]
}

// ===== Peinture d'une zone : « #rrggbb » (uni) ou « d:#rrggbb » (motif) =====
export const makeSpec = (kind: Kind, color: string) => (kind === 'c' ? color : `${kind}:${color}`)
export function parseSpec(spec: string): { kind: Kind; color: string } {
  if (spec.startsWith('#')) return { kind: 'c', color: spec }
  return { kind: spec[0] as Kind, color: spec.slice(2) }
}

// ===== Sauvegardes =====
const DRAFT_KEY = 'chipie-colorie-draft'
const GALLERY_KEY = 'chipie-colorie-gallery'
const DAILY_KEY = 'chipie-colorie-daily'
const MUTE_KEY = 'chipie-colorie-muted'
export const MAX_WORKS = 24

function readJson<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback } catch { return fallback }
}
function writeJson(key: string, v: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(v)); return true } catch { return false }
}

export interface Draft { model: ModelId; snap: Snap; workId: string | null }
export const loadDraft = () => readJson<Draft | null>(DRAFT_KEY, null)
export const saveDraft = (d: Draft) => writeJson(DRAFT_KEY, d)

export const loadWorks = () => readJson<Work[]>(GALLERY_KEY, [])
/** Ajoute ou met à jour une œuvre ; renvoie faux si le stockage est plein */
export function saveWork(w: Work): boolean {
  const all = loadWorks().filter(x => x.id !== w.id)
  all.unshift(w)
  return writeJson(GALLERY_KEY, all.slice(0, MAX_WORKS))
}
export function deleteWork(id: string) { writeJson(GALLERY_KEY, loadWorks().filter(w => w.id !== id)) }

export interface Daily { date: string; theme: number; streak: number }
export const loadDaily = () => readJson<Daily | null>(DAILY_KEY, null)
export const saveDaily = (d: Daily) => writeJson(DAILY_KEY, d)
export { dayKey, yesterdayKey }

export const isMuted = () => { try { return localStorage.getItem(MUTE_KEY) === '1' } catch { return false } }
export const setMuted = (m: boolean) => { try { localStorage.setItem(MUTE_KEY, m ? '1' : '0') } catch { /* rien */ } }

// ===== Défi du jour =====
export interface Theme { text: string; emoji: string; met: (fills: Record<string, string>) => boolean }

const list = (fills: Record<string, string>) => Object.values(fills).map(parseSpec)
const share = (fills: Record<string, string>, ok: (c: string) => boolean) => {
  const l = list(fills)
  return l.length > 0 && l.filter(x => ok(x.color)).length / l.length >= 0.7
}

export const THEMES: Theme[] = [
  {
    text: 'Colorie en arc-en-ciel', emoji: '🌈',
    met: f => list(f).some(x => x.kind === 'r') || new Set(list(f).map(x => Math.floor(hsl(x.color)[0] / 30))).size >= 6,
  },
  {
    text: 'Tout en rose', emoji: '🌸',
    met: f => share(f, c => { const [h, s, l] = hsl(c); return (h >= 295 || h <= 15) && s > 0.25 && l > 0.5 }),
  },
  { text: 'Version nuit', emoji: '🌙', met: f => share(f, c => hsl(c)[2] < 0.4) },
  { text: 'Au moins 3 zones à pois', emoji: '⚪', met: f => list(f).filter(x => x.kind === 'd').length >= 3 },
  { text: 'Au moins 3 zones à paillettes', emoji: '✨', met: f => list(f).filter(x => x.kind === 'p').length >= 3 },
  { text: 'Au moins 2 zones fleuries', emoji: '🌼', met: f => list(f).filter(x => x.kind === 'f').length >= 2 },
  { text: 'Tout en vert', emoji: '🌿', met: f => share(f, c => { const [h, s] = hsl(c); return h >= 75 && h <= 165 && s > 0.2 }) },
]

export function themeIndex(date = new Date()): number {
  return Math.floor(date.getTime() / 86400000) % THEMES.length
}
