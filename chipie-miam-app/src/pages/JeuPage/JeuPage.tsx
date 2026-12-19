import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import VegetalImage from '../../components/VegetalImage/VegetalImage'
import { playSfx, type Sfx } from '../../services/sfx'
import { haptic, type HapticKind } from '../../services/haptics'
import { confetti } from '../../services/confetti'
import Strip, { type Reaction } from '../MemoryPage/Strip'
import CountUp from '../MemoryPage/CountUp'
import { floatText, spark } from '../MemoryPage/fx'
import { useDevinette, type GameEvent, type Outcome } from './useDevinette'
import {
  BLITZ_SECONDS, LEVELS, LEVEL_IDS, MAX_LIVES, MODES, POOL_LIST, POOL_SIZE, POWER_INFO, QUESTIONS_PER_GAME,
  QUESTION_SECONDS, dayKey, endless, isMuted, loadDaily, loadGames, loadKnown, loadPowers, loadRecords,
  multiplier, recordKey, revealProgress, setMuted, timed, type Level, type Mode, type PowerId,
} from './devinette'
import css from './JeuPage.module.css'

const CHEER = ['Bravo !', 'Bien vu !', 'Quel œil !', 'Super !', 'Exact !']
const OOPS = ['Oups…', 'Pas tout à fait…', 'Presque !', 'Retiens-le !']
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

const BackIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18"><path d="M15.75 19.5 8.25 12l7.5-7.5" /></svg>
)

// ===== Menu =====
function Menu({ onStart, onBack, onAlbum, reaction }: {
  onStart: (mode: Mode, level: Level, daily: boolean) => void; onBack: () => void; onAlbum: () => void; reaction: Reaction
}) {
  const [mode, setMode] = useState<Mode>('classic')
  const [records] = useState(loadRecords)
  const [daily] = useState(loadDaily)
  const [known] = useState(() => loadKnown().size)
  const [games] = useState(loadGames)
  const [powers] = useState(loadPowers)
  const playedToday = daily?.date === dayKey()
  const cur = MODES.find(m => m.id === mode)!

  return (
    <div className={css.page}>
      <div className={css.topBar}>
        <button className={css.iconBtn} onClick={onBack} aria-label="Retour"><BackIcon /></button>
        <h1 className={css.screenTitle}>📸 Devinette Photo</h1>
        <span style={{ width: 36 }} />
      </div>
      <Strip reaction={reaction} />

      <button className={css.dailyCard} disabled={playedToday} onClick={() => onStart('classic', 'normal', true)}>
        <span className={css.dailyEmoji}>📅</span>
        <span className={css.dailyInfo}>
          <b>Défi du jour</b>
          <small>{playedToday
            ? daily!.score > 0 ? `Fait ! ${daily!.score} pts ${'⭐'.repeat(daily!.stars)} — reviens demain` : 'Pas de points aujourd’hui… reviens demain'
            : `10 questions identiques pour tous, un seul essai${daily && daily.streak > 0 ? ` · série de ${daily.streak} 🔥` : ''}`}</small>
        </span>
        {!playedToday && <span className={css.go}>Jouer</span>}
      </button>

      <h2 className={css.sectionTitle}>Mode de jeu</h2>
      <div className={css.modeGrid}>
        {MODES.map(m => (
          <button key={m.id} className={`${css.modeBtn} ${mode === m.id ? css.modeOn : ''}`} onClick={() => { setMode(m.id); haptic('soft') }}>
            <span className={css.modeEmoji}>{m.emoji}</span>
            <span className={css.modeName}>{m.label}</span>
          </button>
        ))}
      </div>
      <p className={css.modeDesc}>{cur.emoji} {cur.desc}</p>

      <h2 className={css.sectionTitle}>Niveau</h2>
      <div className={css.levelList}>
        {LEVEL_IDS.map(l => {
          const cfg = LEVELS[l]
          const rec = records[recordKey(mode, l)]
          return (
            <button key={l} className={css.levelBtn} onClick={() => onStart(mode, l, false)}>
              <span className={css.levelEmoji}>{cfg.emoji}</span>
              <span className={css.levelInfo}><b>{cfg.label}</b><small>{cfg.desc}</small></span>
              <span className={css.levelRec}>
                {rec ? <><b>🏆 {rec.score}</b><small>{'⭐'.repeat(rec.stars)} · {rec.correct} ✔</small></> : <small>Pas encore joué</small>}
              </span>
            </button>
          )
        })}
      </div>

      <div className={css.statsRow}>
        <button className={`${css.statChip} ${css.chipBtn}`} onClick={onAlbum}>📖 Album : {known}/{POOL_SIZE}</button>
        <span className={css.statChip}>🎮 {games} parties</span>
      </div>
      <div className={css.statsRow}>
        {(Object.keys(POWER_INFO) as PowerId[]).map(p => (
          <span key={p} className={css.statChip}>{POWER_INFO[p].emoji} {POWER_INFO[p].label} ×{powers[p]}</span>
        ))}
      </div>
      <p className={css.tip}>Les parties à 2 ou 3 étoiles te font gagner des pouvoirs.</p>
    </div>
  )
}

// ===== Album =====
function Album({ onClose }: { onClose: () => void }) {
  const [known] = useState(loadKnown)
  return (
    <div className={css.page}>
      <div className={css.topBar}>
        <button className={css.iconBtn} onClick={onClose} aria-label="Retour"><BackIcon /></button>
        <h1 className={css.screenTitle}>📖 Album · {known.size}/{POOL_SIZE}</h1>
        <span style={{ width: 36 }} />
      </div>
      <p className={css.tip}>Reconnais un aliment dans une question « Quel est cet aliment ? » pour l’ajouter à l’album.</p>
      <div className={css.albumGrid}>
        {POOL_LIST.map(v => known.has(v.id)
          ? <div key={v.id} className={css.albumCell} title={v.nom}><VegetalImage vegetal={v} className={css.albumImg} loading="lazy" /><span>{v.nom}</span></div>
          : <div key={v.id} className={`${css.albumCell} ${css.albumLocked}`}>?</div>)}
      </div>
    </div>
  )
}

// ===== Fin =====
function End({ out, modeLabel, levelLabel, reaction, onAgain, onMenu, onBack }: {
  out: Outcome; modeLabel: string; levelLabel: string; reaction: Reaction; onAgain: () => void; onMenu: () => void; onBack: () => void
}) {
  const title = out.stars === 3 ? 'Œil de lynx !' : out.stars === 2 ? 'Bravo !' : out.stars === 1 ? 'Pas mal !' : 'Bel effort !'
  const rewardList = (Object.keys(out.reward) as PowerId[]).filter(p => (out.reward[p] ?? 0) > 0)
  const msg = out.stars === 3 ? 'Chipie est impressionnée !' : out.stars === 2 ? 'Chipie est fière de toi !' : 'Explore le guide et réessaie, Chipie croit en toi !'
  return (
    <div className={css.page}>
      <div className={css.topBar}>
        <button className={css.iconBtn} onClick={onBack} aria-label="Retour"><BackIcon /></button>
        <h1 className={css.screenTitle}>{modeLabel} · {levelLabel}</h1>
        <span style={{ width: 36 }} />
      </div>
      <Strip reaction={reaction} tall />
      <div className={css.endCard}>
        <div className={css.endStars} aria-label={`${out.stars} étoiles sur 3`}>
          {[1, 2, 3].map(i => <span key={i} className={`${css.endStar} ${i <= out.stars ? css.endStarOn : ''}`} style={{ animationDelay: `${0.25 + i * 0.3}s` }}>★</span>)}
        </div>
        <h2 className={css.endTitle}>{title}</h2>
        {out.isRecord && <div className={css.recordBanner}>🏆 Nouveau record !</div>}
        <div className={css.endScore}><CountUp to={out.score} /> <small>pts</small></div>
        <div className={css.lines}>
          <div><span>Bonnes réponses</span><b>{out.correct}/{out.answered}</b></div>
          <div><span>Meilleure série</span><b>{out.bestStreak} 🔥</b></div>
          {out.penalty > 0 && <div><span>Pouvoirs utilisés</span><b>−{out.penalty}</b></div>}
        </div>
        {(rewardList.length > 0 || out.newKnown > 0 || (out.daily && out.streak > 1)) && (
          <div className={css.rewards}>
            {rewardList.map(p => <span key={p} className={css.reward}>{POWER_INFO[p].emoji} +{out.reward[p]} {POWER_INFO[p].label}</span>)}
            {out.newKnown > 0 && <span className={css.reward}>📖 {out.newKnown} nouvel{out.newKnown > 1 ? 's' : ''} aliment{out.newKnown > 1 ? 's' : ''} dans l’album</span>}
            {out.daily && out.streak > 1 && <span className={css.reward}>🔥 Série de {out.streak} jours</span>}
          </div>
        )}
        <p className={css.endMsg}>🐰 {msg}</p>
        {!out.daily && <button className={css.primary} onClick={onAgain}>🔄 Rejouer</button>}
        <button className={css.secondary} onClick={onMenu}>🎚️ Changer de mode</button>
        <button className={css.link} onClick={onBack}>Retour aux jeux</button>
      </div>
    </div>
  )
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

// ===== Page =====
export default function JeuPage() {
  const navigate = useNavigate()
  const [muted, setMutedState] = useState(isMuted)
  const mutedRef = useRef(muted)
  useEffect(() => { mutedRef.current = muted; setMuted(muted) }, [muted])
  const [reaction, setReaction] = useState<Reaction>({ pose: 'sit', mood: 'content', text: null, key: 0 })
  const [lastEnd, setLastEnd] = useState<Reaction | null>(null)
  const [album, setAlbum] = useState(false)
  const reactTimer = useRef(0)
  const fxRef = useRef<HTMLDivElement>(null)
  const photoRef = useRef<HTMLDivElement>(null)
  const feedbackRef = useRef<HTMLDivElement>(null)

  const sfx = useCallback((k: Sfx, h?: HapticKind) => {
    if (mutedRef.current) return
    playSfx(k)
    if (h) haptic(h)
  }, [])

  const cheer = useCallback((pose: Reaction['pose'], mood: Reaction['mood'], text: string | null, ms = 1500) => {
    window.clearTimeout(reactTimer.current)
    setReaction(r => ({ pose, mood, text, key: r.key + 1 }))
    reactTimer.current = window.setTimeout(() => setReaction(r => ({ pose: 'sit', mood: 'content', text: null, key: r.key + 1 })), ms)
  }, [])
  useEffect(() => () => window.clearTimeout(reactTimer.current), [])

  const onEvent = useCallback((e: GameEvent) => {
    const layer = fxRef.current
    if (e.type === 'power') { sfx('collect', 'tap'); cheer('sniff', 'excited', e.power === 'time' ? 'Plus de temps !' : 'Regarde bien !', 1500); return }
    if (e.type === 'answer') {
      const r = photoRef.current?.getBoundingClientRect()
      const cx = r ? r.left + r.width / 2 : window.innerWidth / 2
      const cy = r ? r.top + r.height / 2 : 300
      if (e.correct) {
        sfx(e.streak >= 3 ? 'collect' : 'chime', e.streak >= 3 ? 'success' : 'tap')
        if (layer) {
          floatText(layer, `+${e.gain}${e.mult > 1 ? ` ×${e.mult}` : ''}`, cx, cy, e.streak >= 3 ? '#ffd23f' : '#fff6c9')
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2
            spark(layer, i % 2 ? '✨' : '⭐', cx, cy, Math.cos(a) * 70, Math.sin(a) * 70, 14 + Math.random() * 8)
          }
        }
        if (e.streak >= 3) cheer('binky', 'excited', `Série de ${e.streak} !`, 1400)
        else cheer('hop', 'happy', pick(CHEER), 1300)
      } else {
        sfx(e.timeout || e.lifeLost ? 'hit' : 'error', 'error')
        cheer('meh', 'sad', e.timeout ? 'Trop tard !' : pick(OOPS), 1400)
      }
      return
    }
    if (e.type === 'end') {
      const o = e.outcome
      if (o.stars >= 2) {
        confetti(o.stars === 3 ? 90 : 55)
        sfx('chime', 'win')
        window.setTimeout(() => sfx('collect'), 220)
        window.setTimeout(() => sfx('chime'), 460)
        setLastEnd({ pose: 'binky', mood: 'excited', text: o.stars === 3 ? 'Parfait !' : 'Bravo !', key: Date.now() })
      } else {
        sfx('hit', o.stars ? 'tap' : 'error')
        setLastEnd({ pose: o.stars ? 'hop' : 'meh', mood: o.stars ? 'happy' : 'sad', text: 'On réessaie ?', key: Date.now() })
      }
    }
  }, [cheer, sfx])

  const game = useDevinette(onEvent)
  const { cfg, q, phase, outcome } = game

  const start = useCallback((mode: Mode, level: Level, daily: boolean) => {
    setLastEnd(null)
    game.start(mode, level, daily)
    cheer('sniff', 'happy', daily ? 'Le défi du jour !' : 'C’est parti !', 1400)
  }, [game, cheer])
  const toMenu = useCallback(() => { game.quit(); setLastEnd(null) }, [game])
  const back = useCallback(() => { game.quit(); navigate('/jeu') }, [game, navigate])

  // Le détail de la réponse apparaît sous les choix
  useEffect(() => {
    if (phase === 'feedback') feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [phase])

  if (album) return <Album onClose={() => setAlbum(false)} />
  if (!cfg || !q) return <Menu onStart={start} onBack={() => navigate('/jeu')} onAlbum={() => setAlbum(true)} reaction={reaction} />

  const levelId: Level = cfg.daily ? 'normal' : cfg.level
  const lvl = LEVELS[levelId]
  const modeInfo = cfg.daily ? { label: 'Défi du jour', emoji: '📅' } : MODES.find(m => m.id === cfg.mode)!

  if (outcome) {
    return (
      <>
        <End out={outcome} modeLabel={modeInfo.label} levelLabel={cfg.daily ? '10 questions' : lvl.label} reaction={lastEnd ?? reaction}
          onAgain={() => start(cfg.mode, cfg.level, false)} onMenu={toMenu} onBack={back} />
        <div className={css.fx} ref={fxRef} aria-hidden="true" />
      </>
    )
  }

  // ----- Partie
  const isTimed = timed(cfg.mode)
  const isBlitz = cfg.mode === 'blitz'
  const answeredNow = phase === 'feedback'
  const p = answeredNow || game.hinted ? 1 : revealProgress(game.tq, levelId)
  const qLeft = Math.max(0, QUESTION_SECONDS + game.extra - game.tq / 1000)
  const barPct = isBlitz ? Math.min(100, (game.clock / (BLITZ_SECONDS * 1000)) * 100) : isTimed ? (qLeft / (QUESTION_SECONDS + game.extra)) * 100 : 100
  const urgent = isBlitz ? game.clock <= 10000 : isTimed && qLeft <= 5
  const timeText = isBlitz ? fmt(Math.ceil(game.clock / 1000)) : isTimed ? `${Math.ceil(qLeft)}s` : '∞'
  const revealStyle = { filter: `blur(${(lvl.blur * (1 - p)).toFixed(1)}px)`, transform: `scale(${(1 + (lvl.zoom - 1) * (1 - p)).toFixed(3)})` }
  const mult = multiplier(game.streak)
  const gridClass = q.options.length === 3 && q.type === 'allowed' ? css.optsCol : css.opts
  const canPlay = phase === 'question' && !game.paused

  return (
    <div className={css.page}>
      <div className={css.topBar}>
        <button className={css.iconBtn} onClick={back} aria-label="Quitter"><BackIcon /></button>
        <h1 className={css.screenTitle}>{modeInfo.emoji} {modeInfo.label} · {cfg.daily ? 'Défi' : lvl.label}</h1>
        <div className={css.topBtns}>
          <button className={css.iconBtn} onClick={() => setMutedState(m => !m)} aria-label={muted ? 'Activer le son' : 'Couper le son'}>{muted ? '🔇' : '🔊'}</button>
          <button className={css.iconBtn} onClick={game.pause} aria-label="Pause">⏸</button>
        </div>
      </div>

      <Strip reaction={reaction} combo={game.streak} />

      <div className={css.hud}>
        <div className={css.hudCell}><b>{game.score}</b><small>Score</small></div>
        <div className={css.hudCell}>
          <b>{endless(cfg.mode) ? `${game.correct} ✔` : `${Math.min(game.answered + (answeredNow ? 0 : 1), QUESTIONS_PER_GAME)}/${QUESTIONS_PER_GAME}`}</b>
          <small>{endless(cfg.mode) ? 'Trouvés' : 'Question'}</small>
        </div>
        <div className={css.hudCell}><b>{game.streak}🔥{mult > 1 ? <i className={css.mult}> ×{mult}</i> : null}</b><small>Série</small></div>
        <div className={`${css.hudCell} ${urgent ? css.hudDanger : ''}`}><b>{timeText}</b><small>{isBlitz ? 'Reste' : 'Temps'}</small></div>
        {cfg.mode === 'survie' && (
          <div className={css.hudCell}>
            <b className={css.hearts}>{Array.from({ length: MAX_LIVES }, (_, i) => <span key={i} className={i < game.lives ? '' : css.heartOff}>❤️</span>)}</b>
            <small>Vies</small>
          </div>
        )}
      </div>

      {(isTimed || isBlitz) && <div className={`${css.timeBar} ${urgent ? css.timeUrgent : ''}`}><span style={{ width: `${barPct}%` }} /></div>}

      <div className={css.table}>
        {q.hasPhoto ? (
          <figure className={css.polaroid} key={`${q.vegetal.id}-${game.answered}`} ref={photoRef}>
            <span className={css.tape} />
            <div className={css.photoWin}>
              <div className={css.reveal} style={revealStyle}>
                <VegetalImage vegetal={q.vegetal} className={css.photo} loading="eager" />
              </div>
              {game.hinted && q.hintLetter && !answeredNow && <span className={css.hintLetter}>Commence par « {q.hintLetter} »</span>}
            </div>
            <figcaption>{q.prompt}</figcaption>
          </figure>
        ) : (
          <div key={`${q.vegetal.id}-${game.answered}`} ref={photoRef} className={css.intruder}>
            <p className={css.intruderPrompt}>{q.prompt}</p>
            <div className={css.intruderGrid}>
              {q.options.map((o, i) => {
                const isRight = o.id === q.correctId
                const cls = [css.intruderBtn, answeredNow ? (isRight ? css.optionCorrect : o.id === game.selected ? css.optionWrong : css.optionFaded) : ''].filter(Boolean).join(' ')
                return (
                  <button key={o.id} className={cls} style={{ ['--r' as string]: `${(i % 2 ? 1 : -1) * (1 + (i % 3) * 0.6)}deg` }}
                    disabled={!canPlay} onClick={() => game.answer(o.id)} aria-label={answeredNow ? o.label : `Photo ${i + 1}`}>
                    <VegetalImage vegetal={o.vegetal!} className={css.photo} loading="eager" />
                    {answeredNow && <span className={css.intruderName}>{o.label}</span>}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {q.type !== 'intruder' && (
        <div className={gridClass}>
          {q.options.map(o => {
            const gone = game.removed.includes(o.id)
            const cls = [css.option, answeredNow ? (o.id === q.correctId ? css.optionCorrect : o.id === game.selected ? css.optionWrong : css.optionFaded) : '', gone ? css.optionGone : ''].filter(Boolean).join(' ')
            return (
              <button key={o.id} className={cls} disabled={!canPlay || gone} onClick={() => game.answer(o.id)}>
                {o.emoji && <span className={css.optEmoji}>{o.emoji}</span>}{o.label}
              </button>
            )
          })}
        </div>
      )}

      {phase === 'feedback' && !isBlitz && (
        <div className={css.feedback} ref={feedbackRef}>
          <div className={`${css.banner} ${game.selected === q.correctId ? css.bannerOk : css.bannerKo}`}>
            {game.selected === q.correctId ? `✅ Bravo ! +${game.lastGain}` : game.timedOut ? '⏰ Temps écoulé !' : '❌ Raté !'}
          </div>
          <p className={css.explain}>{q.explain}</p>
          <p className={css.latin}>{q.vegetal.nomLatin}</p>
          <button className={css.primary} onClick={game.next}>{game.ending ? 'Voir les résultats →' : 'Question suivante →'}</button>
        </div>
      )}

      {!cfg.daily ? (
        <>
          <div className={css.powers}>
            {(Object.keys(POWER_INFO) as PowerId[]).map(pw => {
              const noTime = pw === 'time' && !(isTimed || isBlitz)
              const noFifty = pw === 'fifty' && (q.type === 'intruder' || game.removed.length > 0)
              const noHint = pw === 'hint' && (game.hinted || q.type === 'intruder')
              return (
                <button key={pw} className={css.power} disabled={game.powers[pw] <= 0 || !canPlay || noTime || noFifty || noHint}
                  onClick={() => game.activatePower(pw)} title={POWER_INFO[pw].desc}>
                  <span className={css.powerEmoji}>{POWER_INFO[pw].emoji}</span>
                  <span className={css.powerName}>{POWER_INFO[pw].label}</span>
                  <span className={css.powerCount}>{game.powers[pw]}</span>
                </button>
              )
            })}
          </div>
          <p className={css.tip}>Chaque pouvoir utilisé coûte 50 points.</p>
        </>
      ) : <p className={css.tip}>Défi du jour : pas de pouvoirs, un seul essai !</p>}

      {game.paused && phase !== 'over' && (
        <div className={css.overlay}>
          <div className={css.pauseCard}>
            <h2>⏸ Pause</h2>
            <button className={css.primary} onClick={game.resume}>▶ Reprendre</button>
            <button className={css.secondary} onClick={toMenu}>🎚️ Abandonner</button>
          </div>
        </div>
      )}
      <div className={css.fx} ref={fxRef} aria-hidden="true" />
    </div>
  )
}
