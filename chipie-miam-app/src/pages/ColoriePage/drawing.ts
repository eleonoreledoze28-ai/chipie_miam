import type { Stroke } from './colorie'

/** Rejoue des traits (en unités du dessin) sur un canvas ; k = pixels par unité. */
export function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, k: number) {
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  let w = s.w * k
  let alpha = 1
  if (s.t === 'eraser') { ctx.globalCompositeOperation = 'destination-out'; w *= 1.8 }
  else if (s.t === 'marker') { alpha = 0.55; w *= 1.8 }
  else if (s.t === 'pencil') { alpha = 0.92; w *= 0.45 }
  ctx.globalAlpha = alpha
  ctx.strokeStyle = s.c
  ctx.fillStyle = s.c
  ctx.lineWidth = Math.max(1, w)
  const p = s.p
  if (p.length < 4) {
    ctx.beginPath()
    ctx.arc(p[0] * k, p[1] * k, Math.max(0.5, w / 2), 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.beginPath()
    ctx.moveTo(p[0] * k, p[1] * k)
    for (let i = 2; i < p.length - 2; i += 2) {
      ctx.quadraticCurveTo(p[i] * k, p[i + 1] * k, ((p[i] + p[i + 2]) / 2) * k, ((p[i + 1] + p[i + 3]) / 2) * k)
    }
    ctx.lineTo(p[p.length - 2] * k, p[p.length - 1] * k)
    ctx.stroke()
  }
  ctx.restore()
}

export function drawStrokes(ctx: CanvasRenderingContext2D, strokes: Stroke[], k: number) {
  strokes.forEach(s => drawStroke(ctx, s, k))
}
