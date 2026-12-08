// Tous les dessins de la course : décors en profondeur, Chipie de profil, obstacles, renard.
import { CH, CW, GROUND_Y, SPECS } from './runner'
import type { Entity, WorldId } from './runner'

type Ctx = CanvasRenderingContext2D
const TAU = Math.PI * 2

function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string, rot = 0) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, rot, 0, TAU)
  c.fillStyle = fill
  c.fill()
}
const circle = (c: Ctx, x: number, y: number, r: number, fill: string) => ellipse(c, x, y, r, r, fill)

function poly(c: Ctx, points: number[], fill: string) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.closePath()
  c.fillStyle = fill
  c.fill()
}

function line(c: Ctx, x1: number, y1: number, x2: number, y2: number, color: string, width: number) {
  c.beginPath()
  c.moveTo(x1, y1)
  c.lineTo(x2, y2)
  c.strokeStyle = color
  c.lineWidth = width
  c.lineCap = 'round'
  c.stroke()
}

// ═══════════════════════════ Décors ═══════════════════════════

interface Theme {
  sky: [string, string]
  far: string
  mid: string
  near: string
  ground: [string, string]
  edge: string
  blade: string
}

const THEMES: Record<WorldId, Theme> = {
  potager: { sky: ['#7ec8f5', '#e8f6d8'], far: '#a9d0a0', mid: '#6fb35a', near: '#4e9a3c', ground: ['#a5713f', '#6e4424'], edge: '#6cc04a', blade: '#3f8f2c' },
  foret: { sky: ['#9fd6c4', '#e4f2c8'], far: '#6ea583', mid: '#3f7d55', near: '#2b5f3d', ground: ['#6d4f30', '#3f2c1a'], edge: '#5c9a3a', blade: '#2f6b28' },
  plage: { sky: ['#6ec6ff', '#ffe8c4'], far: '#3f9fd6', mid: '#5fb9df', near: '#e7c583', ground: ['#f4d79a', '#d6ae68'], edge: '#fbe8b8', blade: '#c9a860' },
  neige: { sky: ['#a9c4e8', '#eef4fb'], far: '#c3d3ea', mid: '#8ea9c6', near: '#dce8f6', ground: ['#f4f9ff', '#bfd0e8'], edge: '#ffffff', blade: '#cfe0f5' },
  nuit: { sky: ['#0b1030', '#34316b'], far: '#232858', mid: '#181d44', near: '#121734', ground: ['#243024', '#10170f'], edge: '#3f6b3a', blade: '#2c4f2c' },
}

// petite suite pseudo-aléatoire : les décors sont identiques à chaque fois
const noise = (i: number, k = 1) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return v - Math.floor(v)
}

function layer(scale: number, draw: (c: Ctx) => void): HTMLCanvasElement {
  const cv = document.createElement('canvas')
  cv.width = Math.round(CW * scale)
  cv.height = Math.round(CH * scale)
  const c = cv.getContext('2d')!
  c.setTransform(cv.width / CW, 0, 0, cv.height / CH, 0, 0)
  draw(c)
  return cv
}

/** Répète un élément de part et d'autre pour que la bande se raccorde sans couture. */
function wrap(x: number, draw: (x: number) => void) {
  draw(x - CW)
  draw(x)
  draw(x + CW)
}

function hills(c: Ctx, base: number, amp: number, color: string, phase: number) {
  c.beginPath()
  c.moveTo(0, CH)
  for (let x = 0; x <= CW; x += 4) {
    const t = (x / CW) * TAU
    c.lineTo(x, base - amp * (0.6 * Math.sin(t * 2 + phase) + 0.4 * Math.sin(t * 5 + phase * 2)))
  }
  c.lineTo(CW, CH)
  c.fillStyle = color
  c.fill()
}

function tree(c: Ctx, x: number, h: number, leaves: string, light: string) {
  line(c, x, GROUND_Y, x, GROUND_Y - h * 0.6, '#6b4a2c', 6)
  circle(c, x, GROUND_Y - h * 0.75, h * 0.26, leaves)
  circle(c, x - h * 0.2, GROUND_Y - h * 0.6, h * 0.2, leaves)
  circle(c, x + h * 0.2, GROUND_Y - h * 0.62, h * 0.21, leaves)
  circle(c, x - h * 0.06, GROUND_Y - h * 0.84, h * 0.12, light)
}

function pine(c: Ctx, x: number, h: number, color: string, snow: boolean) {
  line(c, x, GROUND_Y, x, GROUND_Y - h * 0.3, '#5a3d26', 5)
  for (let i = 0; i < 3; i++) {
    const y = GROUND_Y - h * 0.18 - i * h * 0.24
    const w = h * (0.3 - i * 0.06)
    poly(c, [x - w, y, x + w, y, x, y - h * 0.4], color)
    if (snow) poly(c, [x - w * 0.4, y - h * 0.24, x + w * 0.4, y - h * 0.24, x, y - h * 0.4], '#ffffff')
  }
}

function palm(c: Ctx, x: number, h: number) {
  c.beginPath()
  c.moveTo(x, GROUND_Y)
  c.quadraticCurveTo(x - 8, GROUND_Y - h * 0.6, x + 8, GROUND_Y - h)
  c.strokeStyle = '#9a6b3c'
  c.lineWidth = 6
  c.stroke()
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI + i * (Math.PI / 5)
    ellipse(c, x + 8 + Math.cos(a) * 17, GROUND_Y - h + Math.sin(a) * 9 + 4, 20, 5.5, i % 2 ? '#2f9e57' : '#3cb46e', a * 0.7 + (Math.cos(a) < 0 ? 0.5 : -0.2))
  }
  circle(c, x + 5, GROUND_Y - h + 5, 4, '#7a4f26')
  circle(c, x + 12, GROUND_Y - h + 6, 4, '#8a5a2c')
}

export interface Scenery {
  sky: HTMLCanvasElement
  layers: { img: HTMLCanvasElement; speed: number }[]
  ground: HTMLCanvasElement
  front: HTMLCanvasElement
}

export function makeScenery(world: WorldId, scale: number): Scenery {
  const t = THEMES[world]

  const sky = layer(scale, c => {
    const g = c.createLinearGradient(0, 0, 0, GROUND_Y)
    g.addColorStop(0, t.sky[0])
    g.addColorStop(1, t.sky[1])
    c.fillStyle = g
    c.fillRect(0, 0, CW, CH)
    if (world === 'nuit') {
      for (let i = 0; i < 90; i++) circle(c, noise(i) * CW, noise(i, 2) * 160, 0.4 + noise(i, 3), `rgba(255,255,255,${0.3 + noise(i, 4) * 0.7})`)
      circle(c, 320, 52, 22, '#fdf3c4')
      circle(c, 331, 45, 19, '#1a1d4a')
    } else {
      const sun = c.createRadialGradient(318, 52, 8, 318, 52, 52)
      sun.addColorStop(0, world === 'neige' ? '#ffffff' : '#fff6bf')
      sun.addColorStop(0.35, world === 'neige' ? 'rgba(255,255,255,0.7)' : 'rgba(255,220,100,0.85)')
      sun.addColorStop(1, 'rgba(255,220,100,0)')
      c.fillStyle = sun
      c.fillRect(260, 0, 120, 112)
    }
  })

  const far = layer(scale, c => {
    if (world === 'plage') {
      c.fillStyle = t.far
      c.fillRect(0, 158, CW, GROUND_Y - 158)
      for (let i = 0; i < 26; i++) wrap(noise(i) * CW, x => line(c, x, 163 + noise(i, 2) * 40, x + 8 + noise(i, 3) * 14, 163 + noise(i, 2) * 40, 'rgba(255,255,255,0.55)', 1.5))
      wrap(250, x => {
        poly(c, [x, 156, x + 28, 156, x + 22, 164, x + 6, 164], '#c0503c')
        poly(c, [x + 14, 154, x + 14, 126, x + 32, 154], '#ffffff')
      })
    } else if (world === 'neige') {
      for (let i = 0; i < 4; i++) wrap(i * 100 + 40, x => {
        const top = 92 + noise(i) * 34
        poly(c, [x - 80, GROUND_Y, x, top, x + 80, GROUND_Y], t.far)
        poly(c, [x - 22, top + 30, x, top, x + 22, top + 30, x + 8, top + 24, x - 3, top + 34, x - 11, top + 25], '#ffffff')
      })
    } else {
      hills(c, 160, 22, t.far, 1)
      if (world === 'potager') wrap(130, x => {
        c.fillStyle = '#f3e4c8'
        c.fillRect(x, 134, 30, 24)
        poly(c, [x - 5, 136, x + 15, 118, x + 35, 136], '#c0563c')
        c.fillStyle = '#8a5a34'
        c.fillRect(x + 11, 144, 8, 14)
      })
    }
  })

  const mid = layer(scale, c => {
    if (world === 'plage') {
      hills(c, 214, 4, '#f0d492', 3)
      for (const [x, h] of [[60, 92], [230, 70], [330, 104]]) wrap(x, px => palm(c, px, h))
      return
    }
    hills(c, 196, 10, t.mid, 3)
    for (let i = 0; i < (world === 'foret' ? 12 : 6); i++) {
      const x = (i * CW) / (world === 'foret' ? 12 : 6) + noise(i) * 20
      const h = 62 + noise(i, 2) * (world === 'foret' ? 70 : 36)
      wrap(x, px => {
        if (world === 'neige' || (world === 'foret' && i % 3 === 0)) pine(c, px, h, world === 'neige' ? '#4f7466' : '#2f6445', world === 'neige')
        else if (world === 'nuit') pine(c, px, h, '#0f1433', false)
        else tree(c, px, h, i % 2 ? '#4c9440' : '#5aa84a', 'rgba(255,255,255,0.18)')
      })
    }
  })

  const near = layer(scale, c => {
    if (world === 'potager') {
      for (let x = 6; x < CW; x += 20) {
        c.fillStyle = '#e9d2a4'
        c.fillRect(x, 200, 8, 32)
        poly(c, [x, 200, x + 4, 193, x + 8, 200], '#e9d2a4')
      }
      c.fillStyle = '#d8bd8a'
      c.fillRect(0, 207, CW, 4)
      c.fillRect(0, 220, CW, 4)
      for (let i = 0; i < 7; i++) wrap(noise(i) * CW, x => {
        circle(c, x, 228, 11, t.near)
        circle(c, x + 11, 229, 9, '#5fb046')
        circle(c, x + 3, 220, 3, i % 2 ? '#ff6b8b' : '#ffd84a')
      })
    } else if (world === 'plage') {
      for (const [x, color] of [[90, '#ff6b6b'], [290, '#5a8cff']] as const) wrap(x, px => {
        line(c, px, 230, px + 6, 192, '#e8e8e8', 3)
        c.beginPath()
        c.arc(px + 6, 194, 22, Math.PI, TAU)
        c.fillStyle = color
        c.fill()
        poly(c, [px + 1, 194, px + 6, 172, px + 11, 194], '#ffffff')
      })
    } else {
      for (let i = 0; i < 11; i++) wrap((i * CW) / 11 + noise(i) * 20, x => {
        const r = 9 + noise(i, 2) * 9
        circle(c, x, GROUND_Y - 2, r, t.near)
        circle(c, x + r, GROUND_Y, r * 0.75, t.near)
        if (world === 'foret' && i % 4 === 1) {
          // petits champignons en retrait, pour ne pas les prendre pour des obstacles
          c.globalAlpha = 0.65
          c.fillStyle = '#f2e6d0'
          c.fillRect(x - 1.5, GROUND_Y - 17, 3, 8)
          ellipse(c, x, GROUND_Y - 17, 6, 3.5, '#c4614f')
          circle(c, x - 2, GROUND_Y - 18, 1, '#fff')
          c.globalAlpha = 1
        }
      })
    }
  })

  const ground = layer(scale, c => {
    const g = c.createLinearGradient(0, GROUND_Y, 0, CH)
    g.addColorStop(0, t.ground[0])
    g.addColorStop(1, t.ground[1])
    c.fillStyle = g
    c.fillRect(0, GROUND_Y, CW, CH - GROUND_Y)
    for (let i = 0; i < 50; i++) wrap(noise(i, 5) * CW, x => ellipse(c, x, GROUND_Y + 10 + noise(i, 6) * 36, 1.5 + noise(i, 7) * 3, 1.5, 'rgba(0,0,0,0.14)'))
    c.fillStyle = t.edge
    c.fillRect(0, GROUND_Y, CW, 6)
    for (let x = 4; x < CW; x += 8) circle(c, x, GROUND_Y + 5, 4, t.edge)
  })

  const front = layer(scale, c => {
    for (let i = 0; i < 12; i++) wrap(noise(i, 9) * CW, x => {
      const h = 9 + noise(i, 10) * 14
      for (const dx of [-5, 0, 5]) {
        c.beginPath()
        c.moveTo(x + dx - 2.5, CH)
        c.quadraticCurveTo(x + dx, CH - h, x + dx * 2, CH - h - 3)
        c.quadraticCurveTo(x + dx + 2, CH - h, x + dx + 2.5, CH)
        c.fillStyle = t.blade
        c.fill()
      }
    })
  })

  return { sky, layers: [{ img: far, speed: 0.1 }, { img: mid, speed: 0.3 }, { img: near, speed: 0.6 }], ground, front }
}

export function drawScroll(c: Ctx, img: HTMLCanvasElement, offset: number) {
  const x = -(((offset % CW) + CW) % CW)
  c.drawImage(img, x, 0, CW, CH)
  c.drawImage(img, x + CW - 0.5, 0, CW, CH)
}

/** Nuages, flocons, feuilles, lucioles… au-dessus du décor. */
export function drawAmbience(c: Ctx, world: WorldId, t: number, dist: number) {
  if (world !== 'nuit') {
    for (let i = 0; i < 4; i++) {
      const x = CW + 60 - ((noise(i) * 520 + dist * 0.05 + t * 0.12) % 520)
      const y = 22 + noise(i, 2) * 56
      const a = world === 'neige' ? 0.9 : 0.75
      ellipse(c, x, y, 26, 11, `rgba(255,255,255,${a})`)
      ellipse(c, x - 14, y + 3, 16, 9, `rgba(255,255,255,${a})`)
      ellipse(c, x + 12, y - 5, 15, 11, `rgba(255,255,255,${a})`)
    }
  }
  const wrapX = (v: number) => ((v % (CW + 20)) + CW + 20) % (CW + 20) - 10
  if (world === 'neige') {
    for (let i = 0; i < 45; i++) {
      circle(c, wrapX(noise(i) * CW - dist * 0.25 + Math.sin(t * 0.03 + i) * 10), (noise(i, 2) * GROUND_Y + t * (0.5 + noise(i, 3))) % GROUND_Y, 1 + noise(i, 4) * 1.6, 'rgba(255,255,255,0.95)')
    }
  } else if (world === 'foret') {
    for (let i = 0; i < 12; i++) {
      ellipse(c, wrapX(noise(i) * CW - dist * 0.4 + Math.sin(t * 0.04 + i * 2) * 14), (noise(i, 2) * GROUND_Y + t * (0.4 + noise(i, 3) * 0.4)) % GROUND_Y, 4, 2, i % 2 ? '#e8a23c' : '#a8c94a', t * 0.05 + i)
    }
  } else if (world === 'nuit') {
    for (let i = 0; i < 18; i++) {
      const x = wrapX(noise(i) * CW - dist * 0.35 + Math.sin(t * 0.02 + i) * 18)
      const y = 120 + noise(i, 2) * 100 + Math.cos(t * 0.03 + i * 3) * 8
      const a = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.05 + i))
      circle(c, x, y, 5, `rgba(210,255,120,${a * 0.18})`)
      circle(c, x, y, 1.6, `rgba(235,255,170,${a})`)
    }
    const s = t % 420
    if (s < 40) line(c, 420 - s * 8, 20 + s * 2.4, 460 - s * 8, 8 + s * 2.4, `rgba(255,255,255,${1 - s / 40})`, 1.6)
  } else {
    for (let i = 0; i < 4; i++) {
      const x = wrapX(noise(i, 8) * CW - dist * 0.45 + Math.sin(t * 0.03 + i * 4) * 22)
      const y = 90 + noise(i, 9) * 80 + Math.sin(t * 0.06 + i) * 12
      if (world === 'plage') {
        const flap = Math.sin(t * 0.15 + i) * 3
        line(c, x - 7, y - 50 - flap, x, y - 50, 'rgba(60,80,110,0.7)', 1.5)
        line(c, x, y - 50, x + 7, y - 50 - flap, 'rgba(60,80,110,0.7)', 1.5)
      } else {
        const w = Math.abs(Math.sin(t * 0.3 + i)) * 4 + 1
        const color = ['#ffb340', '#ff7aa2', '#ffffff', '#b58cff'][i]
        ellipse(c, x - w * 0.8, y, w, 4, color, -0.4)
        ellipse(c, x + w * 0.8, y, w, 4, color, 0.4)
        line(c, x, y - 3, x, y + 3, '#5a3d26', 1.4)
      }
    }
  }
}

// ═══════════════════════════ Chipie de profil ═══════════════════════════

const FUR = '#171a22'
const FUR_LIGHT = '#30354a'
const TAN = '#b39672'
const CREAM = '#e8d9ba'
const EAR_INNER = '#7a5844'

export interface Pose {
  /** pied de Chipie (centre) */
  x: number
  y: number
  /** phase de course en radians */
  run: number
  air: boolean
  vy: number
  duck: boolean
  gliding: boolean
  /** 0..1 pendant la roulade du double saut */
  roll: number
  /** écrasement à l'atterrissage, 0..1 */
  squash: number
  mood: 'happy' | 'surprised' | 'sad'
  tick: number
}

function paw(c: Ctx, hipX: number, hipY: number, angle: number, len: number, back: boolean, dim: boolean) {
  const fx = hipX + Math.sin(angle) * len
  const fy = hipY + Math.cos(angle) * len
  line(c, hipX, hipY, fx, fy, dim ? '#0d0f15' : FUR, back ? 7.5 : 6)
  ellipse(c, fx + 2.5, fy, back ? 7 : 4.5, 3, dim ? '#a8987c' : CREAM)
}

function lopEar(c: Ctx, x: number, y: number, angle: number, dim: boolean, size = 1) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(size, size)
  ellipse(c, 0, 12, 6.5, 15, dim ? '#0d0f15' : FUR)
  if (!dim) ellipse(c, 0.5, 13, 3, 10, EAR_INNER)
  c.restore()
}

export function drawChipie(c: Ctx, p: Pose) {
  c.save()
  c.translate(p.x, p.y)

  const bob = p.air || p.duck ? 0 : Math.abs(Math.sin(p.run)) * 3
  if (p.roll > 0) {
    c.translate(0, -18)
    c.rotate(p.roll * TAU)
    c.translate(0, 18)
  } else if (p.air && !p.gliding) {
    c.translate(0, -16)
    c.rotate(Math.max(-0.28, Math.min(0.3, -p.vy * 0.028)))
    c.translate(0, 16)
  }
  const stretch = p.air && !p.gliding ? Math.min(0.14, Math.abs(p.vy) * 0.013) : 0
  const sx = 1 + stretch + p.squash * 0.18 + (p.duck ? 0.12 : 0)
  const sy = 1 - stretch * 0.6 - p.squash * 0.22 - (p.duck ? 0.34 : 0)
  c.scale(sx, sy)
  c.translate(0, -bob)

  // angles des pattes : galop au sol, étirées en l'air
  const swing = Math.sin(p.run)
  const back = p.duck ? -1.1 : p.air ? -0.95 : swing * 0.85
  const front = p.duck ? 1.2 : p.air ? 0.95 : -Math.sin(p.run + 0.9) * 0.75
  const flutter = Math.sin(p.tick * 0.45) * 0.09

  // côté éloigné
  paw(c, -9, -12, back * 0.8 + 0.2, 11, true, true)
  paw(c, 11, -12, front * 0.8 - 0.2, 11, false, true)
  // en vol plané, les deux oreilles s'écartent et battent comme des ailes
  const earSize = p.gliding ? 1.5 : 1
  const earAngle = p.gliding ? 1.9 + Math.sin(p.tick * 0.35) * 0.35
    : p.duck ? 1.5 + flutter
      : p.air ? 1.0 + Math.max(-0.6, Math.min(1.1, -p.vy * 0.09)) + flutter
        : 0.75 + Math.abs(swing) * 0.45 + flutter
  lopEar(c, 11, -35, p.gliding ? -earAngle : earAngle * 0.8 - 0.1, true, earSize)

  // queue, corps
  circle(c, -21, -21, 7.5, '#3a4056')
  circle(c, -22.5, -22.5, 4, CREAM)
  const g = c.createRadialGradient(-4, -26, 2, 0, -18, 24)
  g.addColorStop(0, FUR_LIGHT)
  g.addColorStop(1, FUR)
  c.beginPath()
  c.ellipse(-2, -18, 20, 15, -0.08, 0, TAU)
  c.fillStyle = g
  c.fill()
  // liseré clair : Chipie reste visible sur les fonds sombres
  c.strokeStyle = 'rgba(190,205,255,0.35)'
  c.lineWidth = 1
  c.stroke()
  circle(c, -10, -17, 10, FUR)
  ellipse(c, 6, -13, 9, 8, '#262a38')

  // côté proche
  paw(c, -10, -11, back, 12, true, false)
  paw(c, 9, -11, front, 12, false, false)

  // tête
  const head = c.createRadialGradient(13, -35, 2, 15, -30, 15)
  head.addColorStop(0, FUR_LIGHT)
  head.addColorStop(1, FUR)
  c.beginPath()
  c.arc(15, -30, 13.5, 0, TAU)
  c.fillStyle = head
  c.fill()
  c.stroke()
  ellipse(c, 24, -26, 8, 6.8, TAN)
  circle(c, 30.5, -28, 2.3, '#4a2f28')
  line(c, 29, -25.5, 26, -22.5, '#4a342d', 1.2)
  line(c, 25, -26, 38, -29, 'rgba(255,255,255,0.55)', 0.8)
  line(c, 25, -25, 38, -23, 'rgba(255,255,255,0.55)', 0.8)

  // œil
  if (p.mood === 'sad') {
    line(c, 17, -34, 23, -31, CREAM, 2)
    line(c, 17, -31, 23, -34, CREAM, 2)
  } else {
    const big = p.mood === 'surprised' ? 1.25 : 1
    ellipse(c, 20, -34, 3.8 * big, 4.6 * big, '#fff')
    ellipse(c, 20.8, -33.8, 2.8 * big, 3.5 * big, '#4b2f22')
    circle(c, 21.2, -33.6, 1.7, '#050506')
    circle(c, 19.8, -35.8, 1.3, '#fff')
  }
  circle(c, 17, -25.5, 3, 'rgba(214,120,112,0.4)')

  lopEar(c, 7, -39, earAngle, false, earSize)
  c.restore()
}

// ═══════════════════════════ Renard ═══════════════════════════

export function drawFox(c: Ctx, x: number, y: number, run: number, scale: number, facingRight: boolean, angry: boolean) {
  const orange = '#e8742c'
  const dark = '#b9561c'
  const white = '#fdf1e2'
  c.save()
  c.translate(x, y)
  c.scale(facingRight ? scale : -scale, scale)
  const bob = Math.abs(Math.sin(run)) * 2
  c.translate(0, -bob)
  const s = Math.sin(run) * 7
  line(c, -9, -10, -9 - s, -1, '#3c2415', 4)
  line(c, 8, -10, 8 + s, -1, '#3c2415', 4)
  // queue
  c.save()
  c.translate(-15, -15)
  c.rotate(-0.35 + Math.sin(run * 0.5) * 0.18)
  ellipse(c, -10, 0, 14, 6.5, orange)
  ellipse(c, -20, 0, 5, 4, white)
  c.restore()
  ellipse(c, -1, -14, 17, 9.5, orange)
  ellipse(c, 2, -10, 11, 4.5, white)
  line(c, -6, -9, -6 + s, -1, dark, 4)
  line(c, 11, -9, 11 - s, -1, dark, 4)
  // tête
  poly(c, [8, -27, 10, -39, 16, -28], dark)
  poly(c, [16, -28, 22, -39, 23, -25], orange)
  circle(c, 16, -22, 9.5, orange)
  poly(c, [17, -24, 33, -18, 18, -14], orange)
  poly(c, [16, -18, 33, -18, 18, -13], white)
  circle(c, 33, -18.5, 2.2, '#241408')
  circle(c, 19, -24, 2.1, '#241408')
  circle(c, 19.6, -24.7, 0.7, '#fff')
  if (angry) {
    line(c, 15, -29, 23, -26, '#3c2415', 1.8)
    poly(c, [24, -16, 26, -12, 28, -16], '#fff')
  }
  c.restore()
}

// ═══════════════════════════ Obstacles et friandises ═══════════════════════════

function badge(c: Ctx, x: number, y: number) {
  circle(c, x, y, 7, '#e5383b')
  c.fillStyle = '#fff'
  c.font = 'bold 11px sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText('!', x, y + 0.5)
}

function carrot(c: Ctx, x: number, y: number, t: number) {
  c.save()
  c.translate(x, y)
  c.rotate(0.65 + Math.sin(t * 0.08) * 0.12)
  for (const a of [-0.5, 0, 0.5]) ellipse(c, Math.sin(a) * 6, -10 - Math.cos(a) * 3, 2.4, 6, '#46c15a', a)
  c.beginPath()
  c.moveTo(-6, -7)
  c.quadraticCurveTo(0, -11, 6, -7)
  c.quadraticCurveTo(4, 5, 0, 12)
  c.quadraticCurveTo(-4, 5, -6, -7)
  c.fillStyle = '#ff8c2b'
  c.fill()
  c.strokeStyle = '#8a3d0c'
  c.lineWidth = 1.2
  c.stroke()
  line(c, -4, -3, -1, -2, '#c9621a', 1.1)
  line(c, 3, 1, 0.5, 2, '#c9621a', 1.1)
  line(c, -2, -6, -3, -2, 'rgba(255,255,255,0.7)', 1.4)
  c.restore()
}

function halo(c: Ctx, x: number, y: number, r: number, rgb: string, a: number) {
  const g = c.createRadialGradient(x, y, 2, x, y, r)
  g.addColorStop(0, `rgba(${rgb},${a})`)
  g.addColorStop(1, `rgba(${rgb},0)`)
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
}

function plantSprite(c: Ctx, img: HTMLImageElement | undefined, x: number, y: number, r: number, ring: string) {
  c.save()
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fillStyle = '#fff'
  c.fill()
  c.clip()
  if (img?.complete && img.naturalWidth) c.drawImage(img, x - r, y - r, r * 2, r * 2)
  c.restore()
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.strokeStyle = ring
  c.lineWidth = 2.2
  c.stroke()
}

export interface Sprites { good: HTMLImageElement[]; toxic: HTMLImageElement[] }

export function drawEntity(c: Ctx, e: Entity, t: number, world: WorldId, sprites: Sprites) {
  const s = SPECS[e.kind]
  const x = e.x
  const base = GROUND_Y - e.alt // bas de l'objet
  const snowy = world === 'neige'

  if (e.kind === 'carrot' || e.kind === 'food') {
    const y = base - s.h / 2 + Math.sin(t * 0.09 + e.id) * 2.5
    halo(c, x, y, 22, '255,225,90', 0.65 + Math.sin(t * 0.12 + e.id) * 0.2)
    if (e.kind === 'carrot') carrot(c, x, y, t + e.id * 9)
    else plantSprite(c, sprites.good[e.sprite % sprites.good.length], x, y, 13, '#4cd964')
    const a = t * 0.1 + e.id
    circle(c, x + Math.cos(a) * 16, y + Math.sin(a) * 16, 1.5, '#fff8c0')
    return
  }

  if (!s.flying) ellipse(c, x, GROUND_Y + 3, s.w * 0.55, 3.5, 'rgba(0,0,0,0.22)')

  switch (e.kind) {
    case 'stump': {
      c.fillStyle = '#8a5a32'
      c.fillRect(x - 13, base - 25, 26, 25)
      ellipse(c, x - 14, base - 2, 6, 3, '#8a5a32')
      ellipse(c, x + 15, base - 2, 7, 3, '#8a5a32')
      for (const dx of [-8, -1, 7]) line(c, x + dx, base - 20, x + dx, base - 4, '#6b4222', 1.5)
      ellipse(c, x, base - 25, 13, 5, '#d9b077')
      ellipse(c, x, base - 25, 8, 3, '#b98c55')
      ellipse(c, x, base - 25, 3, 1.2, '#d9b077')
      if (snowy) ellipse(c, x, base - 27, 14, 4, '#fff')
      break
    }
    case 'puddle': {
      ellipse(c, x, GROUND_Y + 1, 27, 6, snowy ? '#8fd0f5' : '#3d94d6')
      ellipse(c, x - 6, GROUND_Y - 1, 13, 2.2, 'rgba(255,255,255,0.65)')
      const r = (t + e.id * 17) % 40
      c.beginPath()
      c.ellipse(x + 8, GROUND_Y + 1, r * 0.3, r * 0.08, 0, 0, TAU)
      c.strokeStyle = `rgba(255,255,255,${1 - r / 40})`
      c.lineWidth = 1
      c.stroke()
      break
    }
    case 'rake': {
      line(c, x + 14, base - 30, x - 8, base - 4, '#a9743f', 4)
      line(c, x - 16, base - 4, x + 4, base - 4, '#7d8794', 5)
      for (let dx = -15; dx <= 3; dx += 4.5) line(c, x + dx, base - 6, x + dx, base - 18, '#aeb8c4', 2.2)
      break
    }
    case 'can': {
      c.fillStyle = '#4fa3c7'
      c.fillRect(x - 6, base - 22, 22, 22)
      ellipse(c, x + 5, base - 22, 11, 3.5, '#74bfdd')
      line(c, x - 5, base - 8, x - 17, base - 22, '#4fa3c7', 4.5)
      ellipse(c, x - 18, base - 23, 3, 5, '#2f7f9f', -0.7)
      c.beginPath()
      c.arc(x + 6, base - 22, 9, Math.PI, TAU)
      c.strokeStyle = '#2f7f9f'
      c.lineWidth = 3
      c.stroke()
      line(c, x - 2, base - 15, x + 12, base - 15, 'rgba(255,255,255,0.5)', 2)
      break
    }
    case 'mower': {
      line(c, x + 12, base - 14, x + 24, base - 34, '#555d68', 3)
      line(c, x + 24, base - 34, x + 29, base - 32, '#222831', 4)
      c.fillStyle = '#e5383b'
      c.fillRect(x - 20, base - 20, 36, 14)
      ellipse(c, x - 4, base - 20, 12, 7, '#ff5a5f')
      c.fillStyle = '#2b2f38'
      c.fillRect(x - 7, base - 28, 10, 6)
      for (const dx of [-13, 11]) {
        circle(c, x + dx, base - 6, 6.5, '#1d2027')
        circle(c, x + dx, base - 6, 2.5, '#9aa3ad')
        line(c, x + dx, base - 6, x + dx + Math.cos(-t * 0.4) * 5, base - 6 + Math.sin(-t * 0.4) * 5, '#9aa3ad', 1.2)
      }
      for (let i = 0; i < 5; i++) {
        const p = ((t * 2 + i * 9) % 30) / 30
        line(c, x - 22 - p * 16, base - 6 - Math.sin(p * Math.PI) * (8 + i * 2), x - 25 - p * 16, base - 9 - Math.sin(p * Math.PI) * (8 + i * 2), '#5fbf3c', 2)
      }
      break
    }
    case 'foxcub':
      drawFox(c, x, base, t * 0.35, 0.82, false, false)
      break
    case 'toxic': {
      halo(c, x, base - 16, 28, '255,50,40', 0.5 + Math.sin(t * 0.2) * 0.25)
      ellipse(c, x, base - 2, 13, 4, '#6b4222')
      plantSprite(c, sprites.toxic[e.sprite % sprites.toxic.length], x + Math.sin(t * 0.35 + e.id) * 0.8, base - 16, 13.5, '#e5383b')
      badge(c, x + 10, base - 29)
      break
    }
    case 'sandcastle': {
      c.fillStyle = '#e3bd70'
      c.fillRect(x - 17, base - 16, 34, 16)
      c.fillRect(x - 17, base - 24, 9, 9)
      c.fillRect(x + 8, base - 24, 9, 9)
      c.fillRect(x - 7, base - 28, 14, 13)
      c.fillStyle = '#b98f48'
      c.fillRect(x - 4, base - 9, 8, 9)
      line(c, x, base - 28, x, base - 38, '#7a5a3a', 1.5)
      poly(c, [x, base - 38, x + 10, base - 35, x, base - 32], '#ff5a5f')
      break
    }
    case 'crab': {
      const k = Math.sin(t * 0.3) * 2
      for (const d of [-1, 1]) {
        for (let i = 0; i < 3; i++) line(c, x + d * (6 + i * 3), base - 8, x + d * (13 + i * 3), base - 1 - (i % 2 ? k : -k) * 0.6, '#c93b2c', 2)
        line(c, x + d * 11, base - 12, x + d * 17, base - 18, '#c93b2c', 3)
        circle(c, x + d * 18, base - 20 + d * k, 5, '#e8503c')
        poly(c, [x + d * 18, base - 20 + d * k, x + d * 24, base - 25, x + d * 19, base - 26], '#f4d79a')
        line(c, x + d * 4, base - 14, x + d * 5, base - 20, '#c93b2c', 1.8)
        circle(c, x + d * 5, base - 21, 2.8, '#fff')
        circle(c, x + d * 5, base - 21, 1.4, '#111')
      }
      ellipse(c, x, base - 9, 14, 8, '#ee5a45')
      break
    }
    case 'snowman': {
      circle(c, x, base - 11, 13, '#ffffff')
      circle(c, x, base - 29, 9, '#ffffff')
      circle(c, x - 4, base - 31, 1.5, '#222')
      circle(c, x + 1, base - 31, 1.5, '#222')
      poly(c, [x - 3, base - 28, x - 14, base - 26, x - 3, base - 25], '#ff8c2b')
      line(c, x - 8, base - 21, x + 8, base - 21, '#e5383b', 4)
      for (const dy of [14, 8]) circle(c, x - 3, base - dy, 1.5, '#333')
      break
    }
    case 'snowball': {
      c.save()
      c.translate(x, base - 15)
      c.rotate(-t * 0.18)
      circle(c, 0, 0, 15, '#eef6ff')
      for (const [dx, dy, r] of [[-5, -4, 3], [6, 2, 2.5], [-2, 7, 2]]) circle(c, dx, dy, r, '#bcd3ee')
      c.restore()
      break
    }
    case 'bees': {
      const cy = base - s.h / 2
      for (let i = 0; i < 3; i++) {
        const bx = x + [-11, 8, -1][i] + Math.sin(t * 0.18 + i * 2.1) * 4
        const by = cy + [3, 5, -7][i] + Math.cos(t * 0.23 + i * 1.7) * 3
        const w = Math.abs(Math.sin(t * 0.9 + i)) * 4 + 2
        ellipse(c, bx - 1, by - 7, 3, w, 'rgba(225,245,255,0.85)', -0.4)
        ellipse(c, bx + 4, by - 7, 3, w, 'rgba(225,245,255,0.85)', 0.4)
        ellipse(c, bx, by, 8, 6, '#ffcc33')
        line(c, bx, by - 5, bx, by + 5, '#2a1d08', 2.4)
        line(c, bx + 4.5, by - 4, bx + 4.5, by + 4, '#2a1d08', 2)
        circle(c, bx - 6, by - 1, 1.4, '#2a1d08')
      }
      break
    }
    case 'branch': {
      const y = base - 12
      line(c, x + 16, -10, x + 4, y - 40, '#5a3d24', 11)
      line(c, x + 4, y - 40, x - 2, y, '#6b4a2c', 9)
      line(c, x - 2, y - 4, x - 20, y + 4, '#6b4a2c', 6)
      line(c, x, y - 30, x + 18, y - 8, '#6b4a2c', 5)
      const leaf = snowy ? '#e8f2fc' : world === 'nuit' ? '#2c5a45' : '#4c9a40'
      // gros bouquet de feuilles en bas : c'est lui qu'il faut éviter
      for (const [dx, dy, r] of [[-6, -30, 15], [12, -26, 14], [-18, -12, 13], [18, -10, 12], [1, -16, 18], [-12, -1, 12], [10, -1, 13], [-1, 1, 11], [6, -52, 10], [16, -78, 12], [4, -92, 10]]) {
        circle(c, x + dx, y + dy + Math.sin(t * 0.05 + dx) * 0.8, r, leaf)
        circle(c, x + dx - 3, y + dy - 4, r * 0.4, 'rgba(255,255,255,0.18)')
      }
      break
    }
    case 'gull': {
      const cy = base - 11
      const flap = Math.sin(t * 0.25 + e.id) * 10
      poly(c, [x - 2, cy - 3, x + 12, cy - 12 - flap, x + 10, cy - 1], '#cfd8e3')
      ellipse(c, x, cy, 16, 8, '#ffffff')
      circle(c, x - 13, cy - 4, 6.5, '#ffffff')
      poly(c, [x - 18, cy - 5, x - 28, cy - 2, x - 18, cy - 1], '#ffa726')
      circle(c, x - 15, cy - 6, 1.4, '#222')
      poly(c, [x + 13, cy - 2, x + 24, cy - 6, x + 22, cy + 2], '#cfd8e3')
      poly(c, [x - 4, cy, x + 12, cy + 2 + flap, x + 8, cy - 1], '#aebbcb')
      break
    }
    case 'owl': {
      const cy = base - 14
      const flap = Math.sin(t * 0.22 + e.id) * 8
      for (const d of [-1, 1]) poly(c, [x + d * 8, cy - 5, x + d * 26, cy - 8 - flap, x + d * 22, cy + 2 - flap * 0.4, x + d * 9, cy + 7], '#8a6a4a')
      ellipse(c, x, cy, 12, 14, '#a58059')
      ellipse(c, x, cy + 5, 8, 8, '#e6cfa8')
      poly(c, [x - 11, cy - 9, x - 10, cy - 18, x - 3, cy - 13], '#8a6a4a')
      poly(c, [x + 11, cy - 9, x + 10, cy - 18, x + 3, cy - 13], '#8a6a4a')
      for (const d of [-5, 5]) {
        circle(c, x + d, cy - 5, 5, '#ffe680')
        circle(c, x + d, cy - 5, 2.4, '#1b130a')
      }
      poly(c, [x - 2.5, cy - 1, x + 2.5, cy - 1, x, cy + 3], '#ffa726')
      break
    }
  }
}
