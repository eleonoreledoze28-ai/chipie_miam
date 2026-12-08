import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ChipieCharacter from '../../components/ChipieCharacter/ChipieCharacter'
import { useBestScore } from '../../hooks/useBestScore'
import { useProfil } from '../../hooks/useProfil'
import { confetti } from '../../services/confetti'
import { playSfx } from '../../services/sfx'
import Hideout, { Ears } from './Hideout'
import Scenery from './Scenery'
import SeekGame from './SeekGame'
import ShellGame from './ShellGame'
import { LEVELS, ROUNDS, SEEK_ROUNDS, WORLDS } from './levels'
import styles from './CacheCachePage.module.css'

const STARS_KEY = 'chipie-cachecache-etoiles'

function readStars(): number[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(STARS_KEY) || '[]')
    return LEVELS.map((_, i) => (Array.isArray(list) && typeof list[i] === 'number' ? list[i] : 0))
  } catch { return LEVELS.map(() => 0) }
}

type Screen =
  | { name: 'menu' }
  | { name: 'map' }
  | { name: 'level'; index: number; run: number }
  | { name: 'endless'; run: number }
  | { name: 'seek'; run: number }
  | { name: 'end'; mode: 'level' | 'endless' | 'seek'; index: number; stars: number; title: string; line: string; record: boolean }

export default function CacheCachePage() {
  const navigate = useNavigate()
  const { profil } = useProfil()
  const endless = useBestScore('chipie-cachecache-best')
  const garden = useBestScore('chipie-cachecache-jardin')
  const [screen, setScreen] = useState<Screen>({ name: 'menu' })
  const [stars, setStars] = useState(readStars)
  const [shownStars, setShownStars] = useState(0)

  const totalStars = stars.reduce((a, b) => a + b, 0)
  /** un niveau s'ouvre quand le précédent a au moins une étoile */
  const unlocked = (i: number) => i === 0 || stars[i - 1] > 0

  const playLevel = useCallback((index: number) => setScreen(s => ({ name: 'level', index, run: 'run' in s ? s.run + 1 : Date.now() })), [])

  const finishLevel = (index: number, successes: number) => {
    const record = successes > stars[index]
    if (record) {
      const next = [...stars]
      next[index] = successes
      localStorage.setItem(STARS_KEY, JSON.stringify(next))
      setStars(next)
    }
    setShownStars(0)
    setScreen({
      name: 'end', mode: 'level', index, stars: successes,
      title: successes === ROUNDS ? 'Parfait !' : successes > 0 ? 'Niveau réussi !' : 'Raté…',
      line: `Trouvée ${successes} fois sur ${ROUNDS}`,
      record: record && successes === ROUNDS,
    })
  }

  const finishEndless = (successes: number) => {
    const record = endless.submit(successes)
    setShownStars(0)
    setScreen({
      name: 'end', mode: 'endless', index: 0,
      stars: [3, 6, 10].filter(n => successes >= n).length,
      title: 'Plus de vies !',
      line: `${successes} manche${successes > 1 ? 's' : ''} réussie${successes > 1 ? 's' : ''}`,
      record,
    })
  }

  const finishSeek = (total: number, found: number) => {
    const record = garden.submit(total)
    setShownStars(0)
    setScreen({
      name: 'end', mode: 'seek', index: 0,
      stars: [5, 9, 12].filter(n => total >= n).length,
      title: found === SEEK_ROUNDS ? 'Fin limier !' : 'Belle recherche !',
      line: `Trouvée dans ${found} jardin${found > 1 ? 's' : ''} sur ${SEEK_ROUNDS} · ${total} ⭐`,
      record,
    })
  }

  const earned = screen.name === 'end' ? screen.stars : 0
  const isRecord = screen.name === 'end' && screen.record
  useEffect(() => {
    if (screen.name !== 'end') return
    const timers = Array.from({ length: earned }, (_, i) => window.setTimeout(() => {
      setShownStars(i + 1)
      playSfx('chime')
    }, 400 + i * 380))
    if (isRecord) confetti()
    return () => timers.forEach(window.clearTimeout)
  }, [screen.name, earned, isRecord])

  const backButton = (label: string, action: () => void) => (
    <div className={styles.topBar}>
      <button className={styles.back} onClick={action}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="20" height="20"><path d="M15.75 19.5 8.25 12l7.5-7.5" /></svg>
        {label}
      </button>
    </div>
  )

  if (screen.name === 'level') {
    return <ShellGame key={screen.run} levelIndex={screen.index} name={profil.nom} onFinish={successes => finishLevel(screen.index, successes)} onQuit={() => setScreen({ name: 'map' })} />
  }
  if (screen.name === 'endless') {
    return <ShellGame key={screen.run} levelIndex={null} name={profil.nom} onFinish={finishEndless} onQuit={() => setScreen({ name: 'menu' })} />
  }
  if (screen.name === 'seek') {
    return <SeekGame key={screen.run} name={profil.nom} onFinish={finishSeek} onQuit={() => setScreen({ name: 'menu' })} />
  }

  if (screen.name === 'map') {
    return (
      <div className={styles.page}>
        {backButton('Menu', () => setScreen({ name: 'menu' }))}
        <h2 className={styles.mapTitle}>Les niveaux <span>⭐ {totalStars}/{LEVELS.length * ROUNDS}</span></h2>
        {WORLDS.map((world, w) => (
          <section key={world.id} className={styles.worldCard}>
            <Scenery world={world.id} view="0 40 300 130" />
            <h3 className={styles.worldName}>{world.name}</h3>
            <div className={styles.levelRow}>
              {LEVELS.map((level, i) => level.world === w && (
                <button
                  key={i}
                  className={`${styles.levelBtn} ${unlocked(i) ? '' : styles.levelLocked} ${unlocked(i) && stars[i] === 0 ? styles.levelNext : ''}`}
                  onClick={() => playLevel(i)}
                  disabled={!unlocked(i)}
                  aria-label={`Niveau ${i + 1}, ${unlocked(i) ? `${stars[i]} étoiles` : 'verrouillé'}`}
                >
                  <b>{unlocked(i) ? i + 1 : '🔒'}</b>
                  <span>{[1, 2, 3].map(s => <i key={s} className={stars[i] >= s ? styles.levelStarOn : ''}>★</i>)}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    )
  }

  if (screen.name === 'end') {
    const { mode, index } = screen
    const hasNext = mode === 'level' && index + 1 < LEVELS.length && stars[index] > 0
    const replay = () => {
      if (mode === 'level') playLevel(index)
      else setScreen(mode === 'seek' ? { name: 'seek', run: Date.now() } : { name: 'endless', run: Date.now() })
    }
    return (
      <div className={styles.page}>
        <div className={styles.endScreen}>
          <ChipieCharacter mood={screen.stars >= 3 ? 'love' : screen.stars >= 1 ? 'happy' : 'tease'} size={130} />
          <h2 className={styles.endTitle}>{screen.title}</h2>
          <div className={styles.starsRow} aria-label={`${screen.stars} étoiles sur 3`}>
            {[1, 2, 3].map(i => <span key={i} className={`${styles.star} ${shownStars >= i ? styles.starOn : ''}`}>★</span>)}
          </div>
          {screen.record && <div className={styles.newRecord}>🏆 {mode === 'level' ? 'Sans faute !' : 'Nouveau record !'}</div>}
          <p className={styles.endLine}>{screen.line}</p>
          <div className={styles.endActions}>
            {hasNext && <button className={styles.playBtn} onClick={() => playLevel(index + 1)}>NIVEAU SUIVANT</button>}
            <button className={hasNext ? styles.menuBtn : styles.playBtn} onClick={replay}>{hasNext ? 'Rejouer' : 'REJOUER'}</button>
            {mode === 'level' && <button className={styles.menuBtn} onClick={() => setScreen({ name: 'map' })}>Carte des niveaux</button>}
            <button className={styles.menuBtn} onClick={() => setScreen({ name: 'menu' })}>Menu</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      {backButton('Retour', () => navigate('/jeu'))}
      <div className={styles.menuScreen}>
        <h1 className={styles.menuTitle}>Cache-cache</h1>
        <p className={styles.menuSubtitle}>{profil.nom} se cache au jardin…</p>
        <div className={styles.hero}>
          <Scenery world="matin" view="0 36 300 170" />
          <span className={`${styles.heroBush} ${styles.heroLeft}`}><Hideout kind="pumpkin" /></span>
          <span className={styles.heroEars}><Ears /></span>
          <span className={`${styles.heroBush} ${styles.heroMiddle}`}><Hideout kind="bush" /></span>
          <span className={`${styles.heroBush} ${styles.heroRight}`}><Hideout kind="pot" /></span>
        </div>
        <button className={styles.modeBtn} onClick={() => setScreen({ name: 'map' })}>
          <i>🌿</i><span><b>Les niveaux</b><small>Suis la cachette qui se mélange</small></span><em>⭐ {totalStars}/{LEVELS.length * ROUNDS}</em>
        </button>
        <button className={styles.modeBtn} onClick={() => setScreen({ name: 'seek', run: Date.now() })}>
          <i>🐾</i><span><b>Dans le jardin</b><small>Cherche avec les indices</small></span><em>{garden.best > 0 ? `⭐ ${garden.best}/${SEEK_ROUNDS * 3}` : 'Nouveau'}</em>
        </button>
        <button className={styles.modeBtn} onClick={() => setScreen({ name: 'endless', run: Date.now() })}>
          <i>🔥</i><span><b>Défi sans fin</b><small>3 vies, de plus en plus corsé</small></span><em>{endless.best > 0 ? `🏆 ${endless.best}` : '—'}</em>
        </button>
      </div>
    </div>
  )
}
