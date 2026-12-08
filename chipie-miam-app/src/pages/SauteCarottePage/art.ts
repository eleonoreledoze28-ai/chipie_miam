// Dessins de Saute-carotte : ciel qui change avec l'altitude, plateformes, habitants, Chipie de face.
import { H, MOON_M, PX_PER_M, W } from './jumper'
import type { Enemy, Item, Platform } from './jumper'

type Ctx = CanvasRenderingContext2D
const TAU = Math.PI * 2

function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string, rot = 0) {
  c.beginPath()
  c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU)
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

const noise = (i: number, k = 1) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return v - Math.floor(v)
}

// ═══════════════════════════ Ciel ═══════════════════════════

// [altitude en mètres, haut du ciel, bas du ciel]
const SKY: [number, string, string][] = [
  [0, '#7cc8f8', '#e6f7d4'],
  [150, '#5fb4f2', '#cfeefa'],
  [330, '#4a98e8', '#d8ecff'],
  [540, '#5d4fa8', '#ffb27a'],
  [720, '#141a4a', '#7a4a8c'],
  [900, '#05061c', '#1d1f52'],
]

function mix(a: string, b: string, t: number) {
  const x = parseInt(a.slice(1), 16)
  const y = parseInt(b.slice(1), 16)
  const ch = (s: number) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t)
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`
}

function skyColors(m: number): [string, string] {
  let i = 0
  while (i + 2 < SKY.length && m >= SKY[i + 1][0]) i++
  const [from, top, bottom] = SKY[i]
  const [to, top2, bottom2] = SKY[i + 1]
  const t = Math.max(0, Math.min(1, (m - from) / (to - from)))
  return [mix(top, top2, t), mix(bottom, bottom2, t)]
}

/** Éléments répartis par tranches de hauteur, avec un défilement plus lent (profondeur). */
function bands(camY: number, parallax: number, size: number, draw: (i: number, screenY: number) => void) {
  const offset = camY * parallax
  for (let i = Math.floor(offset / size) - 1; i <= Math.floor((offset + H) / size) + 1; i++) {
    draw(i, H - (i * size - offset))
  }
}

function cloudShape(c: Ctx, x: number, y: number, s: number, color: string) {
  ellipse(c, x, y, 30 * s, 13 * s, color)
  ellipse(c, x - 18 * s, y + 4 * s, 18 * s, 10 * s, color)
  ellipse(c, x + 16 * s, y - 6 * s, 18 * s, 13 * s, color)
  ellipse(c, x + 28 * s, y + 4 * s, 14 * s, 9 * s, color)
}

export function drawSky(c: Ctx, camY: number, tick: number) {
  const m = Math.max(0, (camY + H * 0.4) / PX_PER_M)
  const [top, bottom] = skyColors(m)
  const g = c.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, top)
  g.addColorStop(1, bottom)
  c.fillStyle = g
  c.fillRect(0, 0, W, H)

  // étoiles
  const night = Math.max(0, Math.min(1, (m - 580) / 220))
  if (night > 0) {
    bands(camY, 0.08, 40, (i, sy) => {
      for (let k = 0; k < 4; k++) {
        const a = night * (0.35 + 0.65 * Math.abs(Math.sin(tick * 0.03 + i * 7 + k)))
        circle(c, noise(i, k) * W, sy - noise(i, k + 9) * 40, 0.5 + noise(i, k + 3) * 1.2, `rgba(255,255,255,${a})`)
      }
    })
    const s = tick % 300
    if (s < 40) line(c, W - s * 9, 60 + s * 4, W - s * 9 + 40, 42 + s * 4, `rgba(255,255,255,${night * (1 - s / 40)})`, 1.8)
    // planètes
    bands(camY, 0.12, 340, (i, sy) => {
      if (i < 2) return
      const x = 40 + noise(i, 20) * (W - 80)
      const r = 14 + noise(i, 21) * 16
      c.globalAlpha = night * 0.85
      circle(c, x, sy, r, ['#d98a5a', '#6fb6c9', '#b58cd9', '#e0c15c'][((i % 4) + 4) % 4])
      circle(c, x - r * 0.35, sy - r * 0.35, r * 0.3, 'rgba(255,255,255,0.25)')
      if (i % 2) {
        c.beginPath()
        c.ellipse(x, sy, r * 1.8, r * 0.45, -0.35, 0, TAU)
        c.strokeStyle = 'rgba(255,230,190,0.8)'
        c.lineWidth = 2.5
        c.stroke()
      }
      c.globalAlpha = 1
    })
  }

  // la lune, de plus en plus grosse
  if (m < MOON_M) {
    const k = m / MOON_M
    const r = 13 + k * k * 42
    const x = W - 58 - k * 70
    const y = 66 + k * 20
    circle(c, x, y, r * 1.7, `rgba(255,250,210,${0.08 + k * 0.1})`)
    circle(c, x, y, r, '#fbf3cc')
    for (const [dx, dy, s] of [[-0.35, -0.2, 0.22], [0.3, 0.25, 0.16], [0.1, -0.45, 0.1], [-0.15, 0.4, 0.12]]) circle(c, x + dx * r, y + dy * r, s * r, '#e6daa8')
  }

  // coucher de soleil
  const sunset = Math.max(0, 1 - Math.abs(m - 540) / 190)
  if (sunset > 0) {
    const y = H - 80 + (m - 480) * 0.9
    c.globalAlpha = sunset
    circle(c, 96, y, 62, 'rgba(255,170,90,0.35)')
    circle(c, 96, y, 40, '#ffb04a')
    circle(c, 96, y, 30, '#ffd36a')
    c.globalAlpha = 1
  }

  // nuages
  const cloudy = Math.max(0, Math.min(1, 1 - Math.abs(m - 330) / 330))
  const density = 0.25 + cloudy * 0.75
  if (m < 640) {
    bands(camY, 0.3, 90, (i, sy) => {
      if (i < 3 || noise(i, 30) > density) return
      const x = ((noise(i, 31) * (W + 160) + tick * (0.12 + noise(i, 32) * 0.2)) % (W + 160)) - 80
      cloudShape(c, x, sy, 0.6 + noise(i, 33) * 0.7, m > 440 ? 'rgba(255,200,190,0.55)' : 'rgba(255,255,255,0.65)')
    })
  }
}

/** Collines, maison et grands arbres : visibles seulement près du sol. */
export function drawGarden(c: Ctx, camY: number, tick: number) {
  const hillsY = H + camY * 0.35 - 60
  if (hillsY - 110 < H) {
    for (const [dy, color, phase] of [[0, '#a9d49a', 0], [34, '#83c069', 2]] as const) {
      c.beginPath()
      c.moveTo(0, H + 500)
      for (let x = 0; x <= W; x += 8) c.lineTo(x, hillsY + dy - 34 * Math.sin(x * 0.018 + phase))
      c.lineTo(W, H + 500)
      c.fillStyle = color
      c.fill()
    }
    c.fillStyle = '#f3e4c8'
    c.fillRect(252, hillsY - 22, 42, 34)
    poly(c, [244, hillsY - 20, 273, hillsY - 46, 302, hillsY - 20], '#c0563c')
    c.fillStyle = '#8a5a34'
    c.fillRect(268, hillsY - 4, 11, 16)
  }

  // deux grands arbres qui accompagnent la montée
  const base = H + camY * 0.75
  const crown = base - 1100
  if (crown < H + 80 && base > 0) {
    for (const side of [0, 1]) {
      const x = side ? W + 4 : -4
      const dir = side ? -1 : 1
      poly(c, [x - 26, base, x - 12, crown, x + 12, crown, x + 26, base], '#7a5232')
      for (let y = base - 150; y > crown; y -= 130) {
        if (y < -60 || y > H + 60) continue
        line(c, x, y, x + dir * 44, y - 22, '#7a5232', 8)
        for (const [dx, dy, r] of [[42, -26, 20], [58, -18, 15], [30, -38, 17]]) circle(c, x + dir * dx, y + dy + Math.sin(tick * 0.03 + y) * 1.5, r, '#4f9e45')
      }
      for (const [dx, dy, r] of [[0, 0, 52], [dir * 40, 18, 36], [dir * 22, -34, 32], [-dir * 6, 40, 38]]) {
        circle(c, x + dx, crown + dy, r, '#57a94b')
        circle(c, x + dx - 8, crown + dy - 10, r * 0.4, 'rgba(255,255,255,0.14)')
      }
    }
  }
}

// ═══════════════════════════ Plateformes ═══════════════════════════

function carrotShape(c: Ctx, x: number, y: number, s: number) {
  c.save()
  c.translate(x, y)
  c.scale(s, s)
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
  c.restore()
}

export function drawPlatform(c: Ctx, p: Platform, sy: number, tick: number, squash: number) {
  const { x, w } = p
  const half = w / 2
  c.save()
  if (p.broken) c.globalAlpha = Math.max(0, 1 - p.broken / 45)
  const y = sy + (p.kind === 'carrot' && p.broken ? p.broken * p.broken * 0.12 : 0) + squash * 4

  switch (p.kind) {
    case 'ground': {
      c.fillStyle = '#9a6a3c'
      c.fillRect(0, y, W, 400)
      c.fillStyle = '#6cc04a'
      c.fillRect(0, y, W, 9)
      for (let gx = 6; gx < W; gx += 12) circle(c, gx, y + 8, 6, '#6cc04a')
      for (let i = 0; i < 8; i++) carrotShape(c, 22 + i * 45, y + 22 + (i % 2) * 6, 0.8)
      break
    }
    case 'salad': {
      ellipse(c, x, y + 8, half, 9, '#2f8f3a')
      for (let i = 0; i <= 4; i++) circle(c, x - half + 7 + (i * (w - 14)) / 4, y + 5 + (i % 2) * 2, 8, i % 2 ? '#6fce55' : '#86da66')
      ellipse(c, x, y + 4, half * 0.78, 4, '#a9ea85')
      line(c, x - half * 0.5, y + 4, x + half * 0.5, y + 4, '#d8f8c0', 1.2)
      break
    }
    case 'carrot': {
      // une grosse carotte couchée, qui se déterre au premier rebond
      c.beginPath()
      c.moveTo(x - half + 12, y)
      c.quadraticCurveTo(x + half, y - 1, x + half, y + 5)
      c.quadraticCurveTo(x + half * 0.2, y + 14, x - half + 12, y + 13)
      c.closePath()
      c.fillStyle = '#ff8c2b'
      c.fill()
      c.strokeStyle = '#a8480e'
      c.lineWidth = 1.5
      c.stroke()
      for (const a of [-0.6, 0, 0.6]) ellipse(c, x - half + 6 - Math.cos(a) * 3, y + 6 + Math.sin(a) * 6, 8, 3, '#46c15a', -a)
      for (const dx of [-4, 8, 18]) line(c, x + dx, y + 2, x + dx - 3, y + 7, '#c9621a', 1.2)
      break
    }
    case 'cloud': {
      const s = w / 90
      cloudShape(c, x - 4 * s, y + 9, s * 0.92, '#c9dcf5')
      cloudShape(c, x - 4 * s, y + 6, s * 0.92, '#ffffff')
      circle(c, x - 8, y + 7, 1.6, '#7a8fb5')
      circle(c, x + 6, y + 7, 1.6, '#7a8fb5')
      break
    }
    case 'mushroom': {
      const h = 1 - squash * 0.4
      c.fillStyle = '#f4e8d2'
      c.fillRect(x - 8, y + 8, 16, 16 * h)
      c.beginPath()
      c.ellipse(x, y + 12, half, 13 * h, 0, Math.PI, TAU)
      c.fillStyle = '#e5483c'
      c.fill()
      ellipse(c, x, y + 12, half, 3.5, '#b8322a')
      for (const [dx, dy, r] of [[-12, 5, 3.5], [2, 2, 4], [14, 7, 2.8]]) circle(c, x + dx, y + dy, r, '#fff')
      break
    }
    case 'swing': {
      line(c, x - half + 7, y + 3, x - half + 7, y - 26, 'rgba(120,80,45,0.55)', 2)
      line(c, x + half - 7, y + 3, x + half - 7, y - 26, 'rgba(120,80,45,0.55)', 2)
      c.fillStyle = '#c08a52'
      c.fillRect(x - half, y, w, 9)
      c.fillStyle = '#8a5c32'
      c.fillRect(x - half, y + 7, w, 3)
      circle(c, x - half + 7, y + 4, 2, '#5a3a1e')
      circle(c, x + half - 7, y + 4, 2, '#5a3a1e')
      break
    }
    case 'moon': {
      circle(c, x, y + 240, 262, 'rgba(255,250,210,0.18)')
      circle(c, x, y + 240, 242, '#f6eec6')
      for (const [dx, dy, r] of [[-120, 52, 20], [-40, 22, 11], [70, 40, 26], [130, 80, 14], [10, 80, 16]]) ellipse(c, x + dx, y + dy, r, r * 0.6, '#ddd1a0')
      line(c, 288, y + 8, 288, y - 34, '#cfd6e4', 2.5)
      poly(c, [288, y - 34, 320, y - 27 + Math.sin(tick * 0.1) * 2, 288, y - 18], '#ff7aa2')
      break
    }
  }
  c.restore()
}

// ═══════════════════════════ Habitants et friandises ═══════════════════════════

export function drawBird(c: Ctx, x: number, y: number, tick: number, dir: number) {
  const flap = Math.sin(tick * 0.4) * 9
  c.save()
  c.translate(x, y)
  c.scale(dir, 1)
  poly(c, [-3, -2, -16, -8 - flap, -2, 6], '#3f9fd6')
  ellipse(c, 0, 2, 12, 9, '#5ac8fa')
  circle(c, 9, -5, 7, '#5ac8fa')
  ellipse(c, 2, 5, 7, 5, '#e9f8ff')
  poly(c, [15, -7, 22, -4, 15, -2], '#ffa726')
  circle(c, 11, -6, 1.6, '#14202c')
  poly(c, [-11, 1, -20, -2, -19, 7], '#3f9fd6')
  poly(c, [2, 0, -6, -12 + flap, 8, -1], '#7fd8ff')
  c.restore()
}

export function drawEnemy(c: Ctx, e: Enemy, sy: number) {
  const { x, t } = e
  c.save()
  switch (e.kind) {
    case 'bee': {
      const w = Math.abs(Math.sin(t * 0.9)) * 6 + 3
      ellipse(c, x - 3, sy - 11, 4.5, w, 'rgba(230,248,255,0.9)', -0.4)
      ellipse(c, x + 6, sy - 11, 4.5, w, 'rgba(230,248,255,0.9)', 0.4)
      ellipse(c, x, sy, 14, 11, '#ffcc33')
      line(c, x - 1, sy - 10, x - 1, sy + 10, '#2a1d08', 4)
      line(c, x + 7, sy - 8, x + 7, sy + 8, '#2a1d08', 3.5)
      circle(c, x - 8, sy - 2, 2.4, '#2a1d08')
      line(c, x - 12, sy - 8, x - 5, sy - 6, '#2a1d08', 1.6)
      poly(c, [x + 13, sy - 3, x + 20, sy, x + 13, sy + 3], '#2a1d08')
      break
    }
    case 'crow': {
      const dir = e.vx < 0 ? -1 : 1
      const flap = Math.sin(t * 0.28) * 13
      c.translate(x, sy)
      c.scale(dir, 1)
      poly(c, [-2, -3, -18, -6 - flap, -8, 5], '#1b1d2b')
      ellipse(c, 0, 0, 14, 10, '#2b2e42')
      circle(c, 11, -6, 8, '#2b2e42')
      poly(c, [17, -9, 28, -5, 17, -2], '#f0a53a')
      circle(c, 13, -8, 2.6, '#fff')
      circle(c, 13.8, -8, 1.3, '#111')
      line(c, 9, -13, 17, -10, '#fff', 1.4)
      poly(c, [-12, -1, -23, -5, -21, 6], '#1b1d2b')
      poly(c, [3, -2, -5, -16 + flap, 10, -4], '#3d4160')
      break
    }
    case 'storm': {
      cloudShape(c, x - 4, sy - 2, 0.72, '#565b78')
      cloudShape(c, x - 4, sy - 6, 0.6, '#6e7494')
      line(c, x - 9, sy - 8, x - 2, sy - 4, '#fff', 2)
      line(c, x + 9, sy - 8, x + 2, sy - 4, '#fff', 2)
      circle(c, x - 5, sy - 1, 2, '#fff')
      circle(c, x + 5, sy - 1, 2, '#fff')
      if (t % 50 < 22) poly(c, [x + 2, sy + 6, x - 8, sy + 20, x - 1, sy + 19, x - 5, sy + 31, x + 10, sy + 14, x + 3, sy + 15], '#ffe14a')
      break
    }
    case 'meteor': {
      const dir = e.vx < 0 ? -1 : 1
      for (let i = 4; i >= 1; i--) circle(c, x - dir * i * 9, sy - i * 2, 12 - i * 1.8, i > 2 ? 'rgba(255,100,40,0.45)' : 'rgba(255,190,60,0.75)')
      circle(c, x, sy, 13, '#8d6a5c')
      circle(c, x - 4, sy - 3, 3.5, '#6f5046')
      circle(c, x + 5, sy + 4, 2.5, '#6f5046')
      break
    }
  }
  c.restore()
}

export function drawItem(c: Ctx, it: Item, sy: number, tick: number) {
  const y = sy + Math.sin(tick * 0.08 + it.id) * 3
  const g = c.createRadialGradient(it.x, y, 2, it.x, y, 24)
  g.addColorStop(0, it.kind === 'bird' ? 'rgba(130,220,255,0.75)' : 'rgba(255,225,90,0.75)')
  g.addColorStop(1, 'rgba(255,225,90,0)')
  c.fillStyle = g
  c.fillRect(it.x - 24, y - 24, 48, 48)
  if (it.kind === 'carrot') {
    c.save()
    c.translate(it.x, y)
    c.rotate(0.6 + Math.sin(tick * 0.07 + it.id) * 0.15)
    carrotShape(c, 0, 0, 1.05)
    c.restore()
  } else {
    c.beginPath()
    c.arc(it.x, y, 19, 0, TAU)
    c.strokeStyle = 'rgba(255,255,255,0.85)'
    c.lineWidth = 2
    c.stroke()
    drawBird(c, it.x, y, tick, 1)
  }
}

/** Petit drapeau planté dans le ciel : record ou essai précédent. */
export function drawFlag(c: Ctx, sy: number, label: string, record: boolean, left: boolean) {
  c.save()
  const color = record ? '#ffd23f' : 'rgba(255,255,255,0.8)'
  c.setLineDash([5, 7])
  line(c, 0, sy, W, sy, record ? 'rgba(255,210,63,0.85)' : 'rgba(255,255,255,0.35)', record ? 1.8 : 1)
  c.setLineDash([])
  const x = left ? 10 : W - 10
  const dir = left ? 1 : -1
  line(c, x, sy, x, sy - 24, '#7a5a3a', 2.2)
  poly(c, [x, sy - 24, x + dir * 17, sy - 19, x, sy - 13], color)
  c.font = `800 ${record ? 11 : 9}px system-ui, sans-serif`
  c.textAlign = left ? 'left' : 'right'
  c.textBaseline = 'bottom'
  c.lineWidth = 3
  c.strokeStyle = 'rgba(30,25,60,0.65)'
  c.strokeText(label, x + dir * 7, sy - 2)
  c.fillStyle = color
  c.fillText(label, x + dir * 7, sy - 2)
  c.restore()
}

// ═══════════════════════════ Chipie de face ═══════════════════════════

const FUR = '#171a22'
const FUR_LIGHT = '#30354a'
const TAN = '#b39672'
const CREAM = '#e8d9ba'

export interface Pose {
  x: number
  /** position des pieds à l'écran */
  y: number
  vx: number
  vy: number
  squash: number
  /** 0..1 pendant une pirouette */
  spin: number
  mood: 'happy' | 'joy' | 'scared' | 'hurt'
  tick: number
}

export function drawChipie(c: Ctx, p: Pose) {
  c.save()
  c.translate(p.x, p.y)
  if (p.spin > 0) {
    c.translate(0, -22)
    c.rotate(p.spin * TAU)
    c.translate(0, 22)
  } else {
    c.rotate(Math.max(-0.2, Math.min(0.2, p.vx * 0.03)))
  }
  const stretch = Math.max(0, Math.min(0.14, p.vy * 0.012))
  c.scale(1 - stretch * 0.7 + p.squash * 0.22, 1 + stretch - p.squash * 0.26)

  // oreilles : tombantes au repos, plaquées à la montée, envolées à la chute
  const lift = p.vy < 0 ? Math.min(2.1, -p.vy * 0.26) : -Math.min(0.12, p.vy * 0.012)
  const flutter = p.vy < -3 ? Math.sin(p.tick * 0.6) * 0.14 : 0
  for (const side of [-1, 1]) {
    c.save()
    c.translate(side * 11, -37)
    c.rotate(-side * (0.32 + lift + flutter))
    ellipse(c, 0, 15, 7.5, 18, FUR)
    ellipse(c, 0, 16, 3.5, 12.5, '#7a5844')
    c.restore()
  }

  // pattes arrière : écartées à la chute
  const spread = p.vy < -2 ? 5 : 0
  for (const side of [-1, 1]) {
    ellipse(c, side * (11 + spread), -3 + (p.vy > 3 ? 3 : 0), 8, 5, FUR)
    ellipse(c, side * (14 + spread), -2 + (p.vy > 3 ? 3 : 0), 4, 3, CREAM)
  }

  const body = c.createRadialGradient(-4, -20, 2, 0, -15, 20)
  body.addColorStop(0, FUR_LIGHT)
  body.addColorStop(1, FUR)
  c.beginPath()
  c.ellipse(0, -15, 16, 14, 0, 0, TAU)
  c.fillStyle = body
  c.fill()
  c.strokeStyle = 'rgba(190,205,255,0.4)'
  c.lineWidth = 1
  c.stroke()
  ellipse(c, 0, -11, 9, 8, '#262a38')

  // pattes avant : levées de joie quand elle monte vite
  const up = p.vy > 5
  for (const side of [-1, 1]) {
    ellipse(c, side * (up ? 17 : 6), up ? -22 : -6, 4, 6, FUR, up ? side * 0.9 : 0)
    ellipse(c, side * (up ? 19 : 6), up ? -25 : -2, 3.6, 2.8, CREAM)
  }

  // tête
  const head = c.createRadialGradient(-5, -39, 2, 0, -33, 18)
  head.addColorStop(0, FUR_LIGHT)
  head.addColorStop(1, FUR)
  c.beginPath()
  c.arc(0, -33, 16, 0, TAU)
  c.fillStyle = head
  c.fill()
  c.stroke()
  ellipse(c, 0, -27, 10, 7.5, TAN)

  if (p.mood === 'joy') {
    for (const ex of [-7, 7]) {
      c.beginPath()
      c.arc(ex, -35, 4, Math.PI * 1.12, Math.PI * 1.88)
      c.strokeStyle = CREAM
      c.lineWidth = 2.2
      c.stroke()
    }
  } else if (p.mood === 'hurt') {
    for (const ex of [-7, 7]) {
      line(c, ex - 3, -39, ex + 3, -33, CREAM, 2)
      line(c, ex - 3, -33, ex + 3, -39, CREAM, 2)
    }
  } else {
    const big = p.mood === 'scared' ? 1.35 : 1
    for (const ex of [-7, 7]) {
      ellipse(c, ex, -36, 4 * big, 4.8 * big, '#fff')
      circle(c, ex, -35.6, (p.mood === 'scared' ? 1.7 : 2.9) * big, '#2b1a12')
      circle(c, ex - 1.2, -37.4, 1.3, '#fff')
    }
  }

  poly(c, [-2.6, -30, 2.6, -30, 0, -27], '#5a3d34')
  if (p.mood === 'scared' || p.mood === 'hurt') ellipse(c, 0, -23, 2.5, 3, '#3a2823')
  else {
    line(c, 0, -27, 0, -24.5, '#4a342d', 1.2)
    // deux petites courbes vers le haut : le sourire
    c.beginPath()
    c.moveTo(-5, -25)
    c.quadraticCurveTo(-3, -21.5, 0, -24.5)
    c.quadraticCurveTo(3, -21.5, 5, -25)
    c.strokeStyle = '#4a342d'
    c.lineWidth = 1.3
    c.stroke()
  }
  for (const side of [-1, 1]) {
    line(c, side * 8, -28, side * 21, -31, 'rgba(255,255,255,0.5)', 0.8)
    line(c, side * 8, -26, side * 21, -24, 'rgba(255,255,255,0.5)', 0.8)
    circle(c, side * 11, -29, 2.8, 'rgba(214,120,112,0.4)')
  }
  c.restore()
}
