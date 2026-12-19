import { useCallback, useEffect, useRef, useState } from 'react'
import { mulberry32, seedFromString } from '../MemoryPage/memory'
import {
  BLITZ_PENALTY_MS, BLITZ_SECONDS, DAILY_LEVEL, MAX_LIVES, POWER_COST, QUESTIONS_PER_GAME, QUESTION_SECONDS,
  addKnown, answerGain, bumpGames, dayKey, endless, loadDaily, loadPowers, makeQuestion, multiplier, powerReward,
  recordKey, revealProgress, saveDaily, savePowers, saveRecord, starsFor, timed, yesterdayKey,
  type Level, type Mode, type PowerId, type Powers, type Question,
} from './devinette'

export type Phase = 'question' | 'feedback' | 'over'

export interface Outcome {
  score: number
  correct: number
  answered: number
  stars: number
  bestStreak: number
  penalty: number
  isRecord: boolean
  newKnown: number
  reward: Partial<Powers>
  daily: boolean
  streak: number
  mode: Mode
}

export type GameEvent =
  | { type: 'answer'; correct: boolean; timeout: boolean; gain: number; streak: number; mult: number; lifeLost: boolean }
  | { type: 'power'; power: PowerId }
  | { type: 'end'; outcome: Outcome }

export interface Config { mode: Mode; level: Level; daily: boolean }

export function useDevinette(onEvent: (e: GameEvent) => void) {
  const emit = useRef(onEvent)
  useEffect(() => { emit.current = onEvent })

  const [cfg, setCfg] = useState<Config | null>(null)
  const [q, setQ] = useState<Question | null>(null)
  const [phase, setPhase] = useState<Phase>('question')
  const [selected, setSelected] = useState<string | null>(null)
  const [timedOut, setTimedOut] = useState(false)
  const [removed, setRemoved] = useState<string[]>([])
  const [hinted, setHinted] = useState(false)
  const [tq, setTq] = useState(0)
  const [clock, setClock] = useState(BLITZ_SECONDS * 1000)
  const [extra, setExtra] = useState(0)
  const [answered, setAnswered] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [lives, setLives] = useState(MAX_LIVES)
  const [paused, setPaused] = useState(false)
  const [powers, setPowers] = useState<Powers>(() => loadPowers())
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [lastGain, setLastGain] = useState(0)
  const [ending, setEnding] = useState(false)

  const R = useRef({
    cfg: null as Config | null,
    q: null as Question | null,
    phase: 'question' as Phase,
    paused: false,
    tq: 0,
    clock: BLITZ_SECONDS * 1000,
    extra: 0,
    answered: 0,
    correct: 0,
    score: 0,
    streak: 0,
    best: 0,
    lives: MAX_LIVES,
    used: 0,
    hinted: false,
    removed: [] as string[],
    exclude: new Set<string>(),
    knownNow: [] as string[],
    rand: Math.random as () => number,
    last: 0,
    ending: false,
    timers: [] as number[],
  })

  const later = useCallback((fn: () => void, ms: number) => { R.current.timers.push(window.setTimeout(fn, ms)) }, [])
  const clearTimers = useCallback(() => { R.current.timers.forEach(t => window.clearTimeout(t)); R.current.timers = [] }, [])
  const setPhaseBoth = useCallback((p: Phase) => { R.current.phase = p; setPhase(p) }, [])

  // ----- fin de partie
  const finish = useCallback(() => {
    const r = R.current
    if (r.phase === 'over' || !r.cfg) return
    setPhaseBoth('over')
    const c = r.cfg
    const penalty = r.used * POWER_COST
    const total = Math.max(0, r.score - penalty)
    const stars = starsFor(c.mode, r.correct)
    const newKnown = addKnown(r.knownNow)
    bumpGames()
    let isRecord = false
    let streakDays = 0
    let reward: Partial<Powers> = {}
    if (c.daily) {
      const prev = loadDaily()
      streakDays = prev && prev.date === yesterdayKey() ? prev.streak + 1 : 1
      saveDaily({ date: dayKey(), score: total, stars, correct: r.correct, streak: streakDays })
      isRecord = saveRecord('daily', { score: total, correct: r.correct, stars })
    } else {
      isRecord = saveRecord(recordKey(c.mode, c.level), { score: total, correct: r.correct, stars })
      reward = powerReward(stars)
      const keys = Object.keys(reward) as PowerId[]
      if (keys.length) {
        const p = loadPowers()
        keys.forEach(k => { p[k] += reward[k] ?? 0 })
        savePowers(p)
        setPowers(p)
      }
    }
    const out: Outcome = {
      score: total, correct: r.correct, answered: r.answered, stars, bestStreak: r.best, penalty, isRecord, newKnown,
      reward, daily: c.daily, streak: streakDays, mode: c.mode,
    }
    later(() => { setOutcome(out); emit.current({ type: 'end', outcome: out }) }, 650)
  }, [later, setPhaseBoth])

  // ----- nouvelle question
  const nextQuestion = useCallback(() => {
    const r = R.current
    if (!r.cfg) return
    const nq = makeQuestion(r.cfg.daily ? DAILY_LEVEL : r.cfg.level, r.rand, r.exclude)
    r.exclude.add(nq.vegetal.id)
    r.q = nq
    r.tq = 0
    r.extra = 0
    r.hinted = false
    r.removed = []
    r.last = 0
    setQ(nq); setTq(0); setExtra(0); setHinted(false); setRemoved([])
    setSelected(null); setTimedOut(false)
    setPhaseBoth('question')
  }, [setPhaseBoth])

  // ----- réponse (id = null : temps écoulé)
  const answer = useCallback((id: string | null) => {
    const r = R.current
    const c = r.cfg
    const cq = r.q
    if (r.phase !== 'question' || r.paused || !c || !cq) return
    const levelNow = c.daily ? DAILY_LEVEL : c.level
    const ok = id !== null && id === cq.correctId
    const p = r.hinted ? 1 : revealProgress(r.tq, levelNow)
    r.answered += 1
    let gain = 0
    let lifeLost = false
    if (ok) {
      r.streak += 1
      r.best = Math.max(r.best, r.streak)
      r.correct += 1
      gain = answerGain(p, r.streak)
      r.score += gain
      if (cq.type === 'name') r.knownNow.push(cq.vegetal.id)
    } else {
      r.streak = 0
      if (c.mode === 'survie') { r.lives -= 1; lifeLost = true }
      if (c.mode === 'blitz') { r.clock = Math.max(0, r.clock - BLITZ_PENALTY_MS); setClock(r.clock) }
    }
    const endNow = (!endless(c.mode) && r.answered >= QUESTIONS_PER_GAME) || (c.mode === 'survie' && r.lives <= 0) || (c.mode === 'blitz' && r.clock <= 0)
    r.ending = endNow
    setSelected(id); setTimedOut(id === null); setAnswered(r.answered); setCorrect(r.correct); setScore(r.score)
    setStreak(r.streak); setLives(r.lives); setLastGain(gain); setEnding(endNow)
    setPhaseBoth('feedback')
    emit.current({ type: 'answer', correct: ok, timeout: id === null, gain, streak: r.streak, mult: multiplier(r.streak), lifeLost })
    if (c.mode === 'blitz') later(() => { if (R.current.ending) finish(); else nextQuestion() }, 750)
  }, [finish, later, nextQuestion, setPhaseBoth])

  const next = useCallback(() => {
    const r = R.current
    if (r.phase !== 'feedback' || r.cfg?.mode === 'blitz') return
    if (r.ending) finish(); else nextQuestion()
  }, [finish, nextQuestion])

  // ----- horloge (révélation + chrono de la question + chrono du blitz)
  useEffect(() => {
    const id = window.setInterval(() => {
      const r = R.current
      if (r.phase !== 'question' || r.paused || !r.cfg) { r.last = 0; return }
      const now = performance.now()
      const dt = r.last ? Math.min(400, now - r.last) : 0
      r.last = now
      r.tq += dt
      setTq(r.tq)
      if (r.cfg.mode === 'blitz') {
        r.clock = Math.max(0, r.clock - dt)
        setClock(r.clock)
        if (r.clock <= 0) finish()
      } else if (timed(r.cfg.mode) && r.tq >= (QUESTION_SECONDS + r.extra) * 1000) {
        answer(null)
      }
    }, 100)
    return () => window.clearInterval(id)
  }, [answer, finish])

  useEffect(() => {
    const onHide = () => { if (document.hidden && R.current.phase === 'question') { R.current.paused = true; setPaused(true) } }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])
  useEffect(() => () => { R.current.timers.forEach(t => window.clearTimeout(t)) }, [])

  // ----- démarrage
  const start = useCallback((mode: Mode, level: Level, daily = false) => {
    clearTimers()
    const r = R.current
    r.cfg = { mode: daily ? 'classic' : mode, level: daily ? DAILY_LEVEL : level, daily }
    r.rand = daily ? mulberry32(seedFromString('chipie-devinette-' + dayKey())) : Math.random
    Object.assign(r, {
      paused: false, answered: 0, correct: 0, score: 0, streak: 0, best: 0, lives: MAX_LIVES, used: 0, ending: false,
      clock: BLITZ_SECONDS * 1000, exclude: new Set<string>(), knownNow: [] as string[],
    })
    setCfg(r.cfg); setOutcome(null); setAnswered(0); setCorrect(0); setScore(0); setStreak(0); setLives(MAX_LIVES)
    setClock(BLITZ_SECONDS * 1000); setPaused(false); setEnding(false); setLastGain(0)
    nextQuestion()
  }, [clearTimers, nextQuestion])

  // ----- pouvoirs
  const activatePower = useCallback((p: PowerId) => {
    const r = R.current
    const cq = r.q
    if (r.phase !== 'question' || r.paused || r.cfg?.daily || !cq) return false
    if (p === 'time' && !(r.cfg && (timed(r.cfg.mode) || r.cfg.mode === 'blitz'))) return false
    if (p === 'fifty' && (cq.type === 'intruder' || r.removed.length > 0 || cq.options.length < 3)) return false
    if (p === 'hint' && r.hinted) return false
    const stock = loadPowers()
    if (stock[p] <= 0) return false
    stock[p] -= 1
    savePowers(stock)
    setPowers(stock)
    r.used += 1
    if (p === 'fifty') {
      const wrong = cq.options.filter(o => o.id !== cq.correctId)
      const drop = wrong.sort(() => r.rand() - 0.5).slice(0, Math.floor(wrong.length / 2) || 1).map(o => o.id)
      r.removed = drop
      setRemoved(drop)
    } else if (p === 'hint') {
      r.hinted = true
      setHinted(true)
    } else if (r.cfg?.mode === 'blitz') {
      r.clock += 10000
      setClock(r.clock)
    } else {
      r.extra += 10
      setExtra(r.extra)
    }
    emit.current({ type: 'power', power: p })
    return true
  }, [])

  const pause = useCallback(() => { R.current.paused = true; setPaused(true) }, [])
  const resume = useCallback(() => { R.current.paused = false; R.current.last = 0; setPaused(false) }, [])
  const quit = useCallback(() => {
    clearTimers()
    R.current.phase = 'over'
    R.current.cfg = null
    setCfg(null); setOutcome(null); setPhase('over')
  }, [clearTimers])

  return {
    cfg, q, phase, selected, timedOut, removed, hinted, tq, clock, extra, answered, correct, score, streak, lives,
    paused, powers, outcome, lastGain, ending, start, answer, next, activatePower, pause, resume, quit,
  }
}
