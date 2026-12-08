import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { renderToStaticMarkup } from 'react-dom/server'
import { VEGETAUX, type Vegetal } from '../../data/vegetaux'
import VegetalIllustration from '../../components/VegetalIllustration/VegetalIllustration'
import ChipieCharacter from '../../components/ChipieCharacter/ChipieCharacter'
import { confetti } from '../../services/confetti'
import {
  CH, CHIPIE_X, CW, GLIDE_MAX, GROUND_Y, BOSS_EVERY,
  createGame, meters, missionProgress, multiplier, step, worldOf,
} from './runner'
import type { Game, GameEvent, WorldId } from './runner'
import { drawAmbience, drawChipie, drawEntity, drawFox, drawScroll, makeScenery } from './art'
import type { Scenery, Sprites } from './art'
import { useRunnerAudio } from './useRunnerAudio'
import styles from './CoursePage.module.css'

const BEST_KEY = 'chipie-course-best'
const DIST_KEY = 'chipie-course-dist'
const STEP_MS = 1000 / 60

const readNumber = (key: string) => {
  try { return parseInt(localStorage.getItem(key) || '0', 10) || 0 } catch { return 0 }
}
const prefersReducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// ── Images des aliments, fabriquées à partir des illustrations de l'appli ──
let spriteCache: Sprites | null = null
function vegetalImage(vegetal: Vegetal): HTMLImageElement {
  const svg = renderToStaticMarkup(<VegetalIllustration vegetal={vegetal} />)
    .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" ')
  const img = new Image()
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  return img
}
function getSprites(): Sprites {
  if (!spriteCache) {
    const some = (list: Vegetal[], n: number) => [...list].sort(() => Math.random() - 0.5).slice(0, n).map(vegetalImage)
    spriteCache = {
      good: some(VEGETAUX.filter(v => v.restriction === 'aucune'), 14),
      toxic: some(VEGETAUX.filter(v => v.restriction === 'a_eviter'), 8),
    }
  }
  return spriteCache
}

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; r: number; g: number }
interface Floating { x: number; y: number; text: string; life: number; color: string; size: number }

interface Scene {
  game: Game
  particles: Particle[]
  floats: Floating[]
  run: number
  roll: number
  squash: number
  shake: number
  flash: number
  banner: { title: string; sub: string; t: number } | null
  /** images restantes de ralenti après la dernière vie */
  dying: number
  /** renard qui s'enfuit après le boss */
  foxX: number
  foxLeaving: boolean
  fade: { from: WorldId; t: number } | null
  input: { jump: boolean; duck: boolean; jumpHeld: boolean; duckHeld: boolean }
}

function newScene(): Scene {
  return {
    game: createGame(), particles: [], floats: [], run: 0, roll: 0, squash: 0, shake: 0, flash: 0,
    banner: { title: 'Le potager', sub: 'Monde 1', t: 130 }, dying: 0, foxX: -60, foxLeaving: false, fade: null,
    input: { jump: false, duck: false, jumpHeld: false, duckHeld: false },
  }
}

interface Hud { score: number; lives: number; combo: number; meters: number; mission: number; missionDone: boolean; label: string; target: number; next: number }
const hudOf = (g: Game): Hud => ({
  score: g.score, lives: g.lives, combo: g.combo, meters: meters(g),
  mission: Math.min(g.mission.target, missionProgress(g)), missionDone: g.missionDone,
  label: g.mission.label, target: g.mission.target,
  next: g.boss ? 0 : Math.max(0, g.nextBossAt - meters(g)),
})

interface Result { score: number; meters: number; collected: number; combo: number; bosses: number; record: boolean; distRecord: boolean }

type Screen = 'menu' | 'play' | 'end'

/** Petite scène animée du menu : Chipie qui court, poursuivie par le renard. */
function MenuPreview() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const scale = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = CW * scale
    canvas.height = CH * scale
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    const scenery = makeScenery('potager', scale)
    const still = prefersReducedMotion()
    let t = 0
    let raf = 0
    const draw = () => {
      t++
      const dist = t * 3.4
      ctx.drawImage(scenery.sky, 0, 0, CW, CH)
      drawAmbience(ctx, 'potager', t, dist)
      for (const l of scenery.layers) drawScroll(ctx, l.img, dist * l.speed)
      drawScroll(ctx, scenery.ground, dist)
      drawFox(ctx, 74 + Math.sin(t * 0.02) * 12, GROUND_Y, t * 0.28, 1.25, true, true)
      ctx.save()
      ctx.translate(216, GROUND_Y)
      ctx.scale(1.45, 1.45)
      drawChipie(ctx, { x: 0, y: 0, run: t * 0.27, air: false, vy: 0, duck: false, gliding: false, roll: 0, squash: 0, mood: 'happy', tick: t })
      ctx.restore()
      drawScroll(ctx, scenery.front, dist * 1.35)
      if (!still) raf = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(raf)
  }, [])
  return <canvas ref={ref} className={styles.previewCanvas} aria-hidden="true" />
}

export default function CoursePage() {
  const navigate = useNavigate()
  const audio = useRunnerAudio()
  const playRef = useRef(audio.play)
  useEffect(() => { playRef.current = audio.play }, [audio.play])

  const [screen, setScreen] = useState<Screen>('menu')
  const [round, setRound] = useState(0)
  const [hud, setHud] = useState<Hud>(() => hudOf(createGame()))
  const [countdown, setCountdown] = useState(3)
  const [paused, setPaused] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [stars, setStars] = useState(0)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<Scene>(newScene())
  const holdRef = useRef(false) // vrai tant que le décompte ou la pause bloque le jeu
  const pointerRef = useRef<{ y: number; fired: boolean; timer: number } | null>(null)

  const pressJump = useCallback(() => {
    if (holdRef.current) return
    sceneRef.current.input.jump = true
    sceneRef.current.input.jumpHeld = true
  }, [])
  const releaseJump = useCallback(() => { sceneRef.current.input.jumpHeld = false }, [])
  const pressDuck = useCallback(() => {
    if (holdRef.current) return
    sceneRef.current.input.duck = true
    sceneRef.current.input.duckHeld = true
  }, [])
  const releaseDuck = useCallback(() => { sceneRef.current.input.duckHeld = false }, [])

  const startGame = useCallback(() => {
    getSprites()
    sceneRef.current = newScene()
    holdRef.current = true
    setHud(hudOf(sceneRef.current.game))
    setResult(null)
    setStars(0)
    setPaused(false)
    setCountdown(3)
    setRound(r => r + 1)
    setScreen('play')
  }, [])

  // ── Décompte 3, 2, 1 ──
  useEffect(() => {
    if (screen !== 'play' || paused || countdown <= 0) return
    holdRef.current = true
    playRef.current('count')
    const id = window.setTimeout(() => {
      setCountdown(n => n - 1)
      if (countdown === 1) {
        holdRef.current = false
        playRef.current('go')
      }
    }, 700)
    return () => window.clearTimeout(id)
  }, [screen, countdown, paused])

  const pause = useCallback(() => {
    holdRef.current = true
    sceneRef.current.input = { jump: false, duck: false, jumpHeld: false, duckHeld: false }
    setPaused(true)
  }, [])
  const resume = useCallback(() => {
    setPaused(false)
    setCountdown(3)
  }, [])

  useEffect(() => {
    if (screen !== 'play') return
    const onHide = () => { if (document.hidden) pause() }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [screen, pause])

  // ── Clavier ──
  useEffect(() => {
    if (screen !== 'play') return
    const down = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); if (!e.repeat) pressJump() }
      else if (e.key === 'ArrowDown') { e.preventDefault(); if (!e.repeat) pressDuck() }
      else if (e.key === 'Escape' || e.key === 'p') pause()
    }
    const up = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowUp') releaseJump()
      else if (e.key === 'ArrowDown') releaseDuck()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [screen, pressJump, releaseJump, pressDuck, releaseDuck, pause])

  // ── Boucle de jeu ──
  useEffect(() => {
    if (screen !== 'play') return
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !wrap || !ctx) return

    const reduce = prefersReducedMotion()
    const sprites = getSprites()
    let scale = 1
    const sceneries = new Map<WorldId, Scenery>()
    const scenery = (w: WorldId) => {
      let s = sceneries.get(w)
      if (!s) sceneries.set(w, (s = makeScenery(w, scale)))
      return s
    }
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const width = Math.max(1, Math.round(wrap.clientWidth * dpr))
      if (width === canvas.width) return
      canvas.width = width
      canvas.height = Math.round(width * (CH / CW))
      scale = width / CW
      sceneries.clear()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrap)

    const burst = (s: Scene, x: number, y: number, colors: string[], n: number, power: number, gravity = 0.12) => {
      if (reduce) n = Math.ceil(n / 3)
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2
        const v = power * (0.35 + Math.random() * 0.65)
        const max = 20 + Math.random() * 18
        s.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6, life: max, max, color: colors[i % colors.length], r: 1.2 + Math.random() * 2.4, g: gravity })
      }
    }
    const dust = (s: Scene, n: number) => {
      for (let i = 0; i < n; i++) {
        const max = 16 + Math.random() * 14
        s.particles.push({ x: CHIPIE_X - 8 + Math.random() * 20, y: GROUND_Y - 2, vx: -1 - Math.random() * 2.4, vy: -Math.random() * 1.2, life: max, max, color: worldOf(s.game).id === 'neige' ? '#ffffff' : '#d9c3a0', r: 2 + Math.random() * 3, g: 0.02 })
      }
    }
    const say = (s: Scene, x: number, y: number, text: string, color = '#fff2a8', size = 13) => s.floats.push({ x, y, text, color, size, life: 48 })

    let ended = false
    const finish = (g: Game) => {
      ended = true
      const m = meters(g)
      const record = g.score > readNumber(BEST_KEY)
      const distRecord = m > readNumber(DIST_KEY)
      if (record) localStorage.setItem(BEST_KEY, String(g.score))
      if (distRecord) localStorage.setItem(DIST_KEY, String(m))
      setResult({ score: g.score, meters: m, collected: g.collected, combo: g.comboMax, bosses: g.bossCount, record, distRecord })
      setScreen('end')
    }

    const handle = (s: Scene, ev: GameEvent) => {
      const g = s.game
      const play = playRef.current
      const chipieY = GROUND_Y - g.y - 20
      switch (ev.type) {
        case 'jump': play('jump'); dust(s, 5); break
        case 'jump2':
          play('jump2')
          s.roll = 1
          burst(s, CHIPIE_X, chipieY + 14, ['#ffffff', '#cfe4ff'], 10, 2.2, 0.03)
          break
        case 'duck': play('duck'); if (g.y === 0) dust(s, 4); break
        case 'land': play('land'); dust(s, 9); s.squash = 1; break
        case 'glide': play('glide'); break
        case 'wind': play('wind'); say(s, CW / 2, 70, 'Rafale !', '#d7ecff', 18); break
        case 'collect':
          play(ev.food ? 'food' : 'collect', ev.combo)
          burst(s, ev.x, GROUND_Y - ev.alt - 12, ['#ffe45c', '#ffffff', '#ffb13d'], ev.food ? 14 : 9, 2.6, 0.04)
          say(s, ev.x, GROUND_Y - ev.alt - 24, `+${ev.pts}`)
          if (ev.combo % 5 === 0 && ev.combo <= 20) say(s, CHIPIE_X + 40, chipieY - 40, `Série ×${multiplier(ev.combo)} !`, '#ffb13d', 18)
          break
        case 'hit':
          play('hit')
          s.shake = reduce ? 0 : 18
          s.flash = 20
          burst(s, CHIPIE_X + 10, chipieY, ['#ff5a5f', '#ffd54a', '#ffffff'], 18, 4)
          say(s, CHIPIE_X + 20, chipieY - 24, ev.kind === 'toxic' ? 'Toxique !' : 'Aïe !', '#ff8a85', 16)
          break
        case 'dead':
          play('dead')
          s.dying = 70
          break
        case 'bossStart':
          play('boss')
          s.foxX = -50
          s.foxLeaving = false
          s.banner = { title: 'Le renard arrive !', sub: 'Franchis tous les obstacles', t: 130 }
          break
        case 'bossEnd': {
          play('win')
          s.foxLeaving = true
          const next = worldOf(g)
          const previous = (g.worldIndex - 1 + 5) % 5
          s.fade = { from: (['potager', 'foret', 'plage', 'neige', 'nuit'] as const)[previous], t: 90 }
          s.banner = { title: next.name, sub: `Renard semé ! +100 · Monde ${g.worldIndex + 1}`, t: 160 }
          burst(s, CHIPIE_X, chipieY, ['#ffe45c', '#4cd964', '#5ac8fa', '#ff6b8b'], 30, 5)
          break
        }
        case 'mission':
          play('win')
          say(s, CW / 2, 92, 'Mission réussie ! +50', '#8dff9d', 17)
          break
      }
    }

    const tick = () => {
      const s = sceneRef.current
      const g = s.game
      if (s.dying > 0) {
        // ralenti : on ne fait plus avancer que les effets
        s.dying--
        if (s.dying === 0) finish(g)
      } else if (!g.dead) {
        const events = step(g, s.input)
        s.input.jump = false
        s.input.duck = false
        for (const ev of events) handle(s, ev)
        s.run += g.y > 0 ? 0 : 0.17 + g.speed * 0.025
        if (g.y === 0 && g.tick % (g.duck > 0 ? 6 : 11) === 0) dust(s, 1)
        if (g.gliding && g.tick % 5 === 0) burst(s, CHIPIE_X - 20, GROUND_Y - g.y - 26, ['#ffffff'], 1, 1, 0)
        if (g.tick % 6 === 0) setHud(hudOf(g))
        if (events.some(e => e.type === 'hit' || e.type === 'collect' || e.type === 'mission')) setHud(hudOf(g))
      }
      const slow = s.dying > 0 ? 0.3 : 1
      if (s.roll > 0) s.roll = Math.max(0, s.roll - 0.05)
      if (g.y === 0) s.roll = 0
      s.squash *= 0.82
      if (s.shake > 0) s.shake--
      if (s.flash > 0) s.flash--
      if (s.banner && --s.banner.t <= 0) s.banner = null
      if (s.fade && --s.fade.t <= 0) s.fade = null
      if (g.boss) s.foxX += (Math.min(30, 8 + (3 - g.lives) * 9) - s.foxX) * 0.04
      else if (s.foxLeaving) {
        s.foxX -= 1.6
        if (s.foxX < -70) s.foxLeaving = false
      }
      for (const p of s.particles) {
        p.x += p.vx * slow
        p.y += p.vy * slow
        p.vy += p.g * slow
        p.life -= slow
      }
      s.particles = s.particles.filter(p => p.life > 0)
      for (const f of s.floats) {
        f.y -= 0.7 * slow
        f.life -= slow
      }
      s.floats = s.floats.filter(f => f.life > 0)
    }

    const drawBackdrop = (w: WorldId, t: number, dist: number) => {
      const sc = scenery(w)
      ctx.drawImage(sc.sky, 0, 0, CW, CH)
      drawAmbience(ctx, w, t, dist)
      for (const l of sc.layers) drawScroll(ctx, l.img, dist * l.speed)
      drawScroll(ctx, sc.ground, dist)
    }

    const render = () => {
      const s = sceneRef.current
      const g = s.game
      const world = worldOf(g).id
      const t = g.tick
      ctx.setTransform(scale, 0, 0, canvas.height / CH, 0, 0)
      if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake * 0.5, (Math.random() - 0.5) * s.shake * 0.5)

      drawBackdrop(world, t, g.dist)
      if (s.fade) {
        ctx.globalAlpha = s.fade.t / 90
        drawBackdrop(s.fade.from, t, g.dist)
        ctx.globalAlpha = 1
      }

      // traînée de vitesse
      const fast = g.wind > 0 ? 1 : Math.max(0, (g.speed - 4.6) / 1.8)
      if (fast > 0 && !reduce) {
        ctx.strokeStyle = `rgba(255,255,255,${0.08 + fast * 0.2})`
        ctx.lineWidth = 1.3
        for (let i = 0; i < 9; i++) {
          const x = CW - ((t * (9 + (i % 4) * 2) + i * 97) % (CW + 120))
          const y = 40 + ((i * 53) % 170)
          ctx.beginPath()
          ctx.moveTo(x, y)
          ctx.lineTo(x + 22 + fast * 26, y)
          ctx.stroke()
        }
      }

      for (const e of g.entities) drawEntity(ctx, e, t, world, sprites)

      if (g.boss || s.foxLeaving) drawFox(ctx, s.foxX, GROUND_Y, t * 0.33, 1.35, true, !!g.boss)

      // ombre puis Chipie
      const shadow = Math.max(0.25, 1 - g.y / 130)
      ctx.beginPath()
      ctx.ellipse(CHIPIE_X + 2, GROUND_Y + 4, 21 * shadow, 4 * shadow, 0, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(0,0,0,0.28)'
      ctx.fill()
      if (g.invuln === 0 || g.dead || Math.floor(g.invuln / 5) % 2 === 0) {
        drawChipie(ctx, {
          x: CHIPIE_X, y: GROUND_Y - g.y, run: s.run, air: g.y > 0, vy: g.vy,
          duck: g.duck > 0 && g.y === 0, gliding: g.gliding, roll: s.roll > 0 ? 1 - s.roll : 0, squash: s.squash,
          mood: g.dead ? 'sad' : g.invuln > 40 ? 'surprised' : 'happy', tick: t,
        })
      }
      // réserve de vol plané
      if (g.y > 0 && g.glideLeft < GLIDE_MAX) {
        ctx.fillStyle = 'rgba(0,0,0,0.3)'
        ctx.fillRect(CHIPIE_X - 16, GROUND_Y - g.y - 66, 32, 4)
        ctx.fillStyle = '#7fe0ff'
        ctx.fillRect(CHIPIE_X - 16, GROUND_Y - g.y - 66, 32 * (g.glideLeft / GLIDE_MAX), 4)
      }

      for (const p of s.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.max)
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1

      drawScroll(ctx, scenery(world).front, g.dist * 1.35)

      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      for (const f of s.floats) {
        ctx.globalAlpha = Math.min(1, f.life / 20)
        ctx.font = `900 ${f.size}px system-ui, sans-serif`
        ctx.lineWidth = 3.5
        ctx.strokeStyle = 'rgba(40,20,0,0.75)'
        ctx.strokeText(f.text, f.x, f.y)
        ctx.fillStyle = f.color
        ctx.fillText(f.text, f.x, f.y)
      }
      ctx.globalAlpha = 1

      if (s.flash > 0) {
        ctx.fillStyle = `rgba(255,50,45,${s.flash / 55})`
        ctx.fillRect(-10, -10, CW + 20, CH + 20)
      }
      if (s.dying > 0) {
        ctx.fillStyle = `rgba(10,5,25,${(1 - s.dying / 70) * 0.5})`
        ctx.fillRect(-10, -10, CW + 20, CH + 20)
      }

      if (s.banner) {
        const appear = Math.min(1, s.banner.t / 18)
        ctx.globalAlpha = appear
        ctx.fillStyle = g.boss ? 'rgba(150,30,20,0.82)' : 'rgba(20,25,55,0.75)'
        ctx.fillRect(0, 30, CW, 48)
        ctx.fillStyle = '#fff'
        ctx.font = '900 21px system-ui, sans-serif'
        ctx.fillText(s.banner.title, CW / 2, 47)
        ctx.font = '700 11px system-ui, sans-serif'
        ctx.fillStyle = '#ffe08a'
        ctx.fillText(s.banner.sub, CW / 2, 66)
        ctx.globalAlpha = 1
      }
    }

    let raf = 0
    let last = performance.now()
    let acc = 0
    const loop = (now: number) => {
      // pas fixe : même vitesse sur un écran à 60 ou 120 images par seconde
      acc += Math.min(100, now - last)
      last = now
      while (acc >= STEP_MS && !ended) {
        acc -= STEP_MS
        if (!holdRef.current) tick()
      }
      if (ended) return
      render()
      raf = requestAnimationFrame(loop)
    }
    render()
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [screen, round])

  // ── Étoiles et confettis de fin ──
  const earned = result ? [250, 650, 1300].filter(m => result.meters >= m).length : 0
  useEffect(() => {
    if (screen !== 'end' || !result) return
    const timers = Array.from({ length: earned }, (_, i) => window.setTimeout(() => {
      setStars(i + 1)
      playRef.current('collect', (i + 1) * 4)
    }, 400 + i * 350))
    if (result.record) confetti()
    return () => timers.forEach(window.clearTimeout)
  }, [screen, result, earned])

  // ── Doigt sur le terrain : toucher = sauter, rester = planer, glisser vers le bas = se baisser ──
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const p = { y: e.clientY, fired: false, timer: 0 }
    // court délai pour distinguer le toucher du glissement
    p.timer = window.setTimeout(() => { p.fired = true; pressJump() }, 70)
    pointerRef.current = p
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const p = pointerRef.current
    if (!p || e.clientY - p.y < 24) return
    window.clearTimeout(p.timer)
    releaseJump()
    pressDuck()
    pointerRef.current = null
  }
  const onPointerUp = () => {
    const p = pointerRef.current
    pointerRef.current = null
    releaseDuck()
    if (!p) { releaseJump(); return }
    window.clearTimeout(p.timer)
    if (!p.fired) pressJump()
    releaseJump()
  }

  const backIcon = (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="20" height="20"><path d="M15.75 19.5 8.25 12l7.5-7.5" /></svg>
  )
  const muteButton = (
    <button className={styles.iconBtn} onClick={audio.toggleMute} aria-label={audio.muted ? 'Activer le son' : 'Couper le son'}>
      {audio.muted ? '🔇' : '🔊'}
    </button>
  )

  if (screen === 'menu') {
    const best = readNumber(BEST_KEY)
    const bestDist = readNumber(DIST_KEY)
    return (
      <div className={styles.page}>
        <div className={styles.topBar}>
          <button className={styles.back} onClick={() => navigate('/jeu')}>{backIcon}Retour</button>
          {muteButton}
        </div>
        <div className={styles.menuScreen}>
          <h1 className={styles.menuTitle}>Course d'obstacles</h1>
          <p className={styles.menuSubtitle}>Sème le renard à travers 5 mondes !</p>
          <div className={styles.frame}><MenuPreview /></div>
          <ul className={styles.howTo}>
            <li><b>Toucher</b><span>sauter (2 fois pour une roulade)</span></li>
            <li><b>Rester appuyé</b><span>planer avec les oreilles</span></li>
            <li><b>Glisser en bas</b><span>se baisser sous les abeilles et les branches</span></li>
            <li><b>Tous les {BOSS_EVERY} m</b><span>le renard te poursuit</span></li>
          </ul>
          {(best > 0 || bestDist > 0) && (
            <div className={styles.menuFooter}>
              {best > 0 && <span className={styles.menuBest}>🏆 {best} pts</span>}
              {bestDist > 0 && <span className={styles.menuDist}>📏 {bestDist} m</span>}
            </div>
          )}
          <button className={styles.playBtn} onClick={startGame}>JOUER</button>
        </div>
      </div>
    )
  }

  if (screen === 'end' && result) {
    return (
      <div className={styles.page}>
        <div className={styles.endScreen}>
          <ChipieCharacter mood={result.record || earned >= 2 ? 'love' : earned === 1 ? 'happy' : 'sad'} size={130} />
          <h2 className={styles.endTitle}>{result.record ? 'Bravo Chipie !' : earned >= 2 ? 'Belle course !' : 'Oh, aïe…'}</h2>
          <div className={styles.starsRow} aria-label={`${earned} étoiles sur 3`}>
            {[1, 2, 3].map(i => <span key={i} className={`${styles.star} ${stars >= i ? styles.starOn : ''}`}>★</span>)}
          </div>
          {result.record && <div className={styles.newRecord}>🏆 Nouveau record !</div>}
          <div className={styles.bigScore}>{result.score} <small>pts</small></div>
          <div className={styles.endStats}>
            <div className={styles.endStat}><span className={styles.endStatNum}>{result.meters} m</span><span className={styles.endStatLabel}>{result.distRecord ? 'record !' : 'distance'}</span></div>
            <div className={styles.endStat}><span className={styles.endStatNum}>{result.collected}</span><span className={styles.endStatLabel}>friandises</span></div>
            <div className={styles.endStat}><span className={styles.endStatNum}>{result.combo}</span><span className={styles.endStatLabel}>meilleure série</span></div>
            <div className={styles.endStat}><span className={styles.endStatNum}>{result.bosses}</span><span className={styles.endStatLabel}>{result.bosses > 1 ? 'renards semés' : 'renard semé'}</span></div>
          </div>
          {!result.record && <div className={styles.endRecord}>Record : {readNumber(BEST_KEY)} pts</div>}
          <div className={styles.endActions}>
            <button className={styles.playBtn} onClick={startGame}>REJOUER</button>
            <button className={styles.menuBtn} onClick={() => setScreen('menu')}>Menu</button>
            <button className={styles.menuBtn} onClick={() => navigate('/jeu')}>Retour aux jeux</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <span className={styles.hudScore}>{hud.score} pts</span>
        <span className={styles.hudLives} aria-label={`${hud.lives} vies`}>
          {[1, 2, 3].map(i => <span key={i} className={i > hud.lives ? styles.heartLost : ''}>❤️</span>)}
        </span>
        <span className={styles.topRight}>
          {muteButton}
          <button className={styles.iconBtn} onClick={pause} aria-label="Pause">⏸</button>
        </span>
      </div>
      <div className={styles.infoRow}>
        <span className={styles.chip}>📏 {hud.meters} m</span>
        <span className={styles.chip}>{hud.next > 0 ? `🦊 dans ${hud.next} m` : '🦊 sème-le !'}</span>
        {hud.combo >= 5 && <span className={styles.comboChip}>×{multiplier(hud.combo)} 🔥 {hud.combo}</span>}
      </div>

      <div className={styles.frame}>
        <div
          ref={wrapRef}
          className={styles.stage}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onContextMenu={e => e.preventDefault()}
        >
          <canvas ref={canvasRef} className={styles.canvas} />
          {countdown > 0 && !paused && <div key={countdown} className={styles.countdown}>{countdown}</div>}
        </div>
      </div>

      <div className={`${styles.mission} ${hud.missionDone ? styles.missionDone : ''}`}>
        <span>{hud.missionDone ? '✅' : '🎯'} {hud.label}</span>
        <span className={styles.missionCount}>{hud.mission}/{hud.target}</span>
        <i style={{ transform: `scaleX(${hud.mission / hud.target})` }} />
      </div>

      <div className={styles.controls}>
        <button
          className={styles.duckBtn}
          onPointerDown={e => { e.currentTarget.setPointerCapture?.(e.pointerId); pressDuck() }}
          onPointerUp={releaseDuck}
          onPointerCancel={releaseDuck}
          onContextMenu={e => e.preventDefault()}
        >⬇ Se baisser</button>
        <button
          className={styles.jumpBtn}
          onPointerDown={e => { e.currentTarget.setPointerCapture?.(e.pointerId); pressJump() }}
          onPointerUp={releaseJump}
          onPointerCancel={releaseJump}
          onContextMenu={e => e.preventDefault()}
        >⬆ Sauter</button>
      </div>

      {paused && (
        <div className={styles.pauseOverlay}>
          <div className={styles.pauseCard}>
            <h2 className={styles.pauseTitle}>PAUSE</h2>
            <ChipieCharacter mood="sleep" size={110} />
            <button className={styles.playBtn} onClick={resume}>Reprendre</button>
            <button className={styles.menuBtn} onClick={startGame}>Recommencer</button>
            <button className={styles.menuBtn} onClick={() => setScreen('menu')}>Quitter</button>
          </div>
        </div>
      )}
    </div>
  )
}
