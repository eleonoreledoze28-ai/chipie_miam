import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ChipieCharacter from '../../components/ChipieCharacter/ChipieCharacter'
import { useBestScore } from '../../hooks/useBestScore'
import { confetti } from '../../services/confetti'
import { H, MOON_M, PX_PER_M, W, ZONES, altitude, createGame, scoreOf, step, zoneIndex } from './jumper'
import type { Game, GameEvent } from './jumper'
import { drawBird, drawChipie, drawEnemy, drawFlag, drawGarden, drawItem, drawPlatform, drawSky } from './art'
import { useJumperAudio } from './useJumperAudio'
import styles from './SauteCarottePage.module.css'

const STEP_MS = 1000 / 60
const RECORD_KEY = 'chipie-saute-carotte-alt'
const TRIES_KEY = 'chipie-saute-carotte-essais'
const RAINBOW = ['#ff5a6e', '#ffa53a', '#ffe14a', '#5fd96a', '#4ab8ff', '#a77bff']

const readRecord = () => {
  try { return parseInt(localStorage.getItem(RECORD_KEY) || '0', 10) || 0 } catch { return 0 }
}
const readTries = (): number[] => {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(TRIES_KEY) || '[]')
    return Array.isArray(list) ? list.filter((n): n is number => typeof n === 'number').slice(0, 3) : []
  } catch { return [] }
}
const prefersReducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; r: number; note?: boolean }
interface Floating { x: number; y: number; text: string; life: number; color: string; size: number }

/** Les effets utilisent les mêmes coordonnées que le jeu : y monte vers le haut. */
interface Scene {
  game: Game
  particles: Particle[]
  floats: Floating[]
  trail: { x: number; y: number }[]
  squash: number
  spin: number
  shake: number
  flash: number
  banner: { title: string; sub: string; t: number } | null
  zone: number
  combo: number
  record: number
  tries: number[]
  recordPassed: boolean
  squashed: { id: number; t: number }
  dying: number
  keys: number
}

function newScene(): Scene {
  return {
    game: createGame(), particles: [], floats: [], trail: [], squash: 0, spin: 0, shake: 0, flash: 0,
    banner: { title: ZONES[0].name, sub: 'Objectif : la lune !', t: 140 }, zone: 0, combo: 0,
    record: readRecord(), tries: readTries(), recordPassed: false, squashed: { id: 0, t: 0 }, dying: 0, keys: 0,
  }
}

const screenY = (g: Game, y: number) => H - (y - g.camY)

function render(c: CanvasRenderingContext2D, s: Scene) {
  const g = s.game
  const t = g.tick
  drawSky(c, g.camY, t)
  drawGarden(c, g.camY, t)

  // drapeaux : record et derniers essais
  const flags = [
    ...s.tries.filter(m => m > 20 && Math.abs(m - s.record) > 8).map((m, i) => ({ m, label: `Essai ${m} m`, record: false, left: i % 2 === 0 })),
    ...(s.record > 20 ? [{ m: s.record, label: `Record ${s.record} m`, record: true, left: true }] : []),
  ]
  for (const f of flags) {
    const y = screenY(g, f.m * PX_PER_M)
    if (y > -10 && y < H + 30) drawFlag(c, y, f.label, f.record, f.left)
  }

  for (const p of g.platforms) {
    const y = screenY(g, p.y)
    if (y > -40 && (y < H + 40 || p.kind === 'ground')) drawPlatform(c, p, y, t, s.squashed.id === p.id ? s.squashed.t : 0)
  }
  for (const it of g.items) drawItem(c, it, screenY(g, it.y), t)
  for (const e of g.enemies) drawEnemy(c, e, screenY(g, e.y))

  // traînée arc-en-ciel
  if (s.trail.length > 1) {
    c.lineCap = 'round'
    for (let band = 0; band < RAINBOW.length; band++) {
      const dx = (band - 2.5) * 3.2
      c.strokeStyle = RAINBOW[band]
      c.lineWidth = 3.4
      for (let i = 1; i < s.trail.length; i++) {
        c.globalAlpha = (i / s.trail.length) * 0.65
        c.beginPath()
        c.moveTo(s.trail[i - 1].x + dx, screenY(g, s.trail[i - 1].y))
        c.lineTo(s.trail[i].x + dx, screenY(g, s.trail[i].y))
        c.stroke()
      }
    }
    c.globalAlpha = 1
  }

  if (g.invuln === 0 || g.rescue > 0 || g.dead || Math.floor(g.invuln / 5) % 2 === 0) {
    const feet = screenY(g, g.y)
    drawChipie(c, {
      x: g.x, y: feet, vx: g.vx, vy: g.vy, squash: s.squash, spin: s.spin > 0 ? 1 - s.spin : 0,
      mood: g.invuln > 55 && g.rescue === 0 ? 'hurt' : g.vy < -7.5 ? 'scared' : g.vy > 6 ? 'joy' : 'happy', tick: t,
    })
    if (g.rescue > 0) drawBird(c, g.x, feet - 70, t, 1)
  }
  // l'oiseau ami suit Chipie
  if (g.bird && g.rescue === 0) drawBird(c, g.x - 34 + Math.sin(t * 0.05) * 5, screenY(g, g.y) - 56 + Math.cos(t * 0.07) * 4, t, 1)

  c.textAlign = 'center'
  c.textBaseline = 'middle'
  for (const p of s.particles) {
    c.globalAlpha = Math.max(0, p.life / p.max)
    c.fillStyle = p.color
    if (p.note) {
      c.font = `900 ${p.r}px system-ui, sans-serif`
      c.fillText('♪', p.x, screenY(g, p.y))
    } else {
      c.beginPath()
      c.arc(p.x, screenY(g, p.y), p.r, 0, Math.PI * 2)
      c.fill()
    }
  }
  for (const f of s.floats) {
    c.globalAlpha = Math.min(1, f.life / 20)
    c.font = `900 ${f.size}px system-ui, sans-serif`
    c.lineWidth = 3.5
    c.strokeStyle = 'rgba(30,20,50,0.75)'
    c.strokeText(f.text, f.x, screenY(g, f.y))
    c.fillStyle = f.color
    c.fillText(f.text, f.x, screenY(g, f.y))
  }
  c.globalAlpha = 1

  if (s.flash > 0) {
    c.fillStyle = `rgba(255,60,55,${s.flash / 55})`
    c.fillRect(-20, -20, W + 40, H + 40)
  }
  if (s.dying > 0) {
    c.fillStyle = `rgba(10,5,30,${(1 - s.dying / 60) * 0.55})`
    c.fillRect(-20, -20, W + 40, H + 40)
  }
  if (s.banner) {
    c.globalAlpha = Math.min(1, s.banner.t / 20)
    c.fillStyle = 'rgba(20,22,55,0.72)'
    c.fillRect(0, 92, W, 52)
    c.fillStyle = '#fff'
    c.font = '900 21px system-ui, sans-serif'
    c.fillText(s.banner.title, W / 2, 110)
    c.font = '700 11px system-ui, sans-serif'
    c.fillStyle = '#ffe08a'
    c.fillText(s.banner.sub, W / 2, 131)
    c.globalAlpha = 1
  }
}

function burst(s: Scene, x: number, y: number, colors: string[], n: number, power: number) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const v = power * (0.35 + Math.random() * 0.65)
    const max = 22 + Math.random() * 20
    s.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 0.5, life: max, max, color: colors[i % colors.length], r: 1.3 + Math.random() * 2.4 })
  }
}

/** Fait vivre les effets (sans la logique du jeu). */
function animate(s: Scene) {
  const g = s.game
  s.squash *= 0.8
  s.squashed.t *= 0.82
  if (s.spin > 0) s.spin = Math.max(0, s.spin - 0.028)
  if (s.shake > 0) s.shake--
  if (s.flash > 0) s.flash--
  if (s.banner && --s.banner.t <= 0) s.banner = null
  if (!g.dead && (g.vy > 8.5 || g.rescue > 0)) s.trail.push({ x: g.x, y: g.y + 14 })
  else s.trail.shift()
  if (s.trail.length > 18) s.trail.shift()
  for (const p of s.particles) {
    p.x += p.vx
    p.y += p.vy
    if (!p.note) p.vy -= 0.09
    p.life--
  }
  s.particles = s.particles.filter(p => p.life > 0)
  for (const f of s.floats) {
    f.y += 0.6
    f.life--
  }
  s.floats = s.floats.filter(f => f.life > 0)
}

/** Aperçu du menu : Chipie grimpe toute seule. */
function MenuPreview() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const viewH = 240
    canvas.width = W * dpr
    canvas.height = viewH * dpr
    const still = prefersReducedMotion()
    let s = newScene()
    s.banner = null
    let raf = 0
    const draw = () => {
      const g = s.game
      const apex = g.vy > 0 ? g.y + (g.vy * g.vy) / 0.72 : g.y
      let goal: number | null = null
      let best = -Infinity
      for (const p of g.platforms) {
        if (!p.broken && p.y < apex - 12 && p.y > best) { best = p.y; goal = p.x }
      }
      if (goal !== null) g.targetX = goal
      g.invuln = 2
      for (const ev of step(g)) if (ev.type === 'bounce') s.squash = 1
      animate(s)
      if (g.dead || g.maxY > 2600) s = { ...newScene(), banner: null }
      // on ne montre que la partie de la vue centrée sur Chipie
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const top = Math.max(0, Math.min(H - viewH, screenY(s.game, s.game.y) - viewH * 0.65))
      ctx.translate(0, -top)
      render(ctx, s)
      if (!still) raf = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(raf)
  }, [])
  return <canvas ref={ref} className={styles.previewCanvas} aria-hidden="true" />
}

interface Result { score: number; meters: number; carrots: number; moon: boolean; record: boolean; heightRecord: boolean; cause: 'fall' | 'hit' }
type Screen = 'menu' | 'play' | 'end'

export default function SauteCarottePage() {
  const navigate = useNavigate()
  const { best, submit } = useBestScore('chipie-saute-carotte-best')
  const submitRef = useRef(submit)
  useEffect(() => { submitRef.current = submit }, [submit])
  const audio = useJumperAudio()
  const playRef = useRef(audio.play)
  useEffect(() => { playRef.current = audio.play }, [audio.play])

  const [screen, setScreen] = useState<Screen>('menu')
  const [round, setRound] = useState(0)
  const [hud, setHud] = useState({ score: 0, meters: 0, carrots: 0, lives: 3, bird: false })
  const [countdown, setCountdown] = useState(3)
  const [paused, setPaused] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [stars, setStars] = useState(0)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<Scene | null>(null)
  const holdRef = useRef(false) // bloque le jeu pendant le décompte et la pause

  const startGame = useCallback(() => {
    sceneRef.current = newScene()
    holdRef.current = true
    setHud({ score: 0, meters: 0, carrots: 0, lives: 3, bird: false })
    setResult(null)
    setStars(0)
    setPaused(false)
    setCountdown(3)
    setRound(r => r + 1)
    setScreen('play')
  }, [])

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
    if (sceneRef.current) sceneRef.current.keys = 0
    setPaused(true)
  }, [])
  const resume = useCallback(() => {
    setPaused(false)
    setCountdown(3)
  }, [])

  useEffect(() => {
    if (screen !== 'play') return
    const onHide = () => { if (document.hidden) pause() }
    const down = (e: KeyboardEvent) => {
      const s = sceneRef.current
      if (!s) return
      if (e.key === 'ArrowLeft') { e.preventDefault(); s.keys = -1 }
      else if (e.key === 'ArrowRight') { e.preventDefault(); s.keys = 1 }
      else if (e.key === 'Escape' || e.key === 'p') pause()
    }
    const up = (e: KeyboardEvent) => {
      const s = sceneRef.current
      if (!s) return
      if ((e.key === 'ArrowLeft' && s.keys < 0) || (e.key === 'ArrowRight' && s.keys > 0)) {
        s.keys = 0
        s.game.targetX = s.game.x
      }
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [screen, pause])

  // ── Boucle de jeu ──
  useEffect(() => {
    if (screen !== 'play') return
    const canvas = canvasRef.current
    const stage = stageRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !stage || !ctx) return
    const reduce = prefersReducedMotion()

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const width = Math.max(1, Math.round(stage.clientWidth * dpr))
      if (width === canvas.width) return
      canvas.width = width
      canvas.height = Math.round(width * (H / W))
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(stage)

    let ended = false
    let cause: Result['cause'] = 'fall'

    const finish = (s: Scene) => {
      ended = true
      const g = s.game
      const m = altitude(g)
      const score = scoreOf(g)
      const heightRecord = m > s.record
      if (heightRecord) localStorage.setItem(RECORD_KEY, String(m))
      localStorage.setItem(TRIES_KEY, JSON.stringify([m, ...s.tries].slice(0, 3)))
      const record = submitRef.current(score)
      setResult({ score, meters: m, carrots: g.carrots, moon: g.moon, record, heightRecord, cause })
      setScreen('end')
    }

    const handle = (s: Scene, ev: GameEvent) => {
      const g = s.game
      const play = playRef.current
      switch (ev.type) {
        case 'bounce': {
          s.squash = 1
          const p = g.platforms.find(q => Math.abs(q.y - ev.y) < 1)
          if (p) s.squashed = { id: p.id, t: 1 }
          s.combo = ev.climbed ? s.combo + 1 : 0
          if (ev.kind === 'mushroom' || ev.kind === 'moon') {
            play('boing')
            s.spin = 1
            burst(s, ev.x, ev.y + 6, RAINBOW, reduce ? 8 : 24, 4.2)
          } else {
            play('note', s.combo)
            burst(s, ev.x, ev.y + 4, ev.kind === 'cloud' ? ['#ffffff', '#cfe4ff'] : ev.kind === 'carrot' ? ['#ff8c2b', '#46c15a'] : ['#fff6b0', '#ffffff', '#9be07a'], reduce ? 3 : 8, 2.2)
          }
          if (ev.kind === 'cloud' || ev.kind === 'carrot') play('crumble')
          if (ev.climbed && s.combo > 0) s.particles.push({ x: ev.x + 20, y: ev.y + 26, vx: 0.4, vy: 0.9, life: 40, max: 40, color: RAINBOW[s.combo % RAINBOW.length], r: 17, note: true })
          break
        }
        case 'carrot':
          play('carrot')
          burst(s, ev.x, ev.y, ['#ffe45c', '#ffffff', '#ffb13d'], 12, 2.8)
          s.floats.push({ x: ev.x, y: ev.y + 14, text: '+10', color: '#fff2a8', size: 13, life: 45 })
          break
        case 'bird':
          play('bird')
          burst(s, ev.x, ev.y, ['#8fe0ff', '#ffffff'], 18, 3)
          s.floats.push({ x: ev.x, y: ev.y + 20, text: "L'oiseau veille sur toi !", color: '#bdeeff', size: 14, life: 80 })
          break
        case 'rescue':
          play('rescue')
          s.banner = { title: 'Sauvée !', sub: "L'oiseau te rattrape", t: 100 }
          break
        case 'hit':
          play('hit')
          cause = 'hit'
          s.combo = 0
          s.shake = reduce ? 0 : 16
          s.flash = 20
          burst(s, ev.x, ev.y, ['#ff5a5f', '#ffd54a', '#ffffff'], 18, 3.8)
          s.floats.push({ x: g.x, y: g.y + 60, text: 'Aïe !', color: '#ff8a85', size: 16, life: 45 })
          break
        case 'moon':
          play('moon')
          s.banner = { title: 'Chipie est sur la lune !', sub: '+500 points', t: 200 }
          burst(s, g.x, g.y + 30, RAINBOW, 60, 6)
          confetti()
          break
        case 'dead':
          play('dead')
          if (g.lives > 0) cause = 'fall'
          s.dying = 60
          break
      }
    }

    const tick = (s: Scene) => {
      const g = s.game
      if (s.dying > 0) {
        s.dying--
        if (s.dying === 0) finish(s)
      } else if (!g.dead) {
        if (s.keys) g.targetX = Math.max(0, Math.min(W, g.x + s.keys * 40))
        const events = step(g)
        for (const ev of events) handle(s, ev)
        const m = altitude(g)
        const zone = zoneIndex(m)
        if (zone > s.zone) {
          s.zone = zone
          if (!events.some(e => e.type === 'moon')) s.banner = { title: ZONES[zone].name, sub: zone < ZONES.length - 1 ? `Encore ${MOON_M - m} m jusqu'à la lune` : 'Jusqu’où iras-tu ?', t: 130 }
        }
        if (!s.recordPassed && s.record > 20 && m > s.record) {
          s.recordPassed = true
          playRef.current('record')
          s.floats.push({ x: W / 2, y: g.y + 80, text: '🏆 Record battu !', color: '#ffd23f', size: 20, life: 80 })
          burst(s, W / 2, s.record * PX_PER_M, ['#ffd23f', '#ffffff'], 30, 5)
        }
        if (g.tick % 5 === 0 || events.length) setHud({ score: scoreOf(g), meters: m, carrots: g.carrots, lives: g.lives, bird: g.bird })
      }
      animate(s)
    }

    const paint = () => {
      const s = sceneRef.current
      if (!s) return
      const scale = canvas.width / W
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake * 0.6, (Math.random() - 0.5) * s.shake * 0.6)
      render(ctx, s)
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
        if (!holdRef.current && sceneRef.current) tick(sceneRef.current)
      }
      if (ended) return
      paint()
      raf = requestAnimationFrame(loop)
    }
    paint()
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [screen, round])

  const earned = result ? [result.meters >= 150, result.meters >= 480, result.moon].filter(Boolean).length : 0
  useEffect(() => {
    if (screen !== 'end' || !result) return
    const timers = Array.from({ length: earned }, (_, i) => window.setTimeout(() => {
      setStars(i + 1)
      playRef.current('note', 4 + i * 2)
    }, 400 + i * 350))
    if (result.record || result.moon) confetti()
    return () => timers.forEach(window.clearTimeout)
  }, [screen, result, earned])

  // ── Doigt : Chipie va là où il se trouve ──
  const aim = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = sceneRef.current
    if (!s) return
    const rect = e.currentTarget.getBoundingClientRect()
    s.game.targetX = ((e.clientX - rect.left) / rect.width) * W
  }

  const muteButton = (
    <button className={styles.iconBtn} onClick={audio.toggleMute} aria-label={audio.muted ? 'Activer le son' : 'Couper le son'}>
      {audio.muted ? '🔇' : '🔊'}
    </button>
  )

  if (screen === 'menu') {
    const record = readRecord()
    return (
      <div className={styles.page}>
        <div className={styles.topBar}>
          <button className={styles.back} onClick={() => navigate('/jeu')}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="20" height="20"><path d="M15.75 19.5 8.25 12l7.5-7.5" /></svg>
            Retour
          </button>
          {muteButton}
        </div>
        <div className={styles.menuScreen}>
          <h1 className={styles.menuTitle}>Saute-carotte</h1>
          <p className={styles.menuSubtitle}>Du potager jusqu'à la lune !</p>
          <div className={styles.frame}><MenuPreview /></div>
          <ul className={styles.howTo}>
            <li><b>Glisse ton doigt</b><span>Chipie le suit, elle rebondit toute seule</span></li>
            <li><b>Champignons</b><span>un bond géant</span></li>
            <li><b>Oiseau bleu</b><span>te rattrape une fois si tu tombes</span></li>
            <li><b>Attention</b><span>abeilles, corbeaux, orages et météores</span></li>
          </ul>
          {(best > 0 || record > 0) && (
            <div className={styles.menuFooter}>
              {best > 0 && <span className={styles.menuBest}>🏆 {best} pts</span>}
              {record > 0 && <span className={styles.menuHeight}>📏 {record} m</span>}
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
          <ChipieCharacter mood={result.moon || result.record ? 'love' : earned >= 1 ? 'happy' : 'surprised'} size={130} />
          <h2 className={styles.endTitle}>{result.moon ? 'Jusqu’à la lune !' : result.record ? 'Quelle grimpeuse !' : result.cause === 'hit' ? 'Aïe, ça pique !' : 'Oups, la chute !'}</h2>
          <div className={styles.starsRow} aria-label={`${earned} étoiles sur 3`}>
            {[1, 2, 3].map(i => <span key={i} className={`${styles.star} ${stars >= i ? styles.starOn : ''}`}>★</span>)}
          </div>
          {result.record && <div className={styles.newRecord}>🏆 Nouveau record !</div>}
          <div className={styles.bigScore}>{result.meters} <small>m</small></div>
          <div className={styles.moonTrack} aria-label="Distance jusqu'à la lune">
            <i style={{ width: `${Math.min(100, (result.meters / MOON_M) * 100)}%` }} />
            <span>🌙</span>
          </div>
          <div className={styles.endStats}>
            <div><b>{result.score}</b><span>points</span></div>
            <div><b>{result.carrots}</b><span>{result.carrots > 1 ? 'carottes' : 'carotte'}</span></div>
            <div><b>{readRecord()} m</b><span>{result.heightRecord ? 'nouvelle hauteur !' : 'plus haut atteint'}</span></div>
          </div>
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
        <span className={styles.hudScore}>{hud.meters} m</span>
        <span className={styles.hudCarrots}>🥕 {hud.carrots} · {hud.score} pts</span>
        <span className={styles.topRight}>
          {muteButton}
          <button className={styles.iconBtn} onClick={pause} aria-label="Pause">⏸</button>
        </span>
      </div>
      <div className={styles.gameFrame}>
        <div ref={stageRef} className={styles.stage} onPointerDown={e => { e.currentTarget.setPointerCapture?.(e.pointerId); aim(e) }} onPointerMove={aim} onContextMenu={e => e.preventDefault()}>
          <canvas ref={canvasRef} className={styles.canvas} aria-label="Zone de jeu : glisse le doigt pour diriger Chipie" />
          <div className={styles.lives} aria-label={`${hud.lives} vies`}>
            {[1, 2, 3].map(i => <span key={i} className={i > hud.lives ? styles.heartLost : ''}>❤️</span>)}
            {hud.bird && <span>🐦</span>}
          </div>
          {countdown > 0 && !paused && <div key={countdown} className={styles.countdown}>{countdown}</div>}
        </div>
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
