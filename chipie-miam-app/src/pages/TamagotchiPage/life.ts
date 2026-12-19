import type { Vegetal } from '../../data/vegetaux'
import { isBedtime } from './skyLight'

/** Vie propre de Chipie : ce qu'elle décide de faire quand personne ne s'occupe d'elle. */

export type Act =
  | 'sit' | 'walk' | 'run' | 'sniff' | 'groom' | 'binky' | 'yawn' | 'graze' | 'stretch'
  | 'sleep' | 'eat' | 'drink' | 'pet' | 'meh' | 'hop'

export interface Step {
  act: Act
  /** où aller (0 à 1 dans la largeur de la scène) ; sinon on reste sur place */
  x?: number
  /** durée en ms (pour les marches : durée minimale, la marche s'arrête à l'arrivée) */
  ms: number
}

// Repères de la scène (fractions de la largeur)
export const X_MIN = 0.2
export const X_MAX = 0.8

// ===== Caractère =====
export type QuirkId = 'gourmande' | 'coquine' | 'curieuse' | 'coquette' | 'dormeuse'

export const QUIRKS: Record<QuirkId, { label: string; emoji: string; blurb: string }> = {
  gourmande: { label: 'gourmande', emoji: '🥕', blurb: 'Elle broute tout ce qu’elle trouve.' },
  coquine:   { label: 'coquine', emoji: '😜', blurb: 'Elle enchaîne les binkies.' },
  curieuse:  { label: 'curieuse', emoji: '🔍', blurb: 'Elle explore et renifle partout.' },
  coquette:  { label: 'coquette', emoji: '🎀', blurb: 'Elle passe son temps à se toiletter.' },
  dormeuse:  { label: 'dormeuse', emoji: '😴', blurb: 'Elle adore les siestes.' },
}

const QUIRK_IDS = Object.keys(QUIRKS) as QuirkId[]

function seeded(seed: string): () => number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619) }
  return () => {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5
    return ((h >>> 0) % 100000) / 100000
  }
}

export interface Personality {
  quirk: QuirkId
  favFoods: string[]
  dislikedFood: string
}

/** Tire le caractère de Chipie une fois pour toutes (puis il est sauvegardé). */
export function rollPersonality(seed: string, foods: Vegetal[]): Personality {
  const rand = seeded('chipie' + seed)
  const safe = foods.filter(v => v.restriction !== 'a_eviter' && v.image && !v.image.includes('placeholder'))
  const pool = [...safe]
  const take = () => (pool.length ? pool.splice(Math.floor(rand() * pool.length), 1)[0].id : '')
  return {
    quirk: QUIRK_IDS[Math.floor(rand() * QUIRK_IDS.length)],
    favFoods: [take(), take(), take()].filter(Boolean),
    dislikedFood: take(),
  }
}

// ===== Accueil =====
export function greeting(hoursAway: number, hour: number, firstVisit: boolean): string {
  if (firstVisit) return 'Coucou ! Je suis Chipie, enchantée ! 🐰'
  if (isBedtime(hour)) return 'Mmh… tu me réveilles ? 😴'
  if (hoursAway >= 24) return 'Tu es enfin là !!! Je t’ai cherché partout ! 😭💕'
  if (hoursAway >= 8) return 'Tu m’as tellement manqué ! 🥹'
  if (hoursAway >= 2) return 'Te revoilà ! J’ai fait plein de choses ! ✨'
  if (hour < 11) return 'Bonjour toi ! Bien dormi ? ☀️'
  if (hour >= 19) return 'Bonsoir ! On se fait un câlin ? 🌙'
  return 'Rebonjour ! 💕'
}

// ===== Cerveau =====
export interface Brain {
  hour: number
  quirk: QuirkId
  faim: number
  soif: number
  bonheur: number
  energie: number
  /** réveillée par le joueur (elle reste debout un moment même la nuit) */
  awake: boolean
  /** où se trouve son panier (0 à 1) */
  bedX: number
}

const clampX = (x: number) => Math.min(X_MAX, Math.max(X_MIN, x))

const WEIGHTS: Record<QuirkId, Partial<Record<Act, number>>> = {
  gourmande: { graze: 2.6, sniff: 1.4 },
  coquine:   { binky: 3, run: 2, hop: 1.4 },
  curieuse:  { sniff: 3, walk: 2, stretch: 1 },
  coquette:  { groom: 3.4 },
  dormeuse:  { sit: 1.8, yawn: 2.4, sleep: 2.2 },
}

export function nextStep(from: number, b: Brain, rand: () => number = Math.random): Step {
  // Nuit : elle va se coucher dans son panier
  if (isBedtime(b.hour) && !b.awake) {
    return Math.abs(from - b.bedX) > 0.04 ? { act: 'walk', x: b.bedX, ms: 600 } : { act: 'sleep', ms: 30000 }
  }
  // Très fatiguée : sieste dans le panier
  if (b.energie < 22 && !b.awake) {
    return Math.abs(from - b.bedX) > 0.04 ? { act: 'walk', x: b.bedX, ms: 600 } : { act: 'sleep', ms: 16000 }
  }

  const w: Partial<Record<Act, number>> = {
    sit: 3, walk: 3.2, sniff: 2, groom: 1.4, graze: 1.6, stretch: 0.9,
    yawn: b.hour >= 20 || b.energie < 50 ? 2 : 0.4,
    binky: b.bonheur > 62 ? 1.5 : 0,
    run: b.bonheur > 75 && b.energie > 45 ? 0.8 : 0,
  }
  if (b.bonheur < 30) { w.binky = 0; w.run = 0; w.sit = 6; w.walk = 1 }
  const q = WEIGHTS[b.quirk]
  for (const k of Object.keys(q) as Act[]) w[k] = (w[k] ?? 0.4) * (q[k] ?? 1)

  const entries = (Object.entries(w) as [Act, number][]).filter(([, v]) => v > 0)
  let r = rand() * entries.reduce((s, [, v]) => s + v, 0)
  let act: Act = 'sit'
  for (const [a, v] of entries) { r -= v; if (r <= 0) { act = a; break } }

  const far = () => {
    let x = clampX(X_MIN + rand() * (X_MAX - X_MIN))
    if (Math.abs(x - from) < 0.14) x = clampX(from + (from > 0.5 ? -0.25 : 0.25))
    return x
  }
  switch (act) {
    case 'walk': return { act, x: far(), ms: 600 }
    case 'run': return { act, x: far(), ms: 600 }
    case 'sniff': return { act, ms: 2600 + rand() * 1800 }
    case 'groom': return { act, ms: 3600 + rand() * 1800 }
    case 'graze': return { act, ms: 3800 + rand() * 2600 }
    case 'binky': return { act, ms: 900 }
    case 'yawn': return { act, ms: 1900 }
    case 'stretch': return { act, ms: 1800 }
    case 'sleep': return { act, ms: 5000 }
    default: return { act: 'sit', ms: 2600 + rand() * 3400 }
  }
}

/** Vitesse de déplacement (largeur de scène par seconde) */
export const SPEED: Partial<Record<Act, number>> = { walk: 0.13, run: 0.42 }
