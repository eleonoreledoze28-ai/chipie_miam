import { useCallback, useEffect, useImperativeHandle, useRef, useState, type PointerEvent as RPointerEvent, type Ref } from 'react'
import Bunny, { type BunnyMood } from './Bunny'
import Scene, { BOWL_PX, RACK_PX } from './Scene'
import Hideout, { Ears } from '../CacheCachePage/Hideout'
import { createEngine, type Engine } from './engine'
import type { Act, QuirkId } from './life'
import type { SceneWeather } from './skyLight'
import type { Season } from './tamagotchiData'
import { playSfx } from '../../services/sfx'
import { haptic } from '../../services/haptics'
import { confetti } from '../../services/confetti'
import css from './Stage.module.css'

export type GameKind = 'brush' | 'ball' | 'hide' | 'course'
export type DragKind = 'food' | 'water' | 'hay'
export type EatKind = 'normal' | 'fav' | 'meh'

export interface StageHandle {
  eat(kind: EatKind): void
  drink(): void
  hay(): void
  hug(): void
  nap(ms: number): void
  binky(): void
  startGame(kind: GameKind): void
  stopGame(): void
  /** vrai si elle dort pour la nuit : on ne la dérange pas avec les soins */
  sleepingTight(): boolean
}

interface Props {
  ref?: Ref<StageHandle>
  hour: number
  season: Season
  weather: SceneWeather
  background: string | null
  decorations: string[]
  accessory: string | null
  party: boolean
  mood: BunnyMood
  quirk: QuirkId
  stats: { faim: number; soif: number; bonheur: number; energie: number; proprete: number }
  bubble: string | null
  dragKind: DragKind | null
  butterfly: boolean
  parcel: boolean
  cake: boolean
  onStroke(): void
  onKiss(): void
  onWake(): void
  onCatchButterfly(): void
  onOpenParcel(): void
  onBlowCake(): void
  onGameEnd(kind: GameKind, score: number): void
}

interface Tuft { id: number; x: number; y: number }
type Game =
  | { kind: 'brush'; ready: boolean; tufts: Tuft[]; total: number }
  | { kind: 'ball'; catches: number }
  | { kind: 'course'; running: boolean; results: ('ok' | 'hit' | null)[] }
  | { kind: 'hide'; round: number; answer: number; tries: number; phase: 'hiding' | 'guess' | 'found'; wrong: number | null; found: number }

const BALL_TARGET = 5
const HIDE_ROUNDS = 3
const COURSE_XS = [0.3, 0.46, 0.62, 0.78]
const COURSE_START = 0.1
const COURSE_END = 0.94
const COURSE_SPEED = 0.26
const HIDE_SPOTS: { x: number; kind: 'bush' | 'box' | 'pot' }[] = [
  { x: 0.2, kind: 'bush' }, { x: 0.5, kind: 'box' }, { x: 0.8, kind: 'pot' },
]

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

export default function Stage(props: Props) {
  const { ref, hour, season, weather, background, decorations, accessory, party, mood, bubble, dragKind, butterfly, parcel, cake } = props
  const P = useRef(props)
  useEffect(() => { P.current = props })

  const rootRef = useRef<HTMLDivElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const flipRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const fxRef = useRef<HTMLDivElement>(null)
  const cursorRef = useRef<HTMLDivElement>(null)
  const ballRef = useRef<HTMLDivElement>(null)
  const engRef = useRef<Engine | null>(null)

  const [pose, setPose] = useState<Act>('sit')
  const [cw, setCw] = useState(388)
  const [bowl, setBowl] = useState(0.5)
  const [hayLevel, setHayLevel] = useState(0.45)
  const [game, setGame] = useState<Game | null>(null)
  const [parcelOpen, setParcelOpen] = useState(false)
  const [cakeBlown, setCakeBlown] = useState(false)
  const gameRef = useRef<Game | null>(null)
  useEffect(() => { gameRef.current = game }, [game])
  const throwing = useRef(false)
  const courseRaf = useRef(0)
  const jumpRef = useRef<(() => void) | null>(null)

  // Repères de la scène en fraction de largeur (le dessin est centré dans le cadre)
  const off = Math.max(0, (400 - cw) / 2)
  const fx = useCallback((svgX: number) => (svgX - off) / cw, [off, cw])
  const marks = useRef({ bed: 0.25, bowl: 0.5, rack: 0.72 })
  useEffect(() => {
    marks.current = { bed: fx(96), bowl: fx(BOWL_PX) - 46 / cw, rack: fx(RACK_PX) - 52 / cw }
  }, [fx, cw])

  // ----- taille de la scène
  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setCw(el.clientWidth || 388))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // ----- particules (emojis qui s'envolent), sans repasser par React
  const spawn = useCallback((emoji: string, px: number, py: number, rise = 70) => {
    const layer = fxRef.current
    if (!layer || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const el = document.createElement('span')
    el.textContent = emoji
    el.style.cssText = `position:absolute;left:${px}px;top:${py}px;font-size:${14 + Math.random() * 8}px;pointer-events:none;will-change:transform,opacity`
    layer.appendChild(el)
    const dx = (Math.random() - 0.5) * 50
    el.animate(
      [
        { transform: 'translate(-50%,-50%) scale(0.5)', opacity: 0 },
        { transform: `translate(calc(-50% + ${dx / 2}px),${-rise * 0.5}px) scale(1.15)`, opacity: 1, offset: 0.3 },
        { transform: `translate(calc(-50% + ${dx}px),${-rise}px) scale(0.9)`, opacity: 0 },
      ],
      { duration: 1100 + Math.random() * 400, easing: 'ease-out' },
    ).onfinish = () => el.remove()
  }, [])

  /** point sur Chipie (tête ou corps) dans le repère de la scène */
  const bunnyPoint = useCallback((where: 'head' | 'body') => {
    const root = rootRef.current?.getBoundingClientRect()
    const w = wrapRef.current?.getBoundingClientRect()
    if (!root || !w) return { x: 100, y: 150 }
    const face = engRef.current?.face() ?? 1
    const ux = where === 'head' ? (face > 0 ? 0.78 : 0.22) : 0.5
    const uy = where === 'head' ? 0.38 : 0.62
    return { x: w.left - root.left + w.width * ux, y: w.top - root.top + w.height * uy }
  }, [])

  const burst = useCallback((emojis: string[], where: 'head' | 'body' = 'head') => {
    const p = bunnyPoint(where)
    emojis.forEach((e, i) => setTimeout(() => spawn(e, p.x + (Math.random() - 0.5) * 40, p.y - 6), i * 110))
  }, [bunnyPoint, spawn])

  // ----- moteur de vie
  useEffect(() => {
    const eng = createEngine({
      onPose: a => setPose(a),
      onMove: (x, face) => {
        const w = wrapRef.current
        if (w) w.style.left = `${x * 100}%`
        const f = flipRef.current
        if (f) f.style.transform = `scaleX(${face})`
      },
      brain: () => ({
        hour: P.current.hour, quirk: P.current.quirk, faim: P.current.stats.faim, soif: P.current.stats.soif,
        bonheur: P.current.stats.bonheur, energie: P.current.stats.energie, awake: false, bedX: marks.current.bed,
      }),
    })
    engRef.current = eng
    eng.place(0.5)
    let raf = 0
    let last = performance.now()
    const loop = (t: number) => {
      const dt = Math.min(0.06, (t - last) / 1000)
      last = t
      if (!document.hidden) eng.tick(dt, t)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); engRef.current = null }
  }, [])

  // ----- les yeux de Chipie suivent le doigt
  useEffect(() => {
    const move = (e: globalThis.PointerEvent) => {
      const svg = svgRef.current
      const eng = engRef.current
      if (!svg || !eng) return
      const p = bunnyPoint('head')
      const root = rootRef.current?.getBoundingClientRect()
      if (!root) return
      const dx = (e.clientX - root.left - p.x) / 130
      const dy = (e.clientY - root.top - p.y) / 130
      svg.style.setProperty('--lx', String(clamp(dx, -1, 1) * eng.face()))
      svg.style.setProperty('--ly', String(clamp(dy, -1, 1)))
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [bunnyPoint])

  // ----- gamelle et mangeoire se vident doucement
  useEffect(() => {
    const i = setInterval(() => {
      setBowl(b => Math.max(0.05, b - 0.03))
      setHayLevel(h => Math.max(0.05, h - 0.025))
    }, 20000)
    return () => clearInterval(i)
  }, [])

  // ----- jeux
  const endGame = useCallback((kind: GameKind, score: number) => {
    const eng = engRef.current
    eng?.freeze(false)
    eng?.release()
    throwing.current = false
    cancelAnimationFrame(courseRaf.current)
    jumpRef.current = null
    if (wrapRef.current) wrapRef.current.style.visibility = ''
    if (ballRef.current) ballRef.current.style.opacity = '0'
    setGame(null)
    P.current.onGameEnd(kind, score)
  }, [])

  const startGame = useCallback((kind: GameKind) => {
    const eng = engRef.current
    if (!eng) return
    eng.freeze(true)
    throwing.current = false
    if (kind === 'brush') {
      const n = clamp(Math.round((100 - P.current.stats.proprete) / 8) + 4, 4, 12)
      const tufts: Tuft[] = Array.from({ length: n }, (_, i) => ({
        id: i, x: 24 + ((i * 37) % 42), y: 52 + ((i * 53) % 34),
      }))
      setGame({ kind, ready: false, tufts, total: n })
      eng.go([
        { act: 'walk', x: 0.5, ms: 600, done: () => { eng.setFace(1) } },
        { act: 'sit', ms: 300, face: 1, done: () => { eng.hold('pet'); setGame(g => (g && g.kind === 'brush' ? { ...g, ready: true } : g)) } },
      ])
    } else if (kind === 'course') {
      setGame({ kind, running: false, results: COURSE_XS.map(() => null) })
      eng.go([{
        act: 'walk', x: COURSE_START, ms: 600,
        done: () => {
          eng.setFace(1)
          setTimeout(() => {
            if (gameRef.current?.kind !== 'course') return
            eng.hold('run')
            setGame(g => (g && g.kind === 'course' ? { ...g, running: true } : g))
            let x = COURSE_START, vy = 0, h = 0
            let last = performance.now()
            const peaks = COURSE_XS.map(() => 0)
            const done: boolean[] = COURSE_XS.map(() => false)
            const results: ('ok' | 'hit' | null)[] = COURSE_XS.map(() => null)
            jumpRef.current = () => { if (h < 1) { vy = 430; haptic('soft'); playSfx('jump') } }
            const frame = (t: number) => {
              const dt = Math.min(0.05, (t - last) / 1000)
              last = t
              x += COURSE_SPEED * dt
              vy -= 1500 * dt
              h = Math.max(0, h + vy * dt)
              if (h === 0) vy = 0
              if (wrapRef.current) wrapRef.current.style.left = `${x * 100}%`
              if (flipRef.current) flipRef.current.style.transform = `translateY(${-h}px) scaleX(1)`
              COURSE_XS.forEach((ox, i) => {
                if (done[i]) return
                if (Math.abs(x - ox) < 0.05) peaks[i] = Math.max(peaks[i], h)
                if (x > ox + 0.05) {
                  done[i] = true
                  results[i] = peaks[i] >= 28 ? 'ok' : 'hit'
                  if (results[i] === 'ok') { playSfx('collect'); haptic('tap') } else { playSfx('hit'); haptic('error') }
                  setGame(g => (g && g.kind === 'course' ? { ...g, results: [...results] } : g))
                }
              })
              if (x >= COURSE_END) {
                jumpRef.current = null
                const cleared = results.filter(r => r === 'ok').length
                eng.place(x)
                setTimeout(() => endGame('course', cleared), 600)
                return
              }
              courseRaf.current = requestAnimationFrame(frame)
            }
            courseRaf.current = requestAnimationFrame(frame)
          }, 1100)
        },
      }])
    } else if (kind === 'ball') {
      setGame({ kind, catches: 0 })
      eng.go([{ act: 'sit', ms: 600 }])
    } else {
      const answer = Math.floor(Math.random() * 3)
      setGame({ kind, round: 0, answer, tries: 0, phase: 'hiding', wrong: null, found: 0 })
      eng.go([{ act: 'run', x: HIDE_SPOTS[answer].x, ms: 600, done: () => { if (wrapRef.current) wrapRef.current.style.visibility = 'hidden' } }])
      setTimeout(() => setGame(g => (g && g.kind === 'hide' && g.phase === 'hiding' ? { ...g, phase: 'guess' } : g)), 1500)
    }
  }, [endGame])

  // Balle : un tap lance la balle, Chipie court la chercher
  const throwBall = useCallback((e: RPointerEvent<HTMLDivElement>) => {
    const root = rootRef.current
    const eng = engRef.current
    const ball = ballRef.current
    if (!root || !eng || !ball || throwing.current) return
    const r = root.getBoundingClientRect()
    const x1 = clamp(e.clientX - r.left, 40, r.width - 40)
    const gy = r.height - 58
    const dir: 1 | -1 = x1 >= eng.pos() * r.width ? 1 : -1
    const bx = clamp(x1 + dir * 34, 30, r.width - 30)
    throwing.current = true
    haptic('soft')
    playSfx('pop')
    ball.style.opacity = '1'
    ball.animate(
      [
        { transform: `translate(${r.width / 2}px,${gy - 180}px)` },
        { transform: `translate(${(r.width / 2 + x1) / 2}px,${gy - 230}px)`, offset: 0.3 },
        { transform: `translate(${x1}px,${gy}px)`, offset: 0.58, easing: 'ease-out' },
        { transform: `translate(${x1 + dir * 18}px,${gy - 34}px)`, offset: 0.75, easing: 'ease-in' },
        { transform: `translate(${bx}px,${gy}px)` },
      ],
      { duration: 950, fill: 'forwards', easing: 'ease-in' },
    )
    const stand = (bx - dir * 50) / r.width
    eng.go([
      { act: 'run', x: clamp(stand, 0.08, 0.92), ms: 600 },
      {
        act: 'hop', ms: 520, face: dir,
        done: () => {
          throwing.current = false
          playSfx('collect')
          haptic('tap')
          burst(['⭐', '✨'])
          const g = gameRef.current
          if (!g || g.kind !== 'ball') return
          const next = { ...g, catches: g.catches + 1 }
          gameRef.current = next
          setGame(next)
          if (next.catches >= BALL_TARGET) setTimeout(() => endGame('ball', BALL_TARGET), 350)
        },
      },
    ])
  }, [burst, endGame])

  // Brossage : on frôle les touffes avec le doigt
  const brushMove = useCallback((e: RPointerEvent<HTMLDivElement>) => {
    const root = rootRef.current
    const cur = cursorRef.current
    if (!root) return
    const r = root.getBoundingClientRect()
    if (cur) cur.style.transform = `translate(${e.clientX - r.left - 18}px,${e.clientY - r.top - 18}px) rotate(-18deg)`
    if (!(e.buttons || e.pointerType === 'touch')) return
    const hit: number[] = []
    root.querySelectorAll<HTMLElement>('[data-tuft]').forEach(t => {
      const b = t.getBoundingClientRect()
      if (Math.hypot(e.clientX - (b.left + b.width / 2), e.clientY - (b.top + b.height / 2)) < 30) hit.push(Number(t.dataset.tuft))
    })
    if (!hit.length) return
    hit.forEach(() => { haptic('soft'); playSfx('brush') })
    const g = gameRef.current
    if (!g || g.kind !== 'brush') return
    g.tufts.filter(t => hit.includes(t.id)).forEach(t => {
      const w = wrapRef.current?.getBoundingClientRect()
      if (w) spawn(t === g.tufts[0] ? '✨' : '🪶', w.left - r.left + (w.width * t.x) / 100, w.top - r.top + (w.height * t.y) / 100, 50)
    })
    const left = g.tufts.filter(t => !hit.includes(t.id))
    setGame({ ...g, tufts: left })
    if (left.length === 0) {
      playSfx('chime')
      haptic('success')
      burst(['💖', '✨', '💖'])
      setTimeout(() => endGame('brush', g.total), 650)
    }
  }, [burst, endGame, spawn])

  // Cache-cache
  const pickHide = useCallback((i: number) => {
    const g = gameRef.current
    const eng = engRef.current
    if (!g || g.kind !== 'hide' || g.phase !== 'guess' || !eng) return
    if (i === g.answer) {
      playSfx('chime')
      haptic('success')
      setGame({ ...g, phase: 'found', wrong: null, found: g.found + 1 })
      eng.place(HIDE_SPOTS[i].x)
      if (wrapRef.current) wrapRef.current.style.visibility = ''
      eng.go([{ act: 'binky', ms: 900 }])
      burst(['💖', '🎉'], 'body')
      setTimeout(() => {
        const cur = gameRef.current
        if (!cur || cur.kind !== 'hide') return
        if (cur.round + 1 >= HIDE_ROUNDS) { endGame('hide', cur.found); return }
        const answer = Math.floor(Math.random() * 3)
        setGame({ ...cur, round: cur.round + 1, answer, tries: 0, phase: 'hiding', wrong: null })
        eng.go([{ act: 'run', x: HIDE_SPOTS[answer].x, ms: 600, done: () => { if (wrapRef.current) wrapRef.current.style.visibility = 'hidden' } }])
        setTimeout(() => setGame(x => (x && x.kind === 'hide' && x.phase === 'hiding' ? { ...x, phase: 'guess' } : x)), 1400)
      }, 1700)
    } else {
      playSfx('error')
      haptic('error')
      setGame({ ...g, tries: g.tries + 1, wrong: i })
      setTimeout(() => setGame(x => (x && x.kind === 'hide' ? { ...x, wrong: null } : x)), 600)
    }
  }, [burst, endGame])

  // ----- gestes sur Chipie : caresse (glisser) et bisou / chatouille (toucher)
  const touch = useRef<{ x: number; y: number; t: number; moved: number; stroke: number; stroking: boolean; lastHeart: number; lastHaptic: number } | null>(null)

  const wakeUp = useCallback(() => {
    const eng = engRef.current
    if (!eng) return
    touch.current = null
    eng.wake()
    eng.go([{ act: 'yawn', ms: 1900 }])
    haptic('soft')
    P.current.onWake()
  }, [])

  const onDown = useCallback((e: RPointerEvent<HTMLDivElement>) => {
    if (gameRef.current) return
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* pointeur déjà relâché */ }
    touch.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, moved: 0, stroke: 0, stroking: false, lastHeart: 0, lastHaptic: 0 }
  }, [])

  const onMove = useCallback((e: RPointerEvent<HTMLDivElement>) => {
    const s = touch.current
    const eng = engRef.current
    if (!s || !eng) return
    const d = Math.hypot(e.clientX - s.x, e.clientY - s.y)
    s.x = e.clientX; s.y = e.clientY
    s.moved += d
    if (!s.stroking && s.moved > 14) {
      if (eng.asleep()) { wakeUp(); return }
      s.stroking = true
      eng.hold('pet')
    }
    if (!s.stroking) return
    s.stroke += d
    const now = e.timeStamp
    if (now - s.lastHeart > 330) {
      s.lastHeart = now
      const r = rootRef.current?.getBoundingClientRect()
      if (r) spawn(now % 3 > 0.9 ? '❤️' : '💕', e.clientX - r.left, e.clientY - r.top - 10, 60)
    }
    if (now - s.lastHaptic > 420) { s.lastHaptic = now; haptic('soft') }
    if (s.stroke >= 260) {
      s.stroke -= 260
      playSfx('pop')
      P.current.onStroke()
    }
  }, [spawn, wakeUp])

  const onUp = useCallback((e: RPointerEvent<HTMLDivElement>) => {
    const s = touch.current
    const eng = engRef.current
    touch.current = null
    if (!s || !eng) return
    if (s.stroking) { eng.release(); return }
    if (e.timeStamp - s.t > 420 || s.moved > 14) return
    if (eng.asleep()) { wakeUp(); return }
    // simple toucher : sur la tête c'est un bisou, ailleurs une chatouille
    const w = wrapRef.current?.getBoundingClientRect()
    const onHead = !!w && (s.y - w.top) / w.height < 0.55
    if (onHead) {
      haptic('tap'); playSfx('chime')
      eng.go([{ act: 'pet', ms: 1300 }])
      burst(['💋', '❤️', '💕'])
      P.current.onKiss()
    } else {
      haptic('tap'); playSfx('pop')
      eng.go([{ act: 'hop', ms: 520 }])
      burst(['💨'], 'body')
    }
  }, [burst, wakeUp])

  // ----- commandes venues de la page
  useImperativeHandle(ref, () => ({
    eat(kind) {
      const eng = engRef.current
      if (!eng) return
      eng.go(kind === 'meh' ? [{ act: 'meh', ms: 1900 }]
        : kind === 'fav' ? [{ act: 'eat', ms: 1700 }, { act: 'binky', ms: 900 }]
        : [{ act: 'eat', ms: 2300 }])
      if (kind === 'fav') burst(['😍', '💖', '✨'])
    },
    drink() {
      const eng = engRef.current
      if (!eng) return
      setBowl(1)
      eng.go([{ act: 'walk', x: marks.current.bowl, ms: 600 }, { act: 'drink', ms: 2800, face: 1, done: () => setBowl(0.62) }])
    },
    hay() {
      const eng = engRef.current
      if (!eng) return
      setHayLevel(1)
      eng.go([{ act: 'walk', x: marks.current.rack, ms: 600 }, { act: 'graze', ms: 3000, face: 1, done: () => setHayLevel(0.6) }])
    },
    hug() {
      const eng = engRef.current
      if (!eng) return
      eng.go([{ act: 'walk', x: 0.5, ms: 600 }, { act: 'pet', ms: 2300, face: 1 }])
      setTimeout(() => burst(['🥰', '❤️', '💕']), 900)
    },
    nap(ms) {
      engRef.current?.go([{ act: 'walk', x: marks.current.bed, ms: 600 }, { act: 'sleep', ms }, { act: 'yawn', ms: 1900 }])
    },
    binky() { engRef.current?.go([{ act: 'binky', ms: 900 }]) },
    startGame,
    stopGame() {
      const g = gameRef.current
      if (g) endGame(g.kind, 0)
    },
    sleepingTight: () => engRef.current?.sleepingTight(P.current.hour) ?? false,
  }), [startGame, endGame, burst])

  const shown: Act = game?.kind === 'brush' && game.ready ? 'pet' : pose
  const dropZone = (id: string, svgX: number, w: number, h: number, hint: boolean) => (
    <div data-drop={id} className={`${css.zone} ${hint ? css.hint : ''}`}
      style={{ left: svgX - off - w / 2, bottom: 40, width: w, height: h }} />
  )

  return (
    <div className={css.stage} ref={rootRef}>
      <Scene hour={hour} season={season} weather={weather} background={background} decorations={decorations} bowl={bowl} hay={hayLevel}>
        <div className={css.layer}>
          {dropZone('bowl', BOWL_PX, 90, 64, dragKind === 'water')}
          {dropZone('rack', RACK_PX, 84, 80, dragKind === 'hay')}

          {game?.kind === 'course' && COURSE_XS.map((ox, i) => (
            <span key={i} className={`${css.obstacle} ${game.results[i] === 'hit' ? css.obstacleHit : ''} ${game.results[i] === 'ok' ? css.obstacleOk : ''}`} style={{ left: `${ox * 100}%` }}>
              {i % 2 === 0 ? (
                <svg viewBox="0 0 48 36"><rect x="5" y="4" width="5" height="32" rx="2" fill="#c99a52" /><rect x="38" y="4" width="5" height="32" rx="2" fill="#c99a52" /><rect x="4" y="9" width="40" height="5" rx="2" fill="#e5484d" /><rect x="4" y="19" width="40" height="5" rx="2" fill="#fff" /></svg>
              ) : (
                <svg viewBox="0 0 48 36"><rect x="3" y="14" width="42" height="20" rx="10" fill="#8a5a33" /><ellipse cx="43" cy="24" rx="5" ry="10" fill="#c99a62" /><ellipse cx="43" cy="24" rx="2.2" ry="5" fill="#8a5a33" /><path d="M10 20 q6 -3 12 0 M20 28 q6 -3 12 0" stroke="#6b4426" strokeWidth="1.6" fill="none" /></svg>
              )}
            </span>
          ))}

          {/* cachettes du jeu « Où est Chipie ? » */}
          {game?.kind === 'hide' && HIDE_SPOTS.map((s, i) => (
            <button key={i} type="button" className={`${css.hideSpot} ${game.wrong === i ? css.wrong : ''}`}
              style={{ left: `${s.x * 100}%` }} disabled={game.phase !== 'guess'} onClick={() => pickHide(i)} aria-label={`Cachette ${i + 1}`}>
              <Hideout kind={s.kind} />
              {game.phase === 'guess' && game.tries >= 2 && i === game.answer && <span className={css.peek}><Ears /></span>}
            </button>
          ))}

          <div ref={wrapRef} data-drop="chipie"
            className={`${css.bunny} ${dragKind === 'food' ? css.hintBunny : ''}`}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
            <div ref={flipRef} className={css.flip}>
              <Bunny ref={svgRef} pose={shown} mood={mood} accessory={accessory} party={party} />
            </div>
            {/* touffes à brosser */}
            {game?.kind === 'brush' && game.ready && game.tufts.map(t => (
              <span key={t.id} data-tuft={t.id} className={css.tuft} style={{ left: `${t.x}%`, top: `${t.y}%` }}>
                <svg viewBox="0 0 24 16" width="100%" height="100%"><path d="M2 12 Q4 2 9 8 Q10 0 15 7 Q19 2 22 12 Q12 16 2 12 Z" fill="#d9c7ad" stroke="#a58d6c" strokeWidth="1" /></svg>
              </span>
            ))}
          </div>

          {/* cadeau, gâteau */}
          {parcel && !parcelOpen && (
            <button type="button" className={css.parcel} aria-label="Ouvrir le colis" onClick={() => { setParcelOpen(true); haptic('success'); playSfx('collect'); burst(['🎁', '✨'], 'body'); setTimeout(() => { setParcelOpen(false); props.onOpenParcel() }, 450) }}>
              <svg viewBox="0 0 60 56">
                <path d="M6 20 L30 8 L54 20 L30 32 Z" fill="#e3b872" /><path d="M6 20 L30 32 L30 54 L6 42 Z" fill="#c99a52" /><path d="M54 20 L30 32 L30 54 L54 42 Z" fill="#b5873f" />
                <path d="M30 8 L30 32 M18 14 L42 26" stroke="#e5484d" strokeWidth="5" /><path d="M30 32 L30 54" stroke="#c93a3f" strokeWidth="5" />
                <path d="M30 8 Q22 -2 18 6 Q24 10 30 8 Q36 10 42 6 Q38 -2 30 8" fill="#e5484d" />
              </svg>
            </button>
          )}
          {cake && (
            <button type="button" className={css.cake} aria-label="Souffler les bougies" onClick={() => { if (cakeBlown) return; setCakeBlown(true); playSfx('chime'); haptic('win'); confetti(70); burst(['🎉', '🥳', '💖']); props.onBlowCake() }}>
              <svg viewBox="0 0 80 78">
                <ellipse cx="40" cy="68" rx="34" ry="7" fill="rgba(0,0,0,0.2)" />
                <rect x="10" y="42" width="60" height="26" rx="6" fill="#f9d9e3" /><rect x="18" y="26" width="44" height="20" rx="5" fill="#fff0f5" />
                <path d="M10 48 q6 8 12 0 q6 8 12 0 q6 8 12 0 q6 8 12 0 q6 8 12 0" fill="#ff7aa8" />
                <path d="M18 32 q5 7 11 0 q5 7 11 0 q5 7 11 0" fill="#ffb3cc" />
                {[28, 40, 52].map(x => (
                  <g key={x}>
                    <rect x={x - 2} y="12" width="4" height="15" fill={x === 40 ? '#5ac8fa' : '#ffd84a'} />
                    {!cakeBlown && <path className={css.flame} d={`M${x} 3 Q${x + 4} 8 ${x} 12 Q${x - 4} 8 ${x} 3`} fill="#ffb02e" />}
                  </g>
                ))}
              </svg>
            </button>
          )}
        </div>
      </Scene>

      {/* papillon à attraper */}
      {butterfly && (
        <button type="button" className={css.butterfly} aria-label="Attraper le papillon"
          onClick={() => { haptic('success'); playSfx('collect'); props.onCatchButterfly() }}>
          <svg viewBox="-14 -12 28 24" width="100%" height="100%" className={css.bflyWings}>
            <ellipse cx="-6" cy="-3" rx="8" ry="6" fill="#ff8fc4" transform="rotate(-24 -6 -3)" /><ellipse cx="6" cy="-3" rx="8" ry="6" fill="#ff8fc4" transform="rotate(24 6 -3)" />
            <ellipse cx="-5" cy="4" rx="5" ry="4" fill="#ffc0de" /><ellipse cx="5" cy="4" rx="5" ry="4" fill="#ffc0de" />
            <circle cx="-7" cy="-4" r="2" fill="#fff" opacity="0.8" /><circle cx="7" cy="-4" r="2" fill="#fff" opacity="0.8" />
            <rect x="-1" y="-6" width="2" height="13" rx="1" fill="#4b3527" />
          </svg>
        </button>
      )}

      {/* balle */}
      <div ref={ballRef} className={css.ball} style={{ opacity: 0 }} aria-hidden="true">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#f2c230" /><path d="M2 9 Q12 16 22 9 M2 15 Q12 8 22 15" stroke="#fff" strokeWidth="2" fill="none" /><ellipse cx="8" cy="7" rx="4" ry="2.4" fill="#fff" opacity="0.5" /></svg>
      </div>

      {/* bulle de dialogue */}
      {bubble && <div className={css.bubble} key={bubble} role="status">{bubble}</div>}

      {/* mode de jeu : zone de lancer, brosse, aide */}
      {game?.kind === 'course' && (
        <div className={css.catcher} onPointerDown={() => jumpRef.current?.()} role="button" aria-label="Sauter">
          <span className={css.gameHud}>
            {game.running ? `🏃 Touche pour sauter ! ${game.results.filter(r => r === 'ok').length}/${COURSE_XS.length}` : '🏃 Chipie se met en place… prépare-toi !'}
          </span>
        </div>
      )}
      {game?.kind === 'ball' && (
        <div className={css.catcher} onPointerDown={throwBall} role="button" aria-label="Lancer la balle">
          <span className={css.gameHud}>🎾 {game.catches}/{BALL_TARGET} — touche le sol pour lancer !</span>
        </div>
      )}
      {game?.kind === 'brush' && (
        <div className={css.catcher} onPointerMove={brushMove} onPointerDown={brushMove}>
          <span className={css.gameHud}>🪮 {game.ready ? `Il reste ${game.tufts.length} touffe${game.tufts.length > 1 ? 's' : ''} — frotte avec ton doigt !` : 'Chipie arrive…'}</span>
          <div ref={cursorRef} className={css.brush}>
            <svg viewBox="0 0 36 36"><rect x="4" y="6" width="28" height="12" rx="4" fill="#c58a4b" /><g stroke="#f4e3c8" strokeWidth="2.4" strokeLinecap="round"><path d="M9 18 v10 M15 18 v12 M21 18 v12 M27 18 v10" /></g></svg>
          </div>
        </div>
      )}
      {game?.kind === 'hide' && (
        <span className={css.gameHud}>
          {game.phase === 'hiding' ? '🙈 Chipie se cache…' : game.phase === 'found' ? '🎉 Trouvée !' : `🔍 Où est Chipie ? (${game.round + 1}/${HIDE_ROUNDS})`}
        </span>
      )}
      {game && (
        <button type="button" className={css.stopGame} onClick={() => { const g = gameRef.current; if (g) endGame(g.kind, 0) }}>Arrêter</button>
      )}

      <div ref={fxRef} className={css.fx} aria-hidden="true" />
    </div>
  )
}
