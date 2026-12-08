import { useEffect, useRef, useState } from 'react'
import ChipieCharacter from '../../components/ChipieCharacter/ChipieCharacter'
import { confetti } from '../../services/confetti'
import { haptic } from '../../services/haptics'
import { playSfx } from '../../services/sfx'
import Hideout, { Ears } from './Hideout'
import Scenery from './Scenery'
import { SEEK_ROUNDS, SEEK_SPOTS, SEEK_TRIES, WORLDS, heat, seekSpots, seekStars } from './levels'
import type { Heat, HideoutKind, Spot } from './levels'
import styles from './CacheCachePage.module.css'

interface Round {
  index: number
  spots: Spot[]
  target: number
}

interface Props {
  name: string
  onFinish: (stars: number, found: number) => void
  onQuit: () => void
}

const KINDS: HideoutKind[][] = [['bush', 'pot'], ['bush', 'basket', 'pot'], ['pumpkin', 'bush', 'basket'], ['pumpkin', 'pot', 'box'], ['snow', 'box']]
const worldFor = (round: number) => WORLDS[Math.min(WORLDS.length - 1, round === 4 ? 3 : Math.floor(round / 2) + (round >= 3 ? 1 : 0))]

function newRound(index: number): Round {
  const spots = seekSpots(SEEK_SPOTS[index], KINDS[index])
  return { index, spots, target: Math.floor(Math.random() * spots.length) }
}

/** Empreintes qui partent du bas vers la cachette, puis s'effacent à mi-chemin. */
function footprints(target: Spot) {
  const from = { x: 50, y: 98 }
  const dx = target.x - from.x
  const dy = target.y - from.y
  const len = Math.hypot(dx, dy) || 1
  const angle = (Math.atan2(dx, -dy) * 180) / Math.PI
  return [0.1, 0.18, 0.26, 0.34, 0.42].map((t, i) => {
    const side = i % 2 ? 2.4 : -2.4
    return { x: from.x + dx * t + (-dy / len) * side, y: from.y + dy * t + (dx / len) * side, angle }
  })
}

export default function SeekGame({ name, onFinish, onQuit }: Props) {
  const [round, setRound] = useState<Round>(() => newRound(0))
  const [opened, setOpened] = useState<Record<number, Heat>>({})
  const [stars, setStars] = useState(0)
  const [foundCount, setFoundCount] = useState(0)
  const [rustling, setRustling] = useState<number | null>(null)
  const [outcome, setOutcome] = useState<'found' | 'lost' | null>(null)
  const [last, setLast] = useState<Heat | null>(null)
  const [paused, setPaused] = useState(false)
  const openedRef = useRef(opened)
  useEffect(() => { openedRef.current = opened }, [opened])

  const tries = Object.keys(opened).length
  const world = worldFor(round.index)

  // ── Bruissements : une fois sur deux, c'est elle ! ──
  useEffect(() => {
    if (outcome || paused) return
    let hide = 0
    let beat = 0
    const id = window.setInterval(() => {
      beat++
      const others = round.spots.map((_, i) => i).filter(i => i !== round.target && !openedRef.current[i])
      const spot = beat % 2 === 0 || others.length === 0 ? round.target : others[Math.floor(Math.random() * others.length)]
      setRustling(spot)
      playSfx('brush')
      hide = window.setTimeout(() => setRustling(null), 700)
    }, 2400)
    return () => {
      window.clearInterval(id)
      window.clearTimeout(hide)
      setRustling(null)
    }
  }, [round, outcome, paused])

  useEffect(() => {
    const onHide = () => { if (document.hidden) setPaused(true) }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])

  const open = (i: number) => {
    if (outcome || opened[i]) return
    const info = heat(round.spots[i], round.spots[round.target])
    const nextOpened = { ...opened, [i]: info }
    setOpened(nextOpened)
    haptic('tap')
    if (i === round.target) {
      setOutcome('found')
      setStars(s => s + seekStars(Object.keys(nextOpened).length))
      setFoundCount(n => n + 1)
      playSfx('chime')
      haptic('success')
      confetti(40)
    } else if (Object.keys(nextOpened).length >= SEEK_TRIES) {
      setOutcome('lost')
      setLast(info)
      playSfx('error')
      haptic('error')
    } else {
      setLast(info)
      playSfx(info.level >= 2 ? 'collect' : 'pop')
    }
  }

  const next = () => {
    if (round.index + 1 >= SEEK_ROUNDS) {
      onFinish(stars, foundCount)
      return
    }
    setRound(newRound(round.index + 1))
    setOpened({})
    setOutcome(null)
    setLast(null)
  }

  const status = outcome === 'found' ? `Trouvée ! ${'⭐'.repeat(seekStars(tries))}`
    : outcome === 'lost' ? `${name} était trop bien cachée 😜`
      : last ? `${last.icon} ${last.label}` : `Suis les empreintes pour trouver ${name}`

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <span className={styles.hudTitle}>Jardin {round.index + 1}/{SEEK_ROUNDS}</span>
        <span className={styles.hudMid}>⭐ {stars} · 🔍 {SEEK_TRIES - tries}</span>
        <button className={styles.iconBtn} onClick={() => setPaused(true)} aria-label="Pause">⏸</button>
      </div>

      <p className={`${styles.status} ${last && !outcome ? styles[`heat${last.level}`] : ''}`} aria-live="polite" key={`${tries}-${outcome}`}>{status}</p>

      <div className={styles.stage}>
        <Scenery world={world.id} />

        {footprints(round.spots[round.target]).map((p, i) => (
          <span key={`${round.index}-${i}`} className={styles.print} style={{ left: `${p.x}%`, top: `${p.y}%`, rotate: `${p.angle}deg`, animationDelay: `${i * 220}ms` }} aria-hidden="true">
            <i /><i /><i />
          </span>
        ))}

        {round.spots.map((spot, i) => {
          const info = opened[i]
          const isTarget = i === round.target
          const shown = isTarget && (!!info || outcome === 'lost')
          const lifted = !!info || shown
          // les cachettes du fond sont plus petites
          const size = 17 + ((spot.y - 36) / 52) * 6
          return (
            <button
              key={`${round.index}-${i}`}
              className={`${styles.spot} ${!outcome && !info ? styles.spotReady : ''}`}
              style={{ left: `${spot.x}%`, top: `${spot.y}%`, width: `${size}%`, zIndex: 10 + Math.round(spot.y) }}
              onClick={() => open(i)}
              disabled={!!outcome || !!info}
              aria-label={`Cachette ${i + 1}${info ? ` : ${info.label}` : ''}`}
            >
              <span className={styles.shadow} />
              {shown && (
                <span className={`${styles.chipie} ${styles.chipieOut}`}>
                  <ChipieCharacter mood={outcome === 'found' ? 'love' : 'tease'} size={100} />
                </span>
              )}
              {/* les oreilles ne la trahissent que dans les deux premiers jardins */}
              {rustling === i && !lifted && isTarget && round.index < 2 && <span className={`${styles.ears} ${styles.earsLow}`}><Ears /></span>}
              <span className={`${styles.cover} ${lifted ? styles.coverUp : ''} ${rustling === i && !lifted ? styles.coverRustle : ''}`}>
                <Hideout kind={spot.kind} />
              </span>
              {info && !isTarget && <span className={`${styles.badge} ${styles[`badge${info.level}`]}`}>{info.icon}</span>}
              {shown && outcome === 'found' && <span className={styles.hearts}>💖</span>}
            </button>
          )
        })}
      </div>

      <div className={styles.below}>
        {outcome ? (
          <button className={styles.playBtn} onClick={next}>
            {round.index + 1 >= SEEK_ROUNDS ? 'Voir le résultat' : 'Jardin suivant'}
          </button>
        ) : (
          <p className={styles.tip}>Observe les bruissements · ❄️ froid, ☀️ chaud, 🔥 brûlant</p>
        )}
      </div>

      {paused && (
        <div className={styles.pauseOverlay}>
          <div className={styles.pauseCard}>
            <h2 className={styles.pauseTitle}>PAUSE</h2>
            <ChipieCharacter mood="sleep" size={110} />
            <button className={styles.playBtn} onClick={() => setPaused(false)}>Reprendre</button>
            <button className={styles.menuBtn} onClick={onQuit}>Quitter</button>
          </div>
        </div>
      )}
    </div>
  )
}
