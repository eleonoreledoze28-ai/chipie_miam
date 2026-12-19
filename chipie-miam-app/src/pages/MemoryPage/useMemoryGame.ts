import { useCallback, useEffect, useRef, useState } from 'react'
import type { Vegetal } from '../../data/vegetaux'
import {
  DAILY_CFG, LEVELS, TIME_BONUS_PER_PAIR, addSeen, bumpGames, dayKey, flashMs, loadDaily, loadPowers,
  makeDeck, mulberry32, pairGain, parTime, powerReward, recordKey, saveDaily, savePowers, saveRecord,
  seedFromString, stars as starsFor, timeAttackStart, timeBonus, yesterdayKey, POWER_COST,
  type Card, type LevelCfg, type Level, type Mode, type PowerId, type Powers,
} from './memory'

export type Phase = 'flashing' | 'playing' | 'over'

export type GameEvent =
  | { type: 'flip'; id: string }
  | { type: 'match'; ids: [string, string]; vegetalId: string; combo: number; gain: number; slot: number }
  | { type: 'miss'; ids: [string, string]; lifeLost: boolean }
  | { type: 'power'; power: PowerId }
  | { type: 'end'; outcome: Outcome }

export interface Outcome {
  win: boolean
  reason: 'win' | 'time' | 'lives'
  score: number
  pairScore: number
  speedBonus: number
  penalty: number
  stars: number
  moves: number
  time: number
  bestCombo: number
  isRecord: boolean
  newSeen: number
  reward: Partial<Powers>
  daily: boolean
  streak: number
}

export interface Config { mode: Mode; level: Level; daily: boolean }

const MAX_LIVES = 3

/** Toute la partie : cartes, chrono, combos, pouvoirs, fin et sauvegardes. */
export function useMemoryGame(onEvent: (e: GameEvent) => void) {
  const emit = useRef(onEvent)
  useEffect(() => { emit.current = onEvent })

  const [cfg, setCfg] = useState<Config | null>(null)
  const [levelCfg, setLevelCfg] = useState<LevelCfg | null>(null)
  const [deck, setDeck] = useState<Card[]>([])
  const [vegetals, setVegetals] = useState<Vegetal[]>([])
  const [flipped, setFlipped] = useState<string[]>([])
  const [revealed, setRevealed] = useState<string[]>([])
  const [matched, setMatched] = useState<string[]>([])
  const [wrong, setWrong] = useState<string[]>([])
  const [phase, setPhase] = useState<Phase>('playing')
  const [moves, setMoves] = useState(0)
  const [combo, setCombo] = useState(0)
  const [score, setScore] = useState(0)
  const [lives, setLives] = useState(MAX_LIVES)
  const [elapsed, setElapsed] = useState(0)
  const [timeLeft, setTimeLeft] = useState(0)
  const [frozen, setFrozen] = useState(false)
  const [paused, setPaused] = useState(false)
  const [powers, setPowers] = useState<Powers>(() => loadPowers())
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [flashLeft, setFlashLeft] = useState(0)

  const R = useRef({
    cfg: null as Config | null,
    lvl: null as LevelCfg | null,
    deck: [] as Card[],
    selected: [] as string[],
    lock: false,
    phase: 'playing' as Phase,
    paused: false,
    elapsedMs: 0,
    leftMs: 0,
    frozenUntil: 0,
    found: 0,
    bestCombo: 0,
    combo: 0,
    pairScore: 0,
    lives: MAX_LIVES,
    moves: 0,
    used: 0,
    matched: [] as string[],
    timers: [] as number[],
    last: 0,
  })

  const later = useCallback((fn: () => void, ms: number) => {
    R.current.timers.push(window.setTimeout(fn, ms))
  }, [])
  const clearTimers = useCallback(() => {
    R.current.timers.forEach(t => window.clearTimeout(t))
    R.current.timers = []
  }, [])

  const setPhaseBoth = useCallback((p: Phase) => { R.current.phase = p; setPhase(p) }, [])

  // ----- fin de partie
  const finish = useCallback((reason: 'win' | 'time' | 'lives') => {
    const r = R.current
    if (r.phase === 'over' || !r.cfg || !r.lvl) return
    setPhaseBoth('over')
    r.lock = true
    const win = reason === 'win'
    const secs = r.elapsedMs / 1000
    const cfgNow = r.cfg
    const speedBonus = !win ? 0
      : cfgNow.mode === 'timeattack' ? timeBonus(r.leftMs / 1000)
      : timeBonus(parTime(r.lvl.pairs) - secs)
    const penalty = r.used * POWER_COST
    const total = win ? Math.max(0, r.pairScore + speedBonus - penalty) : Math.max(0, r.pairScore - penalty)
    const starCount = win ? starsFor(r.moves, r.lvl.pairs) : 0
    const newSeen = addSeen(r.matched.map(id => r.deck.find(c => c.id === id)?.vegetalId ?? '').filter(Boolean))
    bumpGames()

    let isRecord = false
    let streak = 0
    let reward: Partial<Powers> = {}
    if (win) {
      const rec = { score: total, time: Math.round(secs), moves: r.moves, stars: starCount }
      if (cfgNow.daily) {
        const prev = loadDaily()
        streak = prev && prev.date === yesterdayKey() ? prev.streak + 1 : 1
        saveDaily({ date: dayKey(), score: total, stars: starCount, moves: r.moves, time: rec.time, streak })
        isRecord = saveRecord('daily', rec)
      } else {
        isRecord = saveRecord(recordKey(cfgNow.mode, cfgNow.level), rec)
        reward = powerReward(starCount)
      }
      if (Object.keys(reward).length) {
        const p = loadPowers()
        ;(Object.keys(reward) as PowerId[]).forEach(k => { p[k] += reward[k] ?? 0 })
        savePowers(p)
        setPowers(p)
      }
    } else if (cfgNow.daily) {
      // un échec compte quand même : un seul essai par jour
      const prev = loadDaily()
      saveDaily({ date: dayKey(), score: 0, stars: 0, moves: r.moves, time: Math.round(secs), streak: prev && prev.date === yesterdayKey() ? prev.streak : 0 })
    }

    const out: Outcome = {
      win, reason, score: total, pairScore: r.pairScore, speedBonus, penalty, stars: starCount,
      moves: r.moves, time: Math.round(secs), bestCombo: r.bestCombo, isRecord: win && isRecord, newSeen, reward,
      daily: cfgNow.daily, streak,
    }
    later(() => { setOutcome(out); emit.current({ type: 'end', outcome: out }) }, win ? 900 : 700)
  }, [later, setPhaseBoth])

  // ----- chrono
  useEffect(() => {
    const id = window.setInterval(() => {
      const r = R.current
      if (r.phase !== 'playing' || r.paused || !r.cfg) { r.last = 0; return }
      const now = performance.now()
      const dt = r.last ? Math.min(500, now - r.last) : 0
      r.last = now
      if (now < r.frozenUntil) return
      r.elapsedMs += dt
      setElapsed(Math.floor(r.elapsedMs / 1000))
      if (r.cfg.mode === 'timeattack') {
        r.leftMs = Math.max(0, r.leftMs - dt)
        setTimeLeft(Math.ceil(r.leftMs / 1000))
        if (r.leftMs <= 0) finish('time')
      }
    }, 200)
    return () => window.clearInterval(id)
  }, [finish])

  // pause automatique quand on quitte l'onglet
  useEffect(() => {
    const onHide = () => { if (document.hidden && R.current.phase === 'playing') { R.current.paused = true; setPaused(true) } }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])

  useEffect(() => () => { R.current.timers.forEach(t => window.clearTimeout(t)) }, [])

  // ----- démarrage
  const start = useCallback((mode: Mode, level: Level, daily = false) => {
    clearTimers()
    const lvl = daily ? DAILY_CFG : LEVELS[level]
    const rand = daily ? mulberry32(seedFromString('chipie-memory-' + dayKey())) : Math.random
    const { deck: d, vegetals: v } = makeDeck(lvl.pairs, rand)
    const r = R.current
    r.cfg = { mode: daily ? 'classic' : mode, level, daily }
    r.lvl = lvl
    r.deck = d
    Object.assign(r, {
      selected: [], lock: false, paused: false, elapsedMs: 0, frozenUntil: 0, found: 0, bestCombo: 0, combo: 0,
      pairScore: 0, lives: MAX_LIVES, moves: 0, used: 0, matched: [], last: 0,
      leftMs: timeAttackStart(lvl.pairs) * 1000,
    })
    setCfg(r.cfg)
    setLevelCfg(lvl)
    setDeck(d)
    setVegetals(v)
    setFlipped([]); setRevealed([]); setMatched([]); setWrong([])
    setMoves(0); setCombo(0); setScore(0); setLives(MAX_LIVES); setElapsed(0)
    setTimeLeft(timeAttackStart(lvl.pairs)); setFrozen(false); setPaused(false); setOutcome(null)
    if (r.cfg.mode === 'flash') {
      setPhaseBoth('flashing')
      r.lock = true
      const ms = flashMs(lvl.pairs)
      setRevealed(d.map(c => c.id))
      setFlashLeft(1)
      const t0 = performance.now()
      const tick = window.setInterval(() => setFlashLeft(Math.max(0, 1 - (performance.now() - t0) / ms)), 80)
      later(() => window.clearInterval(tick), ms + 100)
      later(() => { setRevealed([]); setFlashLeft(0); r.lock = false; setPhaseBoth('playing') }, ms)
    } else {
      setPhaseBoth('playing')
    }
  }, [clearTimers, later, setPhaseBoth])

  const skipFlash = useCallback(() => {
    const r = R.current
    if (r.phase !== 'flashing') return
    clearTimers()
    setRevealed([]); setFlashLeft(0)
    r.lock = false
    setPhaseBoth('playing')
  }, [clearTimers, setPhaseBoth])

  // ----- jeu : retourner une carte
  const click = useCallback((id: string) => {
    const r = R.current
    if (r.phase !== 'playing' || r.paused || r.lock || !r.cfg || !r.lvl) return
    if (r.selected.includes(id) || r.matched.includes(id)) return
    r.selected = [...r.selected, id]
    setFlipped(r.selected)
    emit.current({ type: 'flip', id })
    if (r.selected.length < 2) return

    const [a, b] = r.selected
    r.lock = true
    r.moves += 1
    setMoves(r.moves)
    const ca = r.deck.find(c => c.id === a)!
    const cb = r.deck.find(c => c.id === b)!
    if (ca.vegetalId === cb.vegetalId) {
      later(() => {
        r.combo += 1
        r.bestCombo = Math.max(r.bestCombo, r.combo)
        const gain = pairGain(r.combo)
        r.pairScore += gain
        r.matched = [...r.matched, a, b]
        const slot = r.found
        r.found += 1
        r.selected = []
        setMatched(r.matched)
        setFlipped([])
        setCombo(r.combo)
        setScore(r.pairScore)
        if (r.cfg?.mode === 'timeattack') { r.leftMs += TIME_BONUS_PER_PAIR * 1000; setTimeLeft(Math.ceil(r.leftMs / 1000)) }
        emit.current({ type: 'match', ids: [a, b], vegetalId: ca.vegetalId, combo: r.combo, gain, slot })
        if (r.found >= r.lvl!.pairs) finish('win')
        else r.lock = false
      }, 420)
    } else {
      later(() => {
        setWrong([a, b])
        r.combo = 0
        setCombo(0)
        let lifeLost = false
        if (r.cfg?.mode === 'lives') { r.lives -= 1; setLives(r.lives); lifeLost = true }
        emit.current({ type: 'miss', ids: [a, b], lifeLost })
        if (lifeLost && r.lives <= 0) { finish('lives'); return }
        later(() => {
          setWrong([]); setFlipped([])
          r.selected = []
          r.lock = false
        }, 620)
      }, 450)
    }
  }, [finish, later])

  // ----- pouvoirs
  const activatePower = useCallback((p: PowerId) => {
    const r = R.current
    if (r.phase !== 'playing' || r.paused || r.cfg?.daily || r.lock) return false
    const stock = loadPowers()
    if (stock[p] <= 0) return false
    stock[p] -= 1
    savePowers(stock)
    setPowers(stock)
    r.used += 1
    emit.current({ type: 'power', power: p })
    if (p === 'freeze') {
      r.frozenUntil = performance.now() + 8000
      setFrozen(true)
      later(() => setFrozen(false), 8000)
      return true
    }
    const open = r.deck.filter(c => !r.matched.includes(c.id) && !r.selected.includes(c.id))
    let ids: string[]
    let ms: number
    if (p === 'peek') { ids = open.map(c => c.id); ms = 2000 }
    else {
      const byVeg = new Map<string, string[]>()
      open.forEach(c => byVeg.set(c.vegetalId, [...(byVeg.get(c.vegetalId) ?? []), c.id]))
      const pairs = [...byVeg.values()].filter(v => v.length === 2)
      if (!pairs.length) { ids = []; ms = 0 } else { ids = pairs[Math.floor(Math.random() * pairs.length)]; ms = 1100 }
    }
    r.lock = true
    setRevealed(ids)
    later(() => { setRevealed([]); r.lock = false }, ms)
    return true
  }, [later])

  const pause = useCallback(() => { R.current.paused = true; setPaused(true) }, [])
  const resume = useCallback(() => { R.current.paused = false; R.current.last = 0; setPaused(false) }, [])
  const quit = useCallback(() => {
    clearTimers()
    R.current.phase = 'over'
    R.current.cfg = null
    setCfg(null); setOutcome(null); setPhase('over')
  }, [clearTimers])

  return {
    cfg, levelCfg, deck, vegetals, flipped, revealed, matched, wrong, phase, moves, combo, score, lives,
    elapsed, timeLeft, frozen, paused, powers, outcome, flashLeft,
    maxLives: MAX_LIVES, start, click, activatePower, pause, resume, quit, skipFlash,
  }
}
