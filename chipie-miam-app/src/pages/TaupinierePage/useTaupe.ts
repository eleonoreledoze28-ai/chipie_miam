import { useCallback, useEffect, useRef, useState } from 'react'
import {
  DURATION, FAMILY_BONUS, HOLES, KINDS, ZEN_LIVES, emptyStats, multOf, terrainOf,
  type Daily, type GameStats, type Kind, type Mode, type PowerId, type TerrainId,
} from './taupe'

export interface Occupant { id: number; kind: Kind; group?: number }
export type Phase = 'idle' | 'count' | 'playing' | 'over'
export interface RunConfig { mode: Mode; terrain: TerrainId; daily: Daily | null }

export type GameEvent =
  | { t: 'count'; n: number }
  | { t: 'start' }
  | { t: 'good'; index: number; kind: Kind; pts: number; mult: number; combo: number }
  | { t: 'bad'; index: number; kind: Kind; lost: number }
  | { t: 'mult'; mult: number }
  | { t: 'family'; index: number; bonus: number }
  | { t: 'heart'; index: number; life: boolean }
  | { t: 'power'; which: PowerId }
  | { t: 'end'; score: number; stats: GameStats }

const GRID = 3
const emptyHoles = (): (Occupant | null)[] => Array<Occupant | null>(HOLES).fill(null)

function neighbors(i: number): number[] {
  const r = Math.floor(i / GRID), c = i % GRID
  const out: number[] = []
  if (r > 0) out.push(i - GRID)
  if (r < GRID - 1) out.push(i + GRID)
  if (c > 0) out.push(i - 1)
  if (c < GRID - 1) out.push(i + 1)
  return out
}

/** Moteur du jeu : apparitions, combos, familles, pouvoirs. L'écran réagit aux événements. */
export function useTaupe(onEvent: (e: GameEvent) => void) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [count, setCount] = useState(3)
  const [holes, setHoles] = useState<(Occupant | null)[]>(emptyHoles)
  const [score, setScore] = useState(0)
  const [timeLeft, setTimeLeft] = useState(DURATION)
  const [lives, setLives] = useState(ZEN_LIVES)
  const [combo, setCombo] = useState(0)
  const [slow, setSlow] = useState(false)
  const [stats, setStats] = useState<GameStats>(emptyStats)

  const eventRef = useRef(onEvent)
  useEffect(() => { eventRef.current = onEvent })
  const emit = useCallback((e: GameEvent) => eventRef.current(e), [])

  const cfgRef = useRef<RunConfig | null>(null)
  const holesRef = useRef<(Occupant | null)[]>(emptyHoles())
  const idRef = useRef(0)
  const groupRef = useRef(0)
  const groups = useRef(new Map<number, { size: number; got: number }>())
  const scoreRef = useRef(0)
  const comboRef = useRef(0)
  const livesRef = useRef(ZEN_LIVES)
  const statsRef = useRef<GameStats>(emptyStats())
  const endAtRef = useRef(0)
  const slowUntil = useRef(0)
  const playing = useRef(false)
  const countTimer = useRef(0)

  useEffect(() => () => window.clearTimeout(countTimer.current), [])

  const writeHoles = useCallback((next: (Occupant | null)[]) => {
    holesRef.current = next
    setHoles(next)
  }, [])
  const pushStats = useCallback(() => setStats({ ...statsRef.current }), [])

  const endGame = useCallback(() => {
    if (!playing.current) return
    playing.current = false
    setPhase('over')
    emit({ t: 'end', score: scoreRef.current, stats: { ...statsRef.current } })
  }, [emit])

  const start = useCallback((cfg: RunConfig) => {
    window.clearTimeout(countTimer.current)
    cfgRef.current = cfg
    idRef.current = 0
    groupRef.current = 0
    groups.current.clear()
    scoreRef.current = 0
    comboRef.current = 0
    livesRef.current = ZEN_LIVES
    statsRef.current = emptyStats()
    slowUntil.current = 0
    playing.current = false
    writeHoles(emptyHoles())
    setScore(0); setCombo(0); setLives(ZEN_LIVES); setSlow(false); setTimeLeft(DURATION)
    setStats(emptyStats())
    setPhase('count')
    setCount(3)
    emit({ t: 'count', n: 3 })
    let n = 3
    const tick = () => {
      n -= 1
      if (n > 0) {
        setCount(n)
        emit({ t: 'count', n })
        countTimer.current = window.setTimeout(tick, 700)
      } else {
        playing.current = true
        setPhase('playing')
        emit({ t: 'start' })
      }
    }
    countTimer.current = window.setTimeout(tick, 700)
  }, [emit, writeHoles])

  /** Retour au menu : on arrête tout */
  const stop = useCallback(() => {
    window.clearTimeout(countTimer.current)
    playing.current = false
    setPhase('idle')
  }, [])

  // ---------- Boucle de jeu ----------
  useEffect(() => {
    if (phase !== 'playing') return
    const cfg = cfgRef.current
    if (!cfg) return
    const timers = new Set<number>()
    const startedAt = Date.now()
    const zen = cfg.mode === 'zen'
    const terrain = terrainOf(cfg.terrain)
    const rule = cfg.daily?.rule
    let stopped = false
    endAtRef.current = zen ? 0 : startedAt + DURATION * 1000

    const later = (fn: () => void, ms: number) => {
      const t = window.setTimeout(() => { timers.delete(t); fn() }, ms)
      timers.add(t)
    }

    const pace = (elapsed: number) => {
      const slowF = Date.now() < slowUntil.current ? 1.8 : 1
      let spawn: number, stay: number
      if (cfg.mode === 'zen') {
        spawn = Math.max(520, 950 - elapsed * 8)
        stay = Math.max(800, 1400 - elapsed * 8)
      } else if (cfg.mode === 'rafale') {
        spawn = Math.max(240, 700 - elapsed * 16)
        stay = Math.max(430, 1000 - elapsed * 18)
      } else {
        spawn = Math.max(380, 850 - elapsed * 18)
        stay = Math.max(600, 1200 - elapsed * 20)
      }
      return { spawn: spawn * terrain.speed * slowF, stay: stay * terrain.speed * slowF }
    }

    const pickKind = (elapsed: number): Kind => {
      const w: [Kind, number][] = [
        ['awake', 46],
        ['sleep', 16 + (cfg.terrain === 'nuit' ? 10 : 0)],
        ['gold', 3 + Math.min(4, elapsed / 8) + (rule === 'gold2' ? 9 : 0)],
        ['carrot', 9 + (cfg.terrain === 'potager' ? 9 : 0) + (rule === 'carrots' ? 18 : 0)],
        ['mole', 8],
        ['heart', zen ? (livesRef.current < ZEN_LIVES ? 6 : 0) : 3],
      ]
      const total = w.reduce((a, [, n]) => a + n, 0)
      let r = Math.random() * total
      for (const [k, n] of w) { r -= n; if (r <= 0) return k }
      return 'awake'
    }

    const place = (index: number, occ: Occupant, stay: number) => {
      const next = [...holesRef.current]
      next[index] = occ
      writeHoles(next)
      if (occ.kind === 'carrot') { statsRef.current.carrotsSpawned += 1 }
      later(() => {
        // ne retire que le même occupant (il a pu être caressé entre-temps)
        if (holesRef.current[index]?.id !== occ.id) return
        const after = [...holesRef.current]
        after[index] = null
        writeHoles(after)
        if (occ.group !== undefined) groups.current.delete(occ.group)
      }, stay)
    }

    const spawn = () => {
      if (stopped) return
      const elapsed = (Date.now() - startedAt) / 1000
      const { spawn: gap, stay } = pace(elapsed)
      const free = holesRef.current.flatMap((h, i) => (h === null ? [i] : []))
      if (free.length > 0) {
        const familyP = rule === 'family' ? 0.28 : 0.1
        let family = false
        if (free.length >= 2 && Math.random() < familyP) {
          const first = free[Math.floor(Math.random() * free.length)]
          const near = neighbors(first).filter(n => holesRef.current[n] === null)
          if (near.length > 0) {
            family = true
            const second = near[Math.floor(Math.random() * near.length)]
            const third = [...neighbors(first), ...neighbors(second)].find(n => n !== first && n !== second && holesRef.current[n] === null && Math.random() < 0.4)
            const gid = ++groupRef.current
            const members: [number, Kind][] = [[first, 'awake'], [second, 'baby']]
            if (third !== undefined) members.push([third, 'baby'])
            groups.current.set(gid, { size: members.length, got: 0 })
            for (const [i, kind] of members) place(i, { id: ++idRef.current, kind, group: gid }, stay + 350)
          }
        }
        if (!family) {
          const index = free[Math.floor(Math.random() * free.length)]
          place(index, { id: ++idRef.current, kind: pickKind(elapsed) }, stay)
        }
        pushStats()
      }
      later(spawn, gap)
    }

    spawn()
    const clock = window.setInterval(() => {
      setSlow(Date.now() < slowUntil.current)
      if (zen) return
      const left = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000))
      setTimeLeft(left)
      if (left === 0) { stopped = true; endGame() }
    }, 200)

    return () => {
      stopped = true
      window.clearInterval(clock)
      timers.forEach(t => window.clearTimeout(t))
    }
  }, [phase, writeHoles, endGame, pushStats])

  // ---------- Toucher un trou ----------
  const tap = useCallback((index: number, slide = false) => {
    if (!playing.current) return
    const cfg = cfgRef.current
    const occ = holesRef.current[index]
    if (!cfg || !occ) return
    const info = KINDS[occ.kind]
    // en glissant, on ne dérange jamais une endormie ni une taupe
    if (slide && !info.good) return

    const next = [...holesRef.current]
    next[index] = null
    writeHoles(next)
    const s = statsRef.current

    if (info.good) {
      if (occ.kind === 'heart') {
        s.hearts += 1
        if (cfg.mode === 'zen') {
          livesRef.current = Math.min(ZEN_LIVES, livesRef.current + 1)
          setLives(livesRef.current)
        } else {
          endAtRef.current += 5000
          setTimeLeft(Math.ceil((endAtRef.current - Date.now()) / 1000))
        }
        pushStats()
        emit({ t: 'heart', index, life: cfg.mode === 'zen' })
        return
      }
      const before = multOf(comboRef.current)
      comboRef.current += 1
      const mult = multOf(comboRef.current)
      const pts = info.points * mult
      scoreRef.current += pts
      s.maxCombo = Math.max(s.maxCombo, comboRef.current)
      s.maxMult = Math.max(s.maxMult, mult)
      if (occ.kind === 'awake' || occ.kind === 'baby') s.caresses += 1
      if (occ.kind === 'carrot') s.carrots += 1
      if (occ.kind === 'gold') s.golds += 1
      setCombo(comboRef.current)
      emit({ t: 'good', index, kind: occ.kind, pts, mult, combo: comboRef.current })
      if (mult > before) emit({ t: 'mult', mult })

      if (occ.group !== undefined) {
        const g = groups.current.get(occ.group)
        if (g) {
          g.got += 1
          if (g.got >= g.size) {
            groups.current.delete(occ.group)
            scoreRef.current += FAMILY_BONUS
            s.families += 1
            emit({ t: 'family', index, bonus: FAMILY_BONUS })
          }
        }
      }
      setScore(scoreRef.current)
      pushStats()
      return
    }

    // Endormie ou taupe : on perd des points et le combo
    comboRef.current = 0
    setCombo(0)
    scoreRef.current = Math.max(0, scoreRef.current + info.points)
    if (occ.kind === 'sleep') s.wakeUps += 1
    else s.moles += 1
    setScore(scoreRef.current)
    pushStats()
    emit({ t: 'bad', index, kind: occ.kind, lost: -info.points })
    if (cfg.mode === 'zen') {
      livesRef.current -= 1
      setLives(livesRef.current)
      if (livesRef.current <= 0) endGame()
    }
  }, [writeHoles, pushStats, emit, endGame])

  // ---------- Pouvoirs ----------
  /** Renvoie vrai si le pouvoir a eu un effet (il faut alors le décompter) */
  const applyPower = useCallback((p: PowerId): boolean => {
    const cfg = cfgRef.current
    if (!playing.current || !cfg) return false
    if (p === 'hammer') {
      const targets = holesRef.current.flatMap((o, i) => (o && KINDS[o.kind].good ? [i] : []))
      if (targets.length === 0) return false
      targets.forEach(i => tap(i, true))
    } else if (p === 'hourglass') {
      if (Date.now() < slowUntil.current) return false
      slowUntil.current = Date.now() + 5000
      setSlow(true)
    } else {
      if (cfg.mode === 'zen') {
        if (livesRef.current >= ZEN_LIVES) return false
        livesRef.current += 1
        setLives(livesRef.current)
      } else {
        endAtRef.current += 5000
        setTimeLeft(Math.ceil((endAtRef.current - Date.now()) / 1000))
      }
    }
    statsRef.current.powersUsed += 1
    pushStats()
    emit({ t: 'power', which: p })
    return true
  }, [tap, pushStats, emit])

  return { phase, count, holes, score, timeLeft, lives, combo, slow, stats, start, stop, tap, applyPower }
}
