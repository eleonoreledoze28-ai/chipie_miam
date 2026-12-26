/** Remplissage « pot de peinture » d'un dessin à main levée. */

type Rgb = [number, number, number]

function hslToRgb(h: number, s: number, l: number): Rgb {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)]
}

export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const WALL_ALPHA = 60

/**
 * Colorie, dans `fills`, la zone fermée par les traits de `lines` autour du point (x, y).
 * `colorAt` donne la couleur d'une ligne (permet le dégradé arc-en-ciel).
 * Renvoie le nombre de pixels peints (0 si on a touché un trait).
 */
export function floodFill(lines: ImageData, fills: ImageData, x: number, y: number, colorAt: (y: number) => Rgb): number {
  const { width: w, height: h } = lines
  const src = lines.data
  const wall = (i: number) => src[i * 4 + 3] > WALL_ALPHA

  // Si on tombe pile sur un trait, on cherche une case libre juste à côté
  let start = -1
  for (let r = 0; r <= 4 && start < 0; r++) {
    for (let dy = -r; dy <= r && start < 0; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const px = x + dx, py = y + dy
        if (px < 0 || py < 0 || px >= w || py >= h) continue
        if (!wall(py * w + px)) { start = py * w + px; break }
      }
    }
  }
  if (start < 0) return 0

  const mark = new Uint8Array(w * h)
  const region: number[] = []
  const stack = [start]
  mark[start] = 1
  while (stack.length) {
    const i = stack.pop()!
    region.push(i)
    const px = i % w
    const py = (i - px) / w
    if (px > 0 && !mark[i - 1] && !wall(i - 1)) { mark[i - 1] = 1; stack.push(i - 1) }
    if (px < w - 1 && !mark[i + 1] && !wall(i + 1)) { mark[i + 1] = 1; stack.push(i + 1) }
    if (py > 0 && !mark[i - w] && !wall(i - w)) { mark[i - w] = 1; stack.push(i - w) }
    if (py < h - 1 && !mark[i + w] && !wall(i + w)) { mark[i + w] = 1; stack.push(i + w) }
  }

  // La couleur passe sous les traits (2 pixels) pour ne laisser aucun liseré blanc
  let frontier = region
  for (let pass = 0; pass < 2; pass++) {
    const added: number[] = []
    for (const i of frontier) {
      const px = i % w
      const py = (i - px) / w
      const around = [px > 0 ? i - 1 : -1, px < w - 1 ? i + 1 : -1, py > 0 ? i - w : -1, py < h - 1 ? i + w : -1]
      for (const n of around) {
        if (n >= 0 && !mark[n] && wall(n)) { mark[n] = 1; added.push(n) }
      }
    }
    frontier = added
    region.push(...added)
  }

  const out = fills.data
  for (const i of region) {
    const [r, g, b] = colorAt(Math.floor(i / w))
    out[i * 4] = r; out[i * 4 + 1] = g; out[i * 4 + 2] = b; out[i * 4 + 3] = 255
  }
  return region.length
}

/** Couleur fixe, ou arc-en-ciel du haut vers le bas du dessin */
export function colorFn(spec: string, height: number): (y: number) => Rgb {
  if (spec === 'rainbow') return y => hslToRgb((y / height) * 300, 0.85, 0.62)
  const c = hexToRgb(spec)
  return () => c
}
