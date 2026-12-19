import type { WeatherKind } from '../../services/weather'
import type { Weather as SimWeather } from './tamagotchiData'

/** Lumière du jardin selon l'heure réelle : dégradé du ciel, voile de couleur, nuit. */

interface Key { h: number; top: string; bottom: string; tint: string; tintA: number; night: number }

// Teintes clés au fil de la journée ; entre deux, tout est interpolé.
const KEYS: Key[] = [
  { h: 0,    top: '#0b1030', bottom: '#1d2552', tint: '#0b1038', tintA: 0.42, night: 1 },
  { h: 5,    top: '#15204a', bottom: '#38386a', tint: '#0b1038', tintA: 0.34, night: 0.9 },
  { h: 6.5,  top: '#5f7fc8', bottom: '#ffb38a', tint: '#ff9a6a', tintA: 0.12, night: 0.25 },
  { h: 8.5,  top: '#62b6f2', bottom: '#d6f1fd', tint: '#ffffff', tintA: 0,    night: 0 },
  { h: 13,   top: '#47aef5', bottom: '#d9f2ff', tint: '#ffffff', tintA: 0,    night: 0 },
  { h: 17,   top: '#69b9ee', bottom: '#ffe5b4', tint: '#ffd9a0', tintA: 0.06, night: 0 },
  { h: 19.5, top: '#6f67bb', bottom: '#ff9f5c', tint: '#ff8a50', tintA: 0.16, night: 0.15 },
  { h: 21,   top: '#272859', bottom: '#5b3f78', tint: '#1a1350', tintA: 0.32, night: 0.75 },
  { h: 22.5, top: '#0b1030', bottom: '#1d2552', tint: '#0b1038', tintA: 0.42, night: 1 },
  { h: 24,   top: '#0b1030', bottom: '#1d2552', tint: '#0b1038', tintA: 0.42, night: 1 },
]

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hex(a)
  const [r2, g2, b2] = hex(b)
  const m = (x: number, y: number) => Math.round(x + (y - x) * t)
  return `rgb(${m(r1, r2)},${m(g1, g2)},${m(b1, b2)})`
}

export interface Light {
  top: string
  bottom: string
  tint: string
  tintA: number
  /** 0 = plein jour, 1 = nuit noire (étoiles, lune, lanternes allumées) */
  night: number
}

export function lightAt(hour: number): Light {
  const h = ((hour % 24) + 24) % 24
  let i = 0
  while (i < KEYS.length - 2 && h >= KEYS[i + 1].h) i++
  const a = KEYS[i]
  const b = KEYS[i + 1]
  const t = Math.min(1, Math.max(0, (h - a.h) / (b.h - a.h)))
  return {
    top: mix(a.top, b.top, t),
    bottom: mix(a.bottom, b.bottom, t),
    tint: a.tint,
    tintA: a.tintA + (b.tintA - a.tintA) * t,
    night: a.night + (b.night - a.night) * t,
  }
}

/** Position du soleil ou de la lune sur leur arc (0 à gauche, 1 à droite), ou null s'ils sont couchés. */
export function celestial(hour: number): { body: 'sun' | 'moon'; p: number } {
  const h = ((hour % 24) + 24) % 24
  if (h >= 6.5 && h <= 20.5) return { body: 'sun', p: (h - 6.5) / 14 }
  const n = h >= 20.5 ? h - 20.5 : h + 3.5
  return { body: 'moon', p: Math.min(1, n / 10) }
}

/** La nuit pour Chipie : elle dort de 22 h à 6 h 30. */
export const isBedtime = (hour: number) => hour >= 22 || hour < 6.5

export type SceneWeather = SimWeather

/** Météo réelle (si l'utilisateur l'a activée) traduite pour la scène. */
export function sceneWeatherFromKind(kind: WeatherKind): SceneWeather {
  switch (kind) {
    case 'clear': return 'soleil'
    case 'cloudy': case 'fog': return 'nuages'
    case 'drizzle': case 'rain': return 'pluie'
    case 'snow': return 'neige'
    case 'storm': return 'orage'
  }
}
