import { createElement, useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, type Ref } from 'react'
import { drawStroke, drawStrokes } from './drawing'
import { accessoryNode, paintFor, renderSpecDefs, type ModelDef } from './models'
import type { Snap, Stroke, Tool } from './colorie'
import css from './ColoriePage.module.css'

export interface CanvasHandle { thumb: () => Promise<string> }

interface Props {
  ref?: Ref<CanvasHandle>
  model: ModelDef
  snap: Snap
  tool: Tool
  color: string
  size: number
  onFill: (id: string, x: number, y: number) => void
  onStroke: (s: Stroke) => void
}

/** Le dessin (zones à remplir) avec, par-dessus, le calque de traits au doigt. */
export default function Canvas({ ref, model, snap, tool, color, size, onFill, onStroke }: Props) {
  const pid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const svgRef = useRef<SVGSVGElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const baseRef = useRef<HTMLCanvasElement | null>(null)
  const cur = useRef<Stroke | null>(null)
  const raf = useRef(0)
  const strokesRef = useRef<Stroke[]>(snap.strokes)

  const scale = useCallback(() => {
    const c = canvasRef.current
    return c ? c.width / model.w : 1
  }, [model.w])

  const paintMain = useCallback(() => {
    const c = canvasRef.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    ctx.clearRect(0, 0, c.width, c.height)
    if (baseRef.current) ctx.drawImage(baseRef.current, 0, 0)
    if (cur.current) drawStroke(ctx, cur.current, scale())
  }, [scale])

  const paintBase = useCallback(() => {
    const c = canvasRef.current
    if (!c) return
    if (!baseRef.current) baseRef.current = document.createElement('canvas')
    const b = baseRef.current
    b.width = c.width
    b.height = c.height
    const ctx = b.getContext('2d')
    if (ctx) drawStrokes(ctx, strokesRef.current, scale())
    paintMain()
  }, [paintMain, scale])

  // Taille du calque = taille affichée (net sur les écrans haute densité)
  useEffect(() => {
    const wrap = wrapRef.current
    const c = canvasRef.current
    if (!wrap || !c) return
    const fit = () => {
      const r = wrap.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      c.width = Math.max(1, Math.round(r.width * dpr))
      c.height = Math.max(1, Math.round(r.height * dpr))
      paintBase()
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [paintBase, model.id])

  useEffect(() => { strokesRef.current = snap.strokes; paintBase() }, [snap.strokes, paintBase])
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const point = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * model.w, ((e.clientY - r.top) / r.height) * model.h] as const
  }

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool === 'fill') return
    e.currentTarget.setPointerCapture(e.pointerId)
    const [x, y] = point(e)
    cur.current = { t: tool, c: color, w: size, p: [x, y] }
    paintMain()
  }
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = cur.current
    if (!s) return
    const [x, y] = point(e)
    const n = s.p.length
    if (Math.hypot(x - s.p[n - 2], y - s.p[n - 1]) < 1.1) return
    s.p.push(x, y)
    cancelAnimationFrame(raf.current)
    raf.current = requestAnimationFrame(paintMain)
  }
  const up = () => {
    const s = cur.current
    cur.current = null
    if (s) onStroke(s)
    paintMain()
  }

  useImperativeHandle(ref, () => ({
    thumb: () => new Promise<string>(resolve => {
      const svg = svgRef.current
      if (!svg) { resolve(''); return }
      const W = 240
      const H = Math.round((W * model.h) / model.w)
      const clone = svg.cloneNode(true) as SVGSVGElement
      clone.setAttribute('width', String(W))
      clone.setAttribute('height', String(H))
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
      const img = new Image()
      img.onload = () => {
        const out = document.createElement('canvas')
        out.width = W; out.height = H
        const ctx = out.getContext('2d')
        if (!ctx) { resolve(''); return }
        ctx.fillStyle = '#fffaf0'
        ctx.fillRect(0, 0, W, H)
        ctx.drawImage(img, 0, 0, W, H)
        const layer = document.createElement('canvas')
        layer.width = W; layer.height = H
        const lctx = layer.getContext('2d')
        if (lctx) drawStrokes(lctx, strokesRef.current, W / model.w)
        ctx.drawImage(layer, 0, 0)
        resolve(out.toDataURL('image/png'))
      }
      img.onerror = () => resolve('')
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone))
    }),
  }), [model.h, model.w])

  const specs = useMemo(() => Object.values(snap.fills), [snap.fills])
  const painting = tool === 'fill'

  return (
    <div className={css.canvasWrap} ref={wrapRef} style={{ aspectRatio: `${model.w} / ${model.h}`, width: `min(100%, calc(46vh * ${model.w / model.h}))` }}>
      <svg ref={svgRef} viewBox={`0 0 ${model.w} ${model.h}`} className={css.svg} role="img" aria-label={`Dessin : ${model.label}`}>
        {renderSpecDefs(specs, pid)}
        {model.layers.map((l, i) => {
          if ('decor' in l) return <g key={i} pointerEvents="none">{l.decor}</g>
          const r = l.region
          const spec = snap.fills[r.id] ?? r.fill
          const { fill, overlay } = paintFor(spec, pid)
          const common = { stroke: r.stroke ?? 'none', strokeWidth: r.sw, strokeLinejoin: 'round' as const, opacity: r.opacity, ...r.attrs }
          return (
            <g key={r.id}>
              {createElement(r.tag, {
                ...common, fill, className: painting ? css.region : undefined,
                onClick: painting ? (e: React.MouseEvent) => onFill(r.id, e.clientX, e.clientY) : undefined,
              })}
              {overlay && createElement(r.tag, { ...common, fill: overlay, stroke: 'none', pointerEvents: 'none' })}
            </g>
          )
        })}
        {model.dressable && snap.acc.map(id => accessoryNode(model.id, id))}
      </svg>
      <canvas
        ref={canvasRef}
        className={css.strokes}
        style={{ pointerEvents: painting ? 'none' : 'auto', touchAction: painting ? 'auto' : 'none' }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
    </div>
  )
}
