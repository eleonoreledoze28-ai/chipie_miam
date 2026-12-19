import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CATEGORIES, type Vegetal } from '../../data/vegetaux'
import VegetalImage from '../../components/VegetalImage/VegetalImage'
import { playSfx, type Sfx } from '../../services/sfx'
import { haptic, type HapticKind } from '../../services/haptics'
import { confetti } from '../../services/confetti'
import Strip, { type Reaction } from './Strip'
import { useMemoryGame, type GameEvent, type Outcome } from './useMemoryGame'
import {
  DAILY_CFG, LEVELS, LEVEL_IDS, MODES, POOL_SIZE, POWER_INFO, dayKey, isMuted, loadDaily, loadGames,
  loadPowers, loadRecords, loadSeen, recordKey, setMuted, type Card, type Level, type Mode, type PowerId,
} from './memory'
import css from './MemoryPage.module.css'

const CHEER = ['Bravo !', 'Super !', 'Bien vu !', 'Quelle mémoire !', 'Miam, une paire !', 'Excellent !']
const OOPS = ['Oups…', 'Pas tout à fait…', 'Presque !', 'Retiens bien !']
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const catOf = (v: Vegetal) => CATEGORIES.find(c => c.id === v.categorie)

// ===== Effets (en dehors de React : étincelles, textes, vol vers la collection) =====
function spark(layer: HTMLElement, emoji: string, x: number, y: number, dx: number, dy: number, size = 16, ms = 900) {
  const el = document.createElement('span')
  el.textContent = emoji
  el.style.cssText = `position:fixed;left:${x}px;top:${y}px;font-size:${size}px;pointer-events:none;will-change:transform,opacity`
  layer.appendChild(el)
  el.animate(
    [
      { transform: 'translate(-50%,-50%) scale(0.4)', opacity: 0 },
      { transform: `translate(calc(-50% + ${dx * 0.5}px),calc(-50% + ${dy * 0.5}px)) scale(1.2)`, opacity: 1, offset: 0.35 },
      { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(0.6)`, opacity: 0 },
    ],
    { duration: ms, easing: 'ease-out' },
  ).onfinish = () => el.remove()
}

function floatText(layer: HTMLElement, text: string, x: number, y: number, color: string) {
  const el = document.createElement('span')
  el.textContent = text
  el.style.cssText = `position:fixed;left:${x}px;top:${y}px;font:900 1.15rem system-ui,sans-serif;color:${color};` +
    'text-shadow:0 2px 0 rgba(0,0,0,.5),0 0 12px rgba(255,220,100,.8);pointer-events:none;transform:translate(-50%,-50%)'
  layer.appendChild(el)
  el.animate(
    [{ transform: 'translate(-50%,-30%) scale(0.5)', opacity: 0 }, { transform: 'translate(-50%,-90%) scale(1.15)', opacity: 1, offset: 0.25 }, { transform: 'translate(-50%,-190%) scale(1)', opacity: 0 }],
    { duration: 1100, easing: 'ease-out' },
  ).onfinish = () => el.remove()
}

function flyBadge(layer: HTMLElement, emoji: string, from: DOMRect, to: DOMRect, done: () => void) {
  const el = document.createElement('span')
  el.textContent = emoji
  const sx = from.left + from.width / 2, sy = from.top + from.height / 2
  const ex = to.left + to.width / 2, ey = to.top + to.height / 2
  el.style.cssText = `position:fixed;left:0;top:0;font-size:26px;pointer-events:none;filter:drop-shadow(0 0 8px gold);will-change:transform`
  layer.appendChild(el)
  const midX = (sx + ex) / 2 + (sx < ex ? -30 : 30)
  const midY = Math.min(sy, ey) - 50
  el.animate(
    [
      { transform: `translate(${sx}px,${sy}px) translate(-50%,-50%) scale(0.6)` },
      { transform: `translate(${midX}px,${midY}px) translate(-50%,-50%) scale(1.5)`, offset: 0.45 },
      { transform: `translate(${ex}px,${ey}px) translate(-50%,-50%) scale(0.7)` },
    ],
    { duration: 780, easing: 'cubic-bezier(.4,0,.3,1)' },
  ).onfinish = () => { el.remove(); done() }
}

// ===== Dos de carte =====
function CardBack() {
  return (
    <svg viewBox="0 0 100 112" className={css.backSvg} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="100" height="112" fill="#1f6b52" />
      {Array.from({ length: 9 }, (_, r) => Array.from({ length: 8 }, (_, c) => (
        <path key={`${r}-${c}`} d={`M${c * 14 + (r % 2) * 7} ${r * 14 + 7} l5 -5 l5 5 l-5 5 Z`} fill="#2a8667" opacity="0.7" />
      )))}
      <rect x="5" y="5" width="90" height="102" rx="9" fill="none" stroke="#f1c75a" strokeWidth="2.4" />
      <rect x="10" y="10" width="80" height="92" rx="6" fill="none" stroke="#f1c75a" strokeWidth="0.9" opacity="0.7" />
      <circle cx="50" cy="56" r="25" fill="#164f3c" stroke="#f1c75a" strokeWidth="2" />
      {/* tête de lapin */}
      <ellipse cx="42" cy="38" rx="4.2" ry="12" fill="#f4e7cf" transform="rotate(-8 42 38)" />
      <ellipse cx="58" cy="38" rx="4.2" ry="12" fill="#f4e7cf" transform="rotate(8 58 38)" />
      <ellipse cx="42" cy="39" rx="1.9" ry="8.5" fill="#eba3ab" transform="rotate(-8 42 39)" />
      <ellipse cx="58" cy="39" rx="1.9" ry="8.5" fill="#eba3ab" transform="rotate(8 58 39)" />
      <ellipse cx="50" cy="58" rx="14" ry="12.5" fill="#f4e7cf" />
      <circle cx="44.5" cy="56" r="1.9" fill="#2b1d14" /><circle cx="55.5" cy="56" r="1.9" fill="#2b1d14" />
      <ellipse cx="50" cy="61" rx="2.2" ry="1.6" fill="#eba3ab" />
      <path d="M50 62.5 v2.5 M50 65 q-3 2 -5.5 0.5 M50 65 q3 2 5.5 0.5" stroke="#6b4a32" strokeWidth="1" fill="none" strokeLinecap="round" />
      {[[14, 14], [86, 14], [14, 98], [86, 98]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.6" fill="#f1c75a" />)}
    </svg>
  )
}

// ===== Une carte =====
interface CardProps {
  card: Card
  vegetal: Vegetal
  index: number
  up: boolean
  matched: boolean
  wrong: boolean
  glow: boolean
  mystery: boolean
  nameFs: string
  onClick: () => void
  setRef: (el: HTMLButtonElement | null) => void
}

function CardView({ card, vegetal, index, up, matched, wrong, glow, mystery, nameFs, onClick, setRef }: CardProps) {
  const cat = catOf(vegetal)
  return (
    <button
      ref={setRef}
      type="button"
      className={[css.card, up || matched ? css.up : '', matched ? css.matched : '', wrong ? css.wrong : '', glow ? css.glow : ''].filter(Boolean).join(' ')}
      style={{ ['--i' as string]: index }}
      onClick={onClick}
      aria-label={up || matched ? (card.kind === 'name' ? vegetal.nom : `Photo : ${vegetal.nom}`) : 'Carte cachée'}
    >
      <span className={css.inner}>
        <span className={`${css.face} ${css.back}`}><CardBack /></span>
        <span className={`${css.face} ${css.front} ${card.kind === 'image' ? css.frontImg : css.frontName}`}>
          {card.kind === 'image' ? (
            <VegetalImage vegetal={vegetal} className={`${css.cardImg} ${mystery && !matched ? css.silhouette : ''}`} />
          ) : (
            <>
              <span className={css.catEmoji}>{cat?.emoji}</span>
              <span className={css.cardName} style={{ fontSize: nameFs }}>{vegetal.nom}</span>
            </>
          )}
        </span>
      </span>
    </button>
  )
}

// ===== Compteur qui monte =====
function CountUp({ to, ms = 1100 }: { to: number; ms?: number }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    let raf = 0
    const t0 = performance.now()
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms)
      setV(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [to, ms])
  return <>{v}</>
}

const BackIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18"><path d="M15.75 19.5 8.25 12l7.5-7.5" /></svg>
)

// ===== Menu =====
function Menu({ onStart, onBack, reaction }: { onStart: (mode: Mode, level: Level, daily: boolean) => void; onBack: () => void; reaction: Reaction }) {
  const [mode, setMode] = useState<Mode>('classic')
  const [records] = useState(loadRecords)
  const [daily] = useState(loadDaily)
  const [seen] = useState(() => loadSeen().size)
  const [games] = useState(loadGames)
  const [powers] = useState(loadPowers)
  const playedToday = daily?.date === dayKey()
  const cur = MODES.find(m => m.id === mode)!

  return (
    <div className={css.page}>
      <div className={css.topBar}>
        <button className={css.iconBtn} onClick={onBack} aria-label="Retour"><BackIcon /></button>
        <h1 className={css.screenTitle}>🧠 Memory</h1>
        <span style={{ width: 36 }} />
      </div>
      <Strip reaction={reaction} />

      <button className={css.dailyCard} disabled={playedToday} onClick={() => onStart('classic', 'normal', true)}>
        <span className={css.dailyEmoji}>📅</span>
        <span className={css.dailyInfo}>
          <b>Défi du jour</b>
          <small>{playedToday
            ? daily!.score > 0 ? `Fait ! ${daily!.score} pts ${'⭐'.repeat(daily!.stars)} — reviens demain` : 'Raté aujourd’hui… reviens demain'
            : `${DAILY_CFG.pairs} paires, le même plateau pour tous, un seul essai${daily && daily.streak > 0 ? ` · série de ${daily.streak} 🔥` : ''}`}</small>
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
              <span className={css.levelInfo}>
                <b>{cfg.label}</b>
                <small>{cfg.pairs} paires</small>
              </span>
              <span className={css.levelRec}>
                {rec ? <><b>🏆 {rec.score}</b><small>{'⭐'.repeat(rec.stars)} · {fmt(rec.time)}</small></> : <small>Pas encore joué</small>}
              </span>
            </button>
          )
        })}
      </div>

      <div className={css.statsRow}>
        <span className={css.statChip}>🥕 {seen}/{POOL_SIZE} découverts</span>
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

// ===== Fin =====
function End({ out, level, mode, reaction, onAgain, onMenu, onBack }: {
  out: Outcome; level: string; mode: string; reaction: Reaction; onAgain: () => void; onMenu: () => void; onBack: () => void
}) {
  const title = out.win ? (out.stars === 3 ? 'Mémoire exceptionnelle !' : 'Bravo !') : out.reason === 'time' ? 'Temps écoulé !' : 'Plus de cœurs…'
  const rewardList = (Object.keys(out.reward) as PowerId[]).filter(p => (out.reward[p] ?? 0) > 0)
  return (
    <div className={css.page}>
      <div className={css.topBar}>
        <button className={css.iconBtn} onClick={onBack} aria-label="Retour"><BackIcon /></button>
        <h1 className={css.screenTitle}>{mode} · {level}</h1>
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
          <div><span>Paires trouvées</span><b>{out.pairScore}</b></div>
          {out.win && <div><span>Rapidité</span><b>+{out.speedBonus}</b></div>}
          {out.penalty > 0 && <div><span>Pouvoirs utilisés</span><b>−{out.penalty}</b></div>}
          <div><span>Meilleur combo</span><b>x{out.bestCombo}</b></div>
          <div><span>Coups · temps</span><b>{out.moves} · {fmt(out.time)}</b></div>
        </div>
        {(rewardList.length > 0 || out.newSeen > 0 || (out.daily && out.streak > 1)) && (
          <div className={css.rewards}>
            {rewardList.map(p => <span key={p} className={css.reward}>{POWER_INFO[p].emoji} +{out.reward[p]} {POWER_INFO[p].label}</span>)}
            {out.newSeen > 0 && <span className={css.reward}>🥕 {out.newSeen} nouveau{out.newSeen > 1 ? 'x' : ''} légume{out.newSeen > 1 ? 's' : ''} découvert{out.newSeen > 1 ? 's' : ''}</span>}
            {out.daily && out.streak > 1 && <span className={css.reward}>🔥 Série de {out.streak} jours</span>}
          </div>
        )}
        <p className={css.endMsg}>🐰 {out.win ? (out.stars === 3 ? 'Chipie est impressionnée !' : out.stars === 2 ? 'Chipie est fière de toi !' : 'Continue, Chipie croit en toi !') : 'Pas grave, on réessaie ?'}</p>
        {!out.daily && <button className={css.primary} onClick={onAgain}>🔄 Rejouer</button>}
        <button className={css.secondary} onClick={onMenu}>🎚️ Changer de mode</button>
        <button className={css.link} onClick={onBack}>Retour aux jeux</button>
      </div>
    </div>
  )
}

// ===== Page =====
export default function MemoryPage() {
  const navigate = useNavigate()
  const [muted, setMutedState] = useState(isMuted)
  const mutedRef = useRef(muted)
  useEffect(() => { mutedRef.current = muted; setMuted(muted) }, [muted])
  const [reaction, setReaction] = useState<Reaction>({ pose: 'sit', mood: 'content', text: null, key: 0 })
  const reactTimer = useRef(0)
  const fxRef = useRef<HTMLDivElement>(null)
  const cardEls = useRef<Record<string, HTMLButtonElement | null>>({})
  const slotEls = useRef<(HTMLSpanElement | null)[]>([])
  const [flown, setFlown] = useState(0)
  const [lastEnd, setLastEnd] = useState<Reaction | null>(null)
  const vegRef = useRef<Map<string, Vegetal>>(new Map())
  const comboRef = useRef(0)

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
    if (e.type === 'flip') { sfx('pop', 'soft'); return }
    if (e.type === 'power') { sfx('collect', 'tap'); cheer('sniff', 'excited', e.power === 'freeze' ? 'Brrr, le temps gèle !' : 'Regarde bien !', 1800); return }
    if (e.type === 'match') {
      comboRef.current = e.combo
      sfx(e.combo >= 3 ? 'collect' : 'chime', e.combo >= 3 ? 'success' : 'tap')
      const a = cardEls.current[e.ids[0]]?.getBoundingClientRect()
      const b = cardEls.current[e.ids[1]]?.getBoundingClientRect()
      if (layer && a && b) {
        const mx = (a.left + a.width / 2 + b.left + b.width / 2) / 2
        const my = (a.top + a.height / 2 + b.top + b.height / 2) / 2
        floatText(layer, `+${e.gain}`, mx, my, e.combo >= 3 ? '#ffd23f' : '#fff6c9')
        for (const r of [a, b]) {
          const cx = r.left + r.width / 2, cy = r.top + r.height / 2
          for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2 + Math.random()
            spark(layer, i % 2 ? '✨' : '⭐', cx, cy, Math.cos(ang) * 46, Math.sin(ang) * 46, 14 + Math.random() * 8)
          }
        }
        const slot = slotEls.current[e.slot]
        const veg = vegRef.current.get(e.vegetalId)
        if (slot && veg) flyBadge(layer, catOf(veg)?.emoji ?? '⭐', a, slot.getBoundingClientRect(), () => setFlown(n => Math.max(n, e.slot + 1)))
        else setFlown(n => Math.max(n, e.slot + 1))
      } else setFlown(n => Math.max(n, e.slot + 1))
      if (e.combo >= 3) cheer('binky', 'excited', `Combo x${Math.min(5, e.combo)} !`, 1300)
      else cheer('hop', 'happy', e.combo === 2 ? 'Deux de suite !' : pick(CHEER), 1200)
      return
    }
    if (e.type === 'miss') {
      comboRef.current = 0
      sfx(e.lifeLost ? 'hit' : 'error', 'error')
      cheer('meh', 'sad', e.lifeLost ? 'Aïe, un cœur de moins !' : pick(OOPS), 1400)
      return
    }
    if (e.type === 'end') {
      const o = e.outcome
      if (o.win) {
        confetti(o.stars === 3 ? 90 : 55)
        sfx('chime', 'win')
        window.setTimeout(() => sfx('collect'), 220)
        window.setTimeout(() => sfx('chime'), 460)
        setLastEnd({ pose: 'binky', mood: 'excited', text: o.stars === 3 ? 'Parfait !' : 'Bravo !', key: Date.now() })
      } else {
        sfx('hit', 'error')
        setLastEnd({ pose: 'meh', mood: 'sad', text: 'On réessaie ?', key: Date.now() })
      }
    }
  }, [cheer, sfx])

  const game = useMemoryGame(onEvent)
  const { cfg, deck, vegetals, flipped, revealed, matched, wrong, phase, outcome } = game

  // table de correspondance pour retrouver un légume par son identifiant
  useEffect(() => { vegRef.current = new Map(vegetals.map(v => [v.id, v])) }, [vegetals])

  const start = useCallback((mode: Mode, level: Level, daily: boolean) => {
    setFlown(0); setLastEnd(null); comboRef.current = 0
    cardEls.current = {}
    game.start(mode, level, daily)
    cheer('sniff', 'happy', daily ? 'Le défi du jour !' : 'C’est parti !', 1500)
  }, [game, cheer])

  const toMenu = useCallback(() => { game.quit(); setLastEnd(null) }, [game])
  const back = useCallback(() => { game.quit(); navigate('/jeu') }, [game, navigate])

  const vegOf = (id: string) => vegetals.find(v => v.id === id)!

  // ----- Menu
  if (!cfg) return <Menu onStart={start} onBack={() => navigate('/jeu')} reaction={reaction} />

  const level = cfg.daily ? DAILY_CFG : LEVELS[cfg.level]
  const modeInfo = cfg.daily ? { label: 'Défi du jour', emoji: '📅' } : MODES.find(m => m.id === cfg.mode)!
  const subtitle = cfg.daily ? '8 paires' : level.label

  // ----- Fin
  if (outcome) {
    return (
      <>
        <End out={outcome} level={subtitle} mode={modeInfo.label} reaction={lastEnd ?? reaction}
          onAgain={() => start(cfg.mode, cfg.level, false)} onMenu={toMenu} onBack={back} />
        <div className={css.fx} ref={fxRef} aria-hidden="true" />
      </>
    )
  }

  // ----- Partie
  const nameFs = level.cols >= 6 ? '0.5rem' : level.cols >= 5 ? '0.56rem' : '0.7rem'
  const mystery = cfg.mode === 'mystery'
  const left = cfg.mode === 'timeattack'
  const found = matched.length / 2
  const slotVegs = Array.from({ length: level.pairs }, (_, i) => {
    const c = deck.find(d => d.id === matched[i * 2])
    return c ? vegOf(c.vegetalId) : null
  })

  return (
    <div className={css.page}>
      <div className={css.topBar}>
        <button className={css.iconBtn} onClick={back} aria-label="Quitter"><BackIcon /></button>
        <h1 className={css.screenTitle}>{modeInfo.emoji} {modeInfo.label} · {subtitle}</h1>
        <div className={css.topBtns}>
          <button className={css.iconBtn} onClick={() => setMutedState(m => !m)} aria-label={muted ? 'Activer le son' : 'Couper le son'}>{muted ? '🔇' : '🔊'}</button>
          <button className={css.iconBtn} onClick={game.pause} aria-label="Pause">⏸</button>
        </div>
      </div>

      <Strip reaction={reaction} combo={game.combo} />

      <div className={css.hud}>
        <div className={css.hudCell}><b>{game.score}</b><small>Score</small></div>
        <div className={css.hudCell}><b>{found}/{level.pairs}</b><small>Paires</small></div>
        <div className={css.hudCell}><b>{game.moves}</b><small>Coups</small></div>
        <div className={`${css.hudCell} ${left && game.timeLeft <= 10 ? css.hudDanger : ''} ${game.frozen ? css.hudFrozen : ''}`}>
          <b>{game.frozen ? '🧊 ' : ''}{left ? fmt(game.timeLeft) : fmt(game.elapsed)}</b>
          <small>{left ? 'Reste' : 'Temps'}</small>
        </div>
        {cfg.mode === 'lives' && (
          <div className={css.hudCell}>
            <b className={css.hearts}>{Array.from({ length: game.maxLives }, (_, i) => <span key={i} className={i < game.lives ? '' : css.heartOff}>❤️</span>)}</b>
            <small>Vies</small>
          </div>
        )}
      </div>

      <div className={css.tray} aria-label="Collection">
        {slotVegs.map((v, i) => (
          <span key={i} className={`${css.slot} ${v && i < flown ? css.slotOn : ''}`} ref={el => { slotEls.current[i] = el }}>
            {v && i < flown ? <VegetalImage vegetal={v} className={css.slotImg} /> : '?'}
          </span>
        ))}
      </div>

      <div className={css.table}>
        {phase === 'flashing' && (
          <button className={css.flashBanner} onClick={game.skipFlash}>
            <span>⚡ Mémorise !</span>
            <span className={css.flashBar}><span style={{ width: `${game.flashLeft * 100}%` }} /></span>
          </button>
        )}
        <div className={css.grid} style={{ gridTemplateColumns: `repeat(${level.cols}, 1fr)`, ['--ar' as string]: level.ratio }}>
          {deck.map((card, i) => (
            <CardView
              key={card.id}
              card={card}
              vegetal={vegOf(card.vegetalId)}
              index={i}
              up={flipped.includes(card.id) || revealed.includes(card.id)}
              matched={matched.includes(card.id)}
              wrong={wrong.includes(card.id)}
              glow={revealed.includes(card.id) && phase === 'playing'}
              mystery={mystery}
              nameFs={nameFs}
              onClick={() => game.click(card.id)}
              setRef={el => { cardEls.current[card.id] = el }}
            />
          ))}
        </div>
      </div>

      {!cfg.daily ? (
        <div className={css.powers}>
          {(Object.keys(POWER_INFO) as PowerId[]).map(p => (
            <button key={p} className={css.power} disabled={game.powers[p] <= 0 || phase !== 'playing' || game.paused}
              onClick={() => game.activatePower(p)} title={POWER_INFO[p].desc}>
              <span className={css.powerEmoji}>{POWER_INFO[p].emoji}</span>
              <span className={css.powerName}>{POWER_INFO[p].label}</span>
              <span className={css.powerCount}>{game.powers[p]}</span>
            </button>
          ))}
        </div>
      ) : <p className={css.tip}>Défi du jour : pas de pouvoirs, un seul essai !</p>}
      {!cfg.daily && <p className={css.tip}>Chaque pouvoir utilisé coûte 50 points.</p>}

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
