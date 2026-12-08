import { useCallback, useEffect, useRef, useState } from 'react'
import ChipieCharacter from '../../components/ChipieCharacter/ChipieCharacter'
import { confetti } from '../../services/confetti'
import { haptic } from '../../services/haptics'
import { playSfx } from '../../services/sfx'
import Hideout, { Ears } from './Hideout'
import Scenery from './Scenery'
import { LAYOUTS, LEVELS, ROUNDS, WORLDS, endlessLevel, planShuffle } from './levels'
import type { HideoutKind } from './levels'
import styles from './CacheCachePage.module.css'

type Phase = 'show' | 'shuffle' | 'guess' | 'suspense' | 'reveal'

interface Round {
  /** numéro de la manche, à partir de 0 */
  index: number
  /** cachette (identité fixe) sous laquelle se trouve Chipie */
  target: number
  kinds: HideoutKind[]
}

interface Props {
  /** niveau joué, ou null pour le défi sans fin */
  levelIndex: number | null
  name: string
  onFinish: (successes: number, rounds: number) => void
  onQuit: () => void
}

const sleep = (ms: number) => new Promise<void>(resolve => { window.setTimeout(resolve, ms) })

const newRound = (index: number, spots: number, kinds: HideoutKind[]): Round => ({
  index,
  target: Math.floor(Math.random() * spots),
  kinds: Array.from({ length: spots }, (_, i) => kinds[i % kinds.length]),
})

export default function ShellGame({ levelIndex, name, onFinish, onQuit }: Props) {
  const endless = levelIndex === null
  const [successes, setSuccesses] = useState(0)
  const [results, setResults] = useState<boolean[]>([])
  const [lives, setLives] = useState(3)
  const [streak, setStreak] = useState(0)
  const level = endless ? endlessLevel(successes) : LEVELS[levelIndex]
  const [round, setRound] = useState<Round>(() => {
    const first = endless ? endlessLevel(0) : LEVELS[levelIndex]
    return newRound(0, first.spots, WORLDS[first.world].hideouts)
  })
  // le niveau d'une manche ne change pas pendant qu'on la joue
  const [current, setCurrent] = useState(level)
  const world = WORLDS[current.world]
  const layout = LAYOUTS[current.spots]

  const [phase, setPhase] = useState<Phase>('show')
  const [chipieAt, setChipieAt] = useState(round.target)
  const [picked, setPicked] = useState<number | null>(null)
  const [fake, setFake] = useState<number | null>(null)
  const [paused, setPaused] = useState(false)
  const [attempt, setAttempt] = useState(0)

  const spotRefs = useRef<(HTMLButtonElement | null)[]>([])
  const moundRef = useRef<HTMLDivElement>(null)
  /** slotOf[cachette] = emplacement occupé */
  const slotOf = useRef<number[]>([])
  const chipieRef = useRef(round.target)
  const phaseRef = useRef<Phase>('show')
  /** interrompt le mélange en cours (pause) */
  const abortRef = useRef<() => void>(() => {})
  const interrupted = useRef(false)
  const go = useCallback((p: Phase) => { phaseRef.current = p; setPhase(p) }, [])

  const place = useCallback((id: number, slot: number) => {
    const el = spotRefs.current[id]
    if (!el) return
    el.style.left = `${layout[slot][0]}%`
    el.style.top = `${layout[slot][1]}%`
    el.style.zIndex = String(10 + Math.round(layout[slot][1]))
  }, [layout])

  // ── Déroulé d'une manche : montrer Chipie, mélanger, laisser deviner ──
  useEffect(() => {
    let cancelled = false
    abortRef.current = () => { cancelled = true }
    const hidden = round.target
    chipieRef.current = hidden
    slotOf.current = round.kinds.map((_, i) => i)
    slotOf.current.forEach((slot, id) => place(id, slot))
    const idAt = (slot: number) => slotOf.current.indexOf(slot)
    const lvl = current
    const lay = LAYOUTS[lvl.spots]

    const run = async () => {
      setChipieAt(hidden)
      setPicked(null)
      setFake(null)
      go('show')
      await sleep(500)
      if (cancelled) return
      playSfx('pop')
      await sleep(1400)
      if (cancelled) return
      go('shuffle')
      playSfx('jump')
      await sleep(550)

      const { moves } = planShuffle(lvl, hidden)
      for (const move of moves) {
        if (cancelled) return
        setFake(null)
        if (move.type === 'swap') {
          const first = idAt(move.a)
          const second = idAt(move.b)
          slotOf.current[first] = move.b
          slotOf.current[second] = move.a
          // les deux cachettes se croisent en arc : l'une devant, l'autre derrière
          const arc = (id: number, from: number, to: number, side: 1 | -1) => {
            const el = spotRefs.current[id]
            if (!el) return
            const [x1, y1] = lay[from]
            const [x2, y2] = lay[to]
            const len = Math.hypot(x2 - x1, y2 - y1) || 1
            let nx = -(y2 - y1) / len
            let ny = (x2 - x1) / len
            if (ny * side < 0 || (ny === 0 && nx * side < 0)) { nx = -nx; ny = -ny }
            const bend = 11
            el.style.left = `${x2}%`
            el.style.top = `${y2}%`
            el.style.zIndex = side > 0 ? '200' : '5'
            el.animate(
              [
                { left: `${x1}%`, top: `${y1}%`, scale: '1' },
                { left: `${(x1 + x2) / 2 + nx * bend}%`, top: `${(y1 + y2) / 2 + ny * bend}%`, scale: side > 0 ? '1.18' : '0.84' },
                { left: `${x2}%`, top: `${y2}%`, scale: '1' },
              ],
              { duration: lvl.speed, easing: 'ease-in-out' },
            )
          }
          arc(first, move.a, move.b, 1)
          arc(second, move.b, move.a, -1)
          playSfx('swap')
          if (move.fakeEars !== undefined) setFake(idAt(move.fakeEars))
          await sleep(lvl.speed + 70)
          place(first, move.b)
          place(second, move.a)
        } else if (move.type === 'feint') {
          spotRefs.current[idAt(move.a)]?.animate(
            [{ translate: '0 0' }, { translate: '0 -28%', rotate: '-8deg' }, { translate: '0 0' }, { translate: '0 -14%', rotate: '6deg' }, { translate: '0 0' }],
            { duration: Math.max(320, lvl.speed) },
          )
          playSfx('jump')
          await sleep(Math.max(320, lvl.speed) + 60)
        } else {
          // tunnel : une motte de terre file d'une cachette à l'autre
          const [x1, y1] = lay[move.a]
          const [x2, y2] = lay[move.b]
          const duration = Math.max(650, lvl.speed * 1.8)
          moundRef.current?.animate(
            [
              { left: `${x1}%`, top: `${y1 + 7}%`, opacity: 0 },
              { left: `${x1}%`, top: `${y1 + 7}%`, opacity: 1, offset: 0.12 },
              { left: `${x2}%`, top: `${y2 + 7}%`, opacity: 1, offset: 0.88 },
              { left: `${x2}%`, top: `${y2 + 7}%`, opacity: 0 },
            ],
            { duration, easing: 'ease-in-out' },
          )
          playSfx('brush')
          chipieRef.current = idAt(move.b)
          setChipieAt(chipieRef.current)
          await sleep(duration / 2)
          playSfx('brush')
          await sleep(duration / 2 + 60)
        }
      }
      if (cancelled) return
      setFake(null)
      go('guess')
    }
    void run()
    return () => { cancelled = true }
    // « attempt » relance la même manche après une pause
  }, [round, current, attempt, go, place])

  const pause = useCallback(() => {
    const p = phaseRef.current
    if (p === 'suspense' || p === 'reveal') return
    // pendant le mélange, la manche sera rejouée depuis le début
    if (p !== 'guess') {
      abortRef.current()
      interrupted.current = true
    }
    setPaused(true)
  }, [])
  const resume = () => {
    setPaused(false)
    if (!interrupted.current) return
    interrupted.current = false
    setAttempt(a => a + 1)
  }

  useEffect(() => {
    const onHide = () => { if (document.hidden) pause() }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [pause])

  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  const guess = async (id: number) => {
    if (phaseRef.current !== 'guess') return
    go('suspense')
    setPicked(id)
    haptic('tap')
    for (let i = 0; i < 3; i++) {
      playSfx('pop')
      await sleep(230)
    }
    if (!alive.current) return
    const found = id === chipieRef.current
    go('reveal')
    setResults(r => [...r, found])
    if (found) {
      playSfx('chime')
      haptic('success')
      setSuccesses(s => s + 1)
      setStreak(s => s + 1)
      confetti(streak >= 2 ? 60 : 24)
    } else {
      playSfx('error')
      haptic('error')
      setStreak(0)
      if (endless) setLives(l => l - 1)
    }
  }

  const found = picked === chipieAt
  const roundsPlayed = results.length
  const finished = endless ? lives <= 0 : roundsPlayed >= ROUNDS

  const next = () => {
    if (finished) {
      onFinish(successes, roundsPlayed)
      return
    }
    const lvl = endless ? endlessLevel(successes) : current
    const following = newRound(round.index + 1, lvl.spots, WORLDS[lvl.world].hideouts)
    go('show')
    setPicked(null)
    chipieRef.current = following.target
    setChipieAt(following.target)
    setCurrent(lvl)
    setRound(following)
  }

  const status = phase === 'show' ? `Regarde bien où se cache ${name}…`
    : phase === 'shuffle' ? 'Suis la bonne cachette !'
      : phase === 'guess' ? 'Où est-elle ? Touche une cachette.'
        : phase === 'suspense' ? 'Suspense…'
          : found ? 'Trouvée ! 🎉' : `${name} se moque de toi 😜`

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <span className={styles.hudTitle}>{endless ? 'Défi sans fin' : `Niveau ${levelIndex + 1}`}</span>
        {endless ? (
          <span className={styles.hudMid}>⭐ {successes} · {'❤️'.repeat(Math.max(0, lives))}{'🤍'.repeat(3 - Math.max(0, lives))}</span>
        ) : (
          <span className={styles.dots} aria-label={`Manche ${Math.min(ROUNDS, round.index + 1)} sur ${ROUNDS}`}>
            {Array.from({ length: ROUNDS }, (_, i) => <i key={i} className={i < results.length ? (results[i] ? styles.dotWin : styles.dotLose) : i === round.index ? styles.dotNow : ''} />)}
          </span>
        )}
        <button className={styles.iconBtn} onClick={pause} aria-label="Pause">⏸</button>
      </div>

      <p className={styles.status} aria-live="polite">{status}</p>

      <div className={`${styles.stage} ${streak >= 3 ? styles.onFire : ''}`}>
        <Scenery world={world.id} />
        {streak >= 2 && <div className={styles.streak}>🔥 Série de {streak}</div>}

        <div ref={moundRef} className={styles.mound} aria-hidden="true"><i /><i /><i /></div>

        {round.kinds.map((kind, id) => {
          const hasChipie = id === chipieAt
          const lifted = (phase === 'show' && hasChipie) || (phase === 'reveal' && (id === picked || hasChipie))
          const peeking = fake === id && phase === 'shuffle'
          return (
            <button
              key={`${round.index}-${current.spots}-${id}`}
              ref={el => {
                spotRefs.current[id] = el
                // position de départ (ensuite déplacée par les mélanges)
                if (el && !el.style.left) {
                  el.style.left = `${layout[id][0]}%`
                  el.style.top = `${layout[id][1]}%`
                  el.style.zIndex = String(10 + Math.round(layout[id][1]))
                }
              }}
              className={`${styles.spot} ${current.spots >= 4 ? styles.spotSmall : ''} ${phase === 'guess' ? styles.spotReady : ''}`}
              onClick={() => void guess(id)}
              disabled={phase !== 'guess'}
              aria-label={`Cachette ${id + 1}`}
            >
              <span className={styles.shadow} />
              {hasChipie && (
                <span className={`${styles.chipie} ${lifted ? styles.chipieOut : ''}`}>
                  <ChipieCharacter mood={phase === 'reveal' ? (found ? 'love' : 'tease') : 'happy'} size={100} />
                </span>
              )}
              {peeking && <span className={styles.ears}><Ears /></span>}
              <span className={`${styles.cover} ${lifted ? styles.coverUp : ''} ${phase === 'suspense' && id === picked ? styles.coverShake : ''}`}>
                <Hideout kind={kind} />
              </span>
              {phase === 'reveal' && hasChipie && found && <span className={styles.hearts}>💖</span>}
              {phase === 'reveal' && id === picked && !found && <span className={styles.nothing}>vide !</span>}
            </button>
          )
        })}
      </div>

      <div className={styles.below}>
        {phase === 'reveal' ? (
          <button className={styles.playBtn} onClick={next}>
            {finished ? 'Voir le résultat' : 'Manche suivante'}
          </button>
        ) : (
          <p className={styles.tip}>
            {world.name}
            {current.tunnel ? ' · attention aux tunnels' : current.feint ? ' · attention aux faux sauts' : current.fakeEars ? ' · attention aux fausses oreilles' : ''}
          </p>
        )}
      </div>

      {paused && (
        <div className={styles.pauseOverlay}>
          <div className={styles.pauseCard}>
            <h2 className={styles.pauseTitle}>PAUSE</h2>
            <ChipieCharacter mood="sleep" size={110} />
            <button className={styles.playBtn} onClick={resume}>Reprendre</button>
            <button className={styles.menuBtn} onClick={onQuit}>Quitter</button>
          </div>
        </div>
      )}
    </div>
  )
}
