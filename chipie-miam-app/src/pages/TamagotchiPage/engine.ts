import { SPEED, X_MAX, X_MIN, nextStep, type Act, type Brain, type Step } from './life'
import { isBedtime } from './skyLight'

/**
 * Moteur de déplacement de Chipie : une file de « gestes » (marcher, brouter, dormir…).
 * Sans React ni DOM : le composant lui donne le temps qui passe et lit où elle est.
 */

export interface StepX extends Step {
  /** appelé quand ce geste est terminé */
  done?: () => void
  /** direction imposée (1 = vers la droite) une fois arrivée */
  face?: 1 | -1
}

export interface EngineIO {
  onPose(act: Act): void
  onMove(x: number, face: 1 | -1): void
  brain(): Brain
}

export function createEngine(io: EngineIO, rand: () => number = Math.random) {
  const L = {
    x: 0.5,
    face: 1 as 1 | -1,
    act: 'sit' as Act,
    tx: null as number | null,
    until: 0,
    now: 0,
    queue: [] as StepX[],
    cur: null as StepX | null,
    hold: null as Act | null,
    awakeUntil: 0,
    frozen: false,
  }

  function setAct(a: Act) {
    if (L.act !== a) { L.act = a; io.onPose(a) }
  }

  function begin(step: StepX) {
    L.cur = step
    L.tx = step.x ?? null
    if (L.tx !== null && Math.abs(L.tx - L.x) > 0.004) L.face = L.tx > L.x ? 1 : -1
    if (step.face && step.act !== 'walk' && step.act !== 'run') L.face = step.face
    L.until = L.now + step.ms
    setAct(step.act)
    io.onMove(L.x, L.face)
  }

  function finish() {
    const prev = L.cur
    L.cur = null
    prev?.done?.()
    // done() peut avoir remis une file en place
    const next = L.queue.shift()
    if (next) return begin(next)
    if (L.hold) return begin({ act: L.hold, ms: 400 })
    if (L.frozen) return begin({ act: 'sit', ms: 800 })
    const b = io.brain()
    b.awake = b.awake || L.now < L.awakeUntil
    begin(nextStep(L.x, b, rand))
  }

  return {
    tick(dt: number, now: number) {
      L.now = now
      if (!L.cur) { finish(); return }
      const moving = L.tx !== null && (L.act === 'walk' || L.act === 'run')
      if (moving) {
        const sp = (SPEED[L.act] ?? 0.13) * dt
        const d = (L.tx as number) - L.x
        if (Math.abs(d) <= sp) { L.x = L.tx as number; io.onMove(L.x, L.face); finish() }
        else { L.x += Math.sign(d) * sp; io.onMove(L.x, L.face) }
      } else if (now >= L.until && !L.hold) {
        finish()
      } else if (L.hold && L.act !== L.hold) {
        setAct(L.hold)
      }
    },
    /** interrompt ce qu'elle fait et enchaîne ces gestes */
    go(steps: StepX[]) { L.queue = [...steps]; L.hold = null; finish() },
    /** la maintient dans une pose tant qu'on ne la relâche pas (caresses, brossage) */
    hold(act: Act) { L.hold = act; L.queue = []; L.cur = null; begin({ act, ms: 400 }) },
    release() { L.hold = null; L.until = L.now + 500 },
    freeze(on: boolean) { L.frozen = on },
    setFace(f: 1 | -1) { L.face = f; io.onMove(L.x, L.face) },
    place(x: number) { L.x = Math.min(X_MAX + 0.1, Math.max(X_MIN - 0.1, x)); io.onMove(L.x, L.face) },
    pos: () => L.x,
    face: () => L.face,
    act: () => L.act,
    asleep: () => L.act === 'sleep',
    /** réveillée par le joueur : elle reste debout un bon moment, même la nuit */
    wake() { L.awakeUntil = L.now + 150000 },
    awake: () => L.now < L.awakeUntil,
    /** elle dort encore à l'heure du coucher : on ne la dérange pas avec les soins */
    sleepingTight: (hour: number) => isBedtime(hour) && L.now >= L.awakeUntil && L.act === 'sleep',
  }
}

export type Engine = ReturnType<typeof createEngine>
