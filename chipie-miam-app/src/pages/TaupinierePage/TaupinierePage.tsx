import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { confetti } from '../../services/confetti'
import { haptic, type HapticKind } from '../../services/haptics'
import { playSfx, type Sfx } from '../../services/sfx'
import Strip, { type Reaction } from '../MemoryPage/Strip'
import { floatText, spark } from '../MemoryPage/fx'
import Menu, { BadgesView } from './Menu'
import Scenery from './Scenery'
import Visitor from './Visitors'
import {
  BADGES, DURATION, KINDS, MODES, POWER_IDS, POWER_INFO, RULES, ZEN_LIVES, addBadges, bestAny, completeDaily, getDaily, isMuted,
  liveStreak, loadBadges, loadBests, loadPowers, loadPrefs, multOf, nextStarAt, powerReward, recordKey, saveBest, savePowers,
  savePrefs, setMuted, starsOf, terrainOf, unlockedTerrains,
  type Badge, type Daily, type GameStats, type Kind, type PowerId, type Prefs,
} from './taupe'
import { useTaupe, type GameEvent, type RunConfig } from './useTaupe'
import css from './TaupinierePage.module.css'

type Screen = 'menu' | 'play' | 'over' | 'badges'
type Fx = 'good' | 'bad' | 'gold' | null

const GOOD_LINES = ['Miam les caresses !', 'Quel talent !', 'Doux, doux, doux…', 'Elle adore ça !']
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
const BADGE: Partial<Record<Kind, string>> = { sleep: '💤', gold: '✨', baby: '🎀', awake: '💕' }

interface Result {
  run: RunConfig
  score: number
  stats: GameStats
  stars: number
  record: boolean
  nextStar: number | null
  newTerrains: string[]
  newBadges: Badge[]
  rewards: PowerId[]
  dailyOk: boolean | null
  streak: number
}

function seasonNow(): 'printemps' | 'ete' | 'automne' | 'hiver' {
  const m = new Date().getMonth() + 1
  return m === 12 || m <= 2 ? 'hiver' : m <= 5 ? 'printemps' : m <= 8 ? 'ete' : 'automne'
}

export default function TaupinierePage() {
  const navigate = useNavigate()
  const [screen, setScreen] = useState<Screen>('menu')
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs)
  const [bests, setBests] = useState(loadBests)
  const [powers, setPowers] = useState(loadPowers)
  const [owned, setOwned] = useState(loadBadges)
  const [daily, setDaily] = useState<Daily>(getDaily)
  const [muted, setMutedState] = useState(isMuted)
  const [run, setRun] = useState<RunConfig>({ mode: 'classic', terrain: 'jardin', daily: null })
  const [result, setResult] = useState<Result | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [fx, setFx] = useState<Fx[]>(() => Array<Fx>(9).fill(null))
  const [reaction, setReaction] = useState<Reaction>({ pose: 'sit', mood: 'content', text: null, key: 0 })

  const runRef = useRef(run)
  const dailyRef = useRef(daily)
  const bestsRef = useRef(bests)
  const ownedRef = useRef(owned)
  const powersRef = useRef(powers)
  const mutedRef = useRef(muted)
  const reactTimer = useRef(0)
  const noteTimer = useRef(0)
  const cells = useRef<(HTMLElement | null)[]>([])
  const fxLayer = useRef<HTMLDivElement>(null)
  const pressed = useRef(false)
  const lastSlide = useRef(-1)
  const goodCount = useRef(0)

  useEffect(() => {
    runRef.current = run; dailyRef.current = daily; bestsRef.current = bests; ownedRef.current = owned; powersRef.current = powers
  })
  useEffect(() => { mutedRef.current = muted; setMuted(muted) }, [muted])
  useEffect(() => () => { window.clearTimeout(reactTimer.current); window.clearTimeout(noteTimer.current) }, [])

  const hour = useMemo(() => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 }, [])
  const season = useMemo(() => seasonNow(), [])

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
  const say = useCallback((t: string) => {
    window.clearTimeout(noteTimer.current)
    setNote(t)
    noteTimer.current = window.setTimeout(() => setNote(null), 3200)
  }, [])

  const center = (index: number) => {
    const r = cells.current[index]?.getBoundingClientRect()
    return r ? { x: r.left + r.width / 2, y: r.top + r.height * 0.35 } : { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  }
  const flash = useCallback((index: number, kind: Exclude<Fx, null>) => {
    setFx(prev => prev.map((f, i) => (i === index ? kind : f)))
    window.setTimeout(() => setFx(prev => prev.map((f, i) => (i === index ? null : f))), 380)
  }, [])
  const burst = (index: number, emojis: string[], text: string | null, color: string) => {
    const layer = fxLayer.current
    if (!layer) return
    const { x, y } = center(index)
    if (text) floatText(layer, text, x, y - 6, color)
    emojis.forEach((e, i) => {
      const a = (i / emojis.length) * Math.PI * 2 + Math.random()
      spark(layer, e, x, y, Math.cos(a) * 38, Math.sin(a) * 38 - 8, 14 + Math.random() * 6, 800)
    })
  }

  // ---------- Fin de partie ----------
  const finish = (score: number, stats: GameStats) => {
    const cfg = runRef.current
    const before = bestAny(bestsRef.current)
    const record = saveBest(cfg.mode, cfg.terrain, score)
    const nextBests = loadBests()
    const after = bestAny(nextBests)
    const newTerrains = unlockedTerrains(after).filter(t => !unlockedTerrains(before).includes(t)).map(t => `${t.emoji} ${t.label}`)
    const stars = starsOf(cfg.mode, score)

    let dailyOk: boolean | null = null
    let streak = liveStreak(dailyRef.current)
    if (cfg.daily && !dailyRef.current.done) {
      dailyOk = RULES[cfg.daily.rule].check(stats, score)
      if (dailyOk) {
        const d = completeDaily(dailyRef.current)
        setDaily(d)
        streak = liveStreak(d)
      }
    }

    const ctx = { stats, score, stars, mode: cfg.mode, terrains: unlockedTerrains(after).length, streak }
    const newBadges = BADGES.filter(b => ownedRef.current[b.id] === undefined && b.test(ctx))
    if (newBadges.length) { addBadges(newBadges.map(b => b.id)); setOwned(loadBadges()) }

    const rewards = powerReward(stars)
    if (rewards.length) {
      const inv = { ...powersRef.current }
      rewards.forEach(p => { inv[p] += 1 })
      setPowers(inv); savePowers(inv)
    }
    setBests(nextBests)
    setResult({ run: cfg, score, stats, stars, record, nextStar: nextStarAt(cfg.mode, score), newTerrains, newBadges, rewards, dailyOk, streak })
    setScreen('over')
    if (record || stars === 3 || dailyOk) { confetti(record && stars === 3 ? 120 : 70); sfx('chime', 'win') } else sfx('collect', 'success')
    cheer(stars >= 2 ? 'binky' : 'hop', stars >= 2 ? 'excited' : 'happy', stars >= 3 ? 'Trois étoiles !' : record ? 'Nouveau record !' : 'Bien joué !', 3000)
  }

  // ---------- Réactions aux événements du jeu ----------
  const onEvent = (e: GameEvent) => {
    switch (e.t) {
      case 'count':
        sfx('swap', 'soft')
        if (e.n === 3) cheer('sniff', 'happy', 'Prête ? Caresse-moi !', 2000)
        break
      case 'start':
        sfx('chime', 'tap')
        break
      case 'good': {
        goodCount.current += 1
        const gold = e.kind === 'gold'
        flash(e.index, gold ? 'gold' : 'good')
        burst(e.index, gold ? ['✨', '⭐', '✨', '⭐', '💛'] : e.kind === 'carrot' ? ['🥕', '✨'] : ['💕', '✨'], `+${e.pts}${e.mult > 1 ? ` x${e.mult}` : ''}`, gold ? '#ffd54a' : e.kind === 'carrot' ? '#ffa94d' : '#ffb3c8')
        if (gold) { sfx('chime', 'win'); cheer('binky', 'excited', 'Chipie dorée !!', 1600) }
        else if (e.kind === 'carrot') { sfx('collect', 'tap'); cheer('hop', 'happy', 'Croc croc !', 1200) }
        else { sfx('pop', 'tap'); if (goodCount.current % 6 === 0) cheer('hop', 'happy', pick(GOOD_LINES), 1300) }
        break
      }
      case 'bad': {
        flash(e.index, 'bad')
        burst(e.index, e.kind === 'sleep' ? ['💤', '💤'] : ['💥'], `−${e.lost}`, '#ff6b6b')
        sfx(e.kind === 'sleep' ? 'error' : 'hit', 'error')
        cheer('meh', 'neutral', e.kind === 'sleep' ? 'Chut… elle dormait !' : 'Une taupe farceuse !', 1500)
        break
      }
      case 'mult':
        sfx('chime', 'success')
        cheer('binky', 'excited', `Combo x${e.mult} !`, 1500)
        break
      case 'family':
        burst(e.index, ['👨‍👩‍👧', '💕', '✨', '💕'], `Famille réunie ! +${e.bonus}`, '#ffd54a')
        sfx('collect', 'win')
        confetti(30)
        cheer('binky', 'excited', 'Toute la famille !', 1800)
        break
      case 'heart':
        burst(e.index, ['💖', '✨'], e.life ? '+1 cœur' : '+5 s', '#ff8fb0')
        sfx('chime', 'success')
        break
      case 'power':
        if (e.which === 'hammer') { sfx('jump', 'win'); cheer('binky', 'excited', 'Pluie de caresses !', 1600) }
        else if (e.which === 'hourglass') { sfx('swap', 'tap'); cheer('sniff', 'happy', 'Tout doux, tout lent…', 1600) }
        else { sfx('chime', 'success'); cheer('hop', 'happy', 'Un peu de temps en plus !', 1500) }
        break
      case 'end':
        finish(e.score, e.stats)
        break
    }
  }

  const game = useTaupe(onEvent)

  // ---------- Actions ----------
  const changePrefs = (patch: Partial<Prefs>) => {
    const next = { ...prefs, ...patch }
    setPrefs(next); savePrefs(next); sfx('pop', 'soft')
  }
  const begin = (cfg: RunConfig) => {
    setRun(cfg)
    runRef.current = cfg
    goodCount.current = 0
    setResult(null)
    setNote(null)
    setScreen('play')
    game.start(cfg)
  }
  const goMenu = () => { game.stop(); setScreen('menu'); setNote(null); sfx('swap', 'soft') }
  const triggerPower = (p: PowerId) => {
    if (powers[p] <= 0) { sfx('error', 'error'); say('Plus de pouvoir de ce type : gagne des étoiles !'); return }
    if (!game.applyPower(p)) { sfx('error', 'error'); say('Ça ne servirait à rien maintenant 😉'); return }
    const inv = { ...powers, [p]: powers[p] - 1 }
    setPowers(inv); savePowers(inv)
  }

  // ---------- Pointeur : toucher + glisser ----------
  const hit = (e: React.PointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-hole]') as HTMLElement | null
    return el ? Number(el.dataset.hole) : -1
  }
  const onDown = (e: React.PointerEvent) => {
    e.preventDefault()
    pressed.current = true
    const i = hit(e)
    lastSlide.current = i
    if (i >= 0) game.tap(i, false)
  }
  const onMove = (e: React.PointerEvent) => {
    if (!pressed.current) return
    const i = hit(e)
    if (i >= 0 && i !== lastSlide.current) { lastSlide.current = i; game.tap(i, true) }
  }
  const onUp = () => { pressed.current = false; lastSlide.current = -1 }

  // ---------- Rendu ----------
  const mult = multOf(game.combo)
  const zen = run.mode === 'zen'
  const terrain = terrainOf(run.terrain)
  const topBar = (
    <div className={css.topBar}>
      <button className={css.back} onClick={screen === 'menu' ? () => navigate('/jeu') : goMenu}>← {screen === 'menu' ? 'Jeux' : 'Menu'}</button>
      {screen === 'play' ? (
        <>
          <span className={css.stat}>⭐ {game.score}</span>
          {zen
            ? <span className={css.stat}>{Array.from({ length: ZEN_LIVES }, (_, i) => (i < game.lives ? '❤️' : '🖤')).join('')}</span>
            : <span className={css.stat}>⏱️ {game.timeLeft}s</span>}
        </>
      ) : <span className={css.topTitle}>🕳️ Taupinière</span>}
      <span className={css.topSpace} />
      <button className={css.iconBtn} onClick={() => setMutedState(m => !m)} aria-label={muted ? 'Activer le son' : 'Couper le son'}>{muted ? '🔇' : '🔊'}</button>
    </div>
  )

  if (screen === 'badges') {
    return <div className={css.page}><BadgesView owned={owned} onBack={goMenu} /></div>
  }

  if (screen === 'menu') {
    return (
      <div className={css.page}>
        {topBar}
        <div className={css.stripWrap}><Strip reaction={reaction} compact /></div>
        {note && <div className={css.note}>{note}</div>}
        <Menu prefs={prefs} bests={bests} powers={powers} daily={daily} badgeCount={Object.keys(owned).length}
          onPrefs={changePrefs}
          onPlay={() => begin({ mode: prefs.mode, terrain: prefs.terrain, daily: null })}
          onDaily={() => begin({ mode: 'classic', terrain: daily.terrain, daily })}
          onBadges={() => { setScreen('badges'); sfx('swap', 'tap') }}
          onLocked={need => { sfx('error', 'error'); say(`🔒 Marque ${need} points pour débloquer ce terrain !`); cheer('meh', 'neutral', 'Bientôt !', 1400) }} />
      </div>
    )
  }

  if (screen === 'over' && result) {
    const r = result
    const mode = MODES.find(m => m.id === r.run.mode)
    const t = terrainOf(r.run.terrain)
    const record = bests[recordKey(r.run.mode, r.run.terrain)] ?? 0
    return (
      <div className={css.page}>
        {topBar}
        <div className={css.stripWrap}><Strip reaction={reaction} compact /></div>
        <h2 className={css.endTitle}>{r.run.mode === 'zen' ? 'Fin de la partie zen' : 'Temps écoulé !'}</h2>
        <div className={css.endStars}>
          {[1, 2, 3].map(n => <span key={n} className={n <= r.stars ? css.starOn : css.starOff} style={{ animationDelay: `${n * 0.18}s` }}>⭐</span>)}
        </div>
        <div className={css.endScore}>{r.score} <small>points</small></div>
        {r.record && <div className={css.recordBadge}>🏆 Nouveau record !</div>}
        <div className={css.endInfo}>{mode?.emoji} {mode?.label} · {t.emoji} {t.label} · Record {record}</div>
        {r.nextStar !== null && <div className={css.endInfo}>Prochaine étoile à {r.nextStar} points</div>}

        <div className={css.statsGrid}>
          <span>💕 {r.stats.caresses} caresses</span>
          <span>🥕 {r.stats.carrots} carottes</span>
          <span>✨ {r.stats.golds} dorée{r.stats.golds > 1 ? 's' : ''}</span>
          <span>👨‍👩‍👧 {r.stats.families} famille{r.stats.families > 1 ? 's' : ''}</span>
          <span>🔥 combo max : {r.stats.maxCombo}</span>
          <span>💤 {r.stats.wakeUps + r.stats.moles} erreur{r.stats.wakeUps + r.stats.moles > 1 ? 's' : ''}</span>
        </div>

        {r.run.daily && r.dailyOk !== null && (
          <div className={r.dailyOk ? css.chalWin : css.chalFail}>
            {r.dailyOk ? `🎯 Défi du jour réussi ! 🔥 ${r.streak} jour${r.streak > 1 ? 's' : ''}` : `🎯 Défi raté : il fallait « ${RULES[r.run.daily.rule].label.toLowerCase()} ». Tu peux réessayer !`}
          </div>
        )}
        {r.newTerrains.map(t2 => <div key={t2} className={css.unlock}>🔓 Nouveau terrain : {t2}</div>)}
        {r.newBadges.map(b => <div key={b.id} className={css.unlock}>{b.emoji} Badge : {b.label} !</div>)}
        {r.rewards.length > 0 && (
          <div className={css.unlock}>🎁 Gagné : {r.rewards.map(p => `${POWER_INFO[p].emoji} ${POWER_INFO[p].label}`).join(' + ')}</div>
        )}

        <div className={css.endActions}>
          <button className={css.playBtn} onClick={() => begin(r.run)}>Rejouer</button>
          <button className={css.menuBtn} onClick={goMenu}>Retour au menu</button>
        </div>
        <div className={css.fx} ref={fxLayer} aria-hidden="true" />
      </div>
    )
  }

  // Partie
  const rule = run.daily ? RULES[run.daily.rule] : null
  return (
    <div className={css.page}>
      {topBar}
      {!zen && <div className={css.timerBar}><i style={{ width: `${(game.timeLeft / DURATION) * 100}%` }} /></div>}
      <div className={css.stripWrap}><Strip reaction={reaction} combo={mult} compact /></div>
      {note && <div className={css.note}>{note}</div>}
      {rule && <div className={css.goal}>🎯 {rule.label} · {rule.progress(game.stats, game.score)}</div>}

      <div className={`${css.board} ${game.slow ? css.slowed : ''}`}
        style={{ '--dirt': terrain.dirt, '--dirt-dark': terrain.dirtDark } as React.CSSProperties}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={onUp}>
        <Scenery terrain={run.terrain} hour={hour} season={season} />
        <div className={css.grid} aria-label="Terrier">
          {game.holes.map((occ, i) => (
            <button key={i} data-hole={i} ref={el => { cells.current[i] = el }}
              className={`${css.cell} ${fx[i] === 'bad' ? css.fxBad : ''} ${fx[i] === 'good' ? css.fxGood : ''} ${fx[i] === 'gold' ? css.fxGold : ''}`}
              onClick={e => { if (e.detail === 0) game.tap(i, false) }}
              aria-label={occ ? KINDS[occ.kind].label : 'Trou vide'}>
              <span className={css.mound} />
              <span className={css.hole} />
              <span className={css.mask}>
                {occ && (
                  <span className={`${css.visitor} ${occ.kind === 'sleep' ? css.sleeping : ''} ${occ.kind === 'gold' ? css.golden : ''}`} key={occ.id}>
                    <Visitor kind={occ.kind} />
                    {BADGE[occ.kind] && <span className={css.badgeMark}>{BADGE[occ.kind]}</span>}
                  </span>
                )}
              </span>
            </button>
          ))}
        </div>
        {game.phase === 'count' && <div className={css.countdown} key={game.count}>{game.count}</div>}
        {game.slow && <div className={css.slowTag}>⏳ Ralenti</div>}
      </div>

      <div className={css.powers}>
        {POWER_IDS.map(p => (
          <button key={p} className={css.power} disabled={game.phase !== 'playing'} onClick={() => triggerPower(p)} aria-label={POWER_INFO[p].label}>
            <span className={css.powerEmoji}>{POWER_INFO[p].emoji}</span>
            <span className={css.powerCount2}>×{powers[p]}</span>
          </button>
        ))}
      </div>
      <div className={css.fx} ref={fxLayer} aria-hidden="true" />
    </div>
  )
}
