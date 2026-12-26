import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { confetti } from '../../services/confetti'
import { haptic, type HapticKind } from '../../services/haptics'
import { playSfx, type Sfx } from '../../services/sfx'
import Strip, { type Reaction } from '../MemoryPage/Strip'
import { spark } from '../MemoryPage/fx'
import { Guide } from './Guide'
import Menu from './Menu'
import Works from './Works'
import {
  PALETTE, RAINBOW, allDone, checkDaily, completeDaily, deleteWork, fmtDate, fmtTime, getDaily, isMuted, isUnlocked,
  lessonCount, loadBest, loadDone, loadPrefs, loadWorks, markDone, saveBest, savePrefs, saveWork, setMuted,
  type Daily, type GuideMode, type Prefs, type Work,
} from './dessin'
import { colorFn, floodFill } from './floodfill'
import { LESSONS, lessonOf, type Lesson } from './lessons'
import css from './DessinPage.module.css'

const W = 300
const H = 405
const PAPER = '#fffaf0'
const UNDO_MAX = 25

type Screen = 'menu' | 'draw' | 'color' | 'end' | 'works'
type Tool = 'draw' | 'erase'

const PRAISE = ['Super !', 'Bien joué !', 'Quel talent !', 'Continue comme ça !', 'Magnifique !', 'Bravo !']
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

interface Result {
  img: string
  lesson: Lesson
  date: string
  time: number
  record: boolean
  chalOk: boolean | null
  chalMsg: string | null
  saved: boolean
  grand: boolean
  next: string | null
}

export default function DessinPage() {
  const navigate = useNavigate()
  const [screen, setScreen] = useState<Screen>('menu')
  const [done, setDone] = useState(loadDone)
  const [daily, setDaily] = useState<Daily>(getDaily)
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs)
  const [best, setBest] = useState(loadBest)
  const [works, setWorks] = useState<Work[]>(loadWorks)
  const [lessonId, setLessonId] = useState(LESSONS[0].id)
  const [step, setStep] = useState(0)
  const [mode, setMode] = useState<GuideMode>('full')
  const [challenge, setChallenge] = useState<Daily | null>(null)
  const [tool, setTool] = useState<Tool>('draw')
  const [color, setColor] = useState(PALETTE[0])
  const [peek, setPeek] = useState(false)
  const [replay, setReplay] = useState(0)
  const [undoN, setUndoN] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [muted, setMutedState] = useState(isMuted)
  const [note, setNote] = useState<string | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [reaction, setReaction] = useState<Reaction>({ pose: 'sit', mood: 'content', text: null, key: 0 })

  const linesRef = useRef<HTMLCanvasElement>(null)
  const fillsRef = useRef<HTMLCanvasElement>(null)
  const fxRef = useRef<HTMLDivElement>(null)
  const lastPos = useRef<{ x: number; y: number } | null>(null)
  const undoLines = useRef<ImageData[]>([])
  const undoFills = useRef<ImageData[]>([])
  const usedColors = useRef(new Set<string>())
  const fillCount = useRef(0)
  const strokeCount = useRef(0)
  const startAt = useRef(0)
  const drawSec = useRef(0)
  const mutedRef = useRef(muted)
  const reactTimer = useRef(0)
  const noteTimer = useRef(0)

  const lesson = lessonOf(lessonId) ?? LESSONS[0]
  const cur = lesson.steps[step]

  useEffect(() => { mutedRef.current = muted; setMuted(muted) }, [muted])
  useEffect(() => () => { window.clearTimeout(reactTimer.current); window.clearTimeout(noteTimer.current) }, [])

  // Chrono (affiché seulement si demandé)
  const studio = screen === 'draw' || screen === 'color'
  useEffect(() => {
    if (!studio || !prefs.chrono) return
    const id = window.setInterval(() => setElapsed(Math.floor((Date.now() - startAt.current) / 1000)), 1000)
    return () => window.clearInterval(id)
  }, [studio, prefs.chrono])

  const sfx = useCallback((k: Sfx, h?: HapticKind) => {
    if (mutedRef.current) return
    playSfx(k)
    if (h) haptic(h)
  }, [])
  const cheer = useCallback((pose: Reaction['pose'], mood: Reaction['mood'], text: string | null, ms = 1600) => {
    window.clearTimeout(reactTimer.current)
    setReaction(r => ({ pose, mood, text, key: r.key + 1 }))
    reactTimer.current = window.setTimeout(() => setReaction(r => ({ pose: 'sit', mood: 'content', text: null, key: r.key + 1 })), ms)
  }, [])
  const say = useCallback((t: string) => {
    window.clearTimeout(noteTimer.current)
    setNote(t)
    noteTimer.current = window.setTimeout(() => setNote(null), 3200)
  }, [])

  const sparks = (x: number, y: number, n = 6) => {
    const layer = fxRef.current
    if (!layer) return
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random()
      spark(layer, i % 2 ? '✨' : '⭐', x, y, Math.cos(a) * 36, Math.sin(a) * 36, 12 + Math.random() * 6, 750)
    }
  }

  const changePrefs = (patch: Partial<Prefs>) => {
    const next = { ...prefs, ...patch }
    setPrefs(next)
    savePrefs(next)
    sfx('pop', 'soft')
  }

  // ---------- Démarrage d'un dessin ----------
  const start = (id: string, chal: Daily | null) => {
    const l = lessonOf(id) ?? LESSONS[0]
    setLessonId(id)
    setStep(0)
    setMode(chal ? chal.mode : prefs.mode)
    setChallenge(chal)
    setTool('draw')
    setColor(PALETTE[0])
    setPeek(false)
    setReplay(0)
    setElapsed(0)
    setUndoN(0)
    setResult(null)
    undoLines.current = []
    undoFills.current = []
    usedColors.current = new Set()
    fillCount.current = 0
    strokeCount.current = 0
    startAt.current = Date.now()
    drawSec.current = 0
    setScreen('draw')
    sfx('pop', 'tap')
    cheer('sniff', 'happy', `On commence par : ${l.steps[0].label.toLowerCase()} !`, 2600)
  }

  const goMenu = () => { setScreen('menu'); setNote(null); sfx('swap', 'soft') }

  // ---------- Dessin à main levée ----------
  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = linesRef.current!
    const r = c.getBoundingClientRect()
    return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) }
  }

  const pushUndo = (stack: React.RefObject<ImageData[]>, canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d')!
    stack.current.push(ctx.getImageData(0, 0, W, H))
    if (stack.current.length > UNDO_MAX) stack.current.shift()
    setUndoN(stack.current.length)
  }

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault()
    const canvas = linesRef.current!
    const p = pos(e)

    if (screen === 'color') {
      const fills = fillsRef.current!
      const lines = canvas.getContext('2d')!.getImageData(0, 0, W, H)
      const fctx = fills.getContext('2d')!
      const before = fctx.getImageData(0, 0, W, H)
      const target = fctx.getImageData(0, 0, W, H)
      const n = floodFill(lines, target, Math.round(p.x), Math.round(p.y), colorFn(color, H))
      if (!n) { sfx('error', 'error'); say('Touche l’intérieur d’une forme 😉'); return }
      undoFills.current.push(before)
      if (undoFills.current.length > UNDO_MAX) undoFills.current.shift()
      setUndoN(undoFills.current.length)
      fctx.putImageData(target, 0, 0)
      fillCount.current += 1
      usedColors.current.add(color)
      sfx('pop', 'soft')
      sparks(e.clientX, e.clientY, 5)
      if (fillCount.current % 4 === 0) cheer('hop', 'happy', pick(PRAISE), 1300)
      return
    }

    e.currentTarget.setPointerCapture(e.pointerId)
    pushUndo(undoLines, canvas)
    const ctx = canvas.getContext('2d')!
    lastPos.current = p
    if (tool === 'erase') {
      ctx.globalCompositeOperation = 'destination-out'
      ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, Math.PI * 2); ctx.fill()
    } else {
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = color
      ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill()
      usedColors.current.add(color)
    }
  }

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (screen !== 'draw' || !lastPos.current) return
    e.preventDefault()
    const ctx = linesRef.current!.getContext('2d')!
    const p = pos(e)
    if (tool === 'erase') {
      ctx.globalCompositeOperation = 'destination-out'
      ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, Math.PI * 2); ctx.fill()
    } else {
      ctx.globalCompositeOperation = 'source-over'
      ctx.beginPath()
      ctx.moveTo(lastPos.current.x, lastPos.current.y)
      ctx.lineTo(p.x, p.y)
      ctx.strokeStyle = color; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      ctx.stroke()
    }
    lastPos.current = p
  }

  const onUp = () => {
    if (!lastPos.current) return
    lastPos.current = null
    strokeCount.current += 1
    if (tool === 'draw') sfx('brush', 'soft')
    if (strokeCount.current % 6 === 0) cheer('sniff', 'happy', pick(PRAISE), 1300)
  }

  const undo = () => {
    const stack = screen === 'color' ? undoFills : undoLines
    const canvas = screen === 'color' ? fillsRef.current : linesRef.current
    const snap = stack.current.pop()
    if (!snap || !canvas) return
    canvas.getContext('2d')!.putImageData(snap, 0, 0)
    setUndoN(stack.current.length)
    sfx('swap', 'soft')
    cheer('meh', 'neutral', 'On annule !', 1000)
  }

  const clearLines = () => {
    const canvas = linesRef.current!
    pushUndo(undoLines, canvas)
    canvas.getContext('2d')!.clearRect(0, 0, W, H)
    sfx('swap', 'tap')
    cheer('sniff', 'neutral', 'On efface tout, on recommence !', 1500)
  }

  const togglePeek = () => {
    if (challenge?.mode === 'none') { say('Pas de triche : c’est un défi sans guide 😉'); sfx('error', 'error'); return }
    setPeek(p => !p)
    sfx('pop', 'soft')
    if (!peek && mode === 'none') cheer('meh', 'neutral', 'Juste un petit coup d’œil !', 1500)
  }

  // ---------- Étapes ----------
  const next = (e: React.MouseEvent) => {
    sparks(e.clientX, e.clientY, 6)
    if (step < lesson.steps.length - 1) {
      setStep(step + 1)
      setReplay(0)
      setPeek(false)
      sfx('chime', 'success')
      cheer('hop', 'happy', pick(PRAISE), 1400)
      return
    }
    drawSec.current = Math.round((Date.now() - startAt.current) / 1000)
    setUndoN(undoFills.current.length)
    setTool('draw')
    setColor(PALETTE[2])
    setScreen('color')
    sfx('collect', 'win')
    cheer('binky', 'excited', 'Bravo ! Maintenant, colorie-le !', 2800)
  }

  // ---------- Fin du dessin ----------
  const compose = () => {
    const out = document.createElement('canvas')
    out.width = W; out.height = H
    const c = out.getContext('2d')!
    c.fillStyle = PAPER
    c.fillRect(0, 0, W, H)
    c.drawImage(fillsRef.current!, 0, 0)
    c.drawImage(linesRef.current!, 0, 0)
    return out.toDataURL('image/jpeg', 0.82)
  }

  const finish = () => {
    const img = compose()
    const date = new Date().toISOString()
    const doneNow = markDone(lesson.id)
    const wasAll = allDone(done)
    const record = saveBest(lesson.id, drawSec.current)

    let chalOk: boolean | null = null
    let chalMsg: string | null = null
    if (challenge && !daily.done && challenge.lesson === lesson.id) {
      const miss = checkDaily(challenge, { colors: usedColors.current.size, fills: fillCount.current, drawSec: drawSec.current })
      chalOk = miss === null
      chalMsg = miss
      if (chalOk) setDaily(completeDaily(daily))
    }

    const work: Work = { id: `${Date.now()}`, lesson: lesson.id, date, img, mode, challenge: chalOk === true }
    const saved = saveWork(work)
    setWorks(loadWorks())
    setDone(doneNow)
    setBest(loadBest())

    const nextLesson = LESSONS.find(l => l.id !== lesson.id && !doneNow.includes(l.id) && isUnlocked(l.id, doneNow))
    setResult({
      img, lesson, date, time: drawSec.current, record, chalOk, chalMsg, saved,
      grand: allDone(doneNow) && !wasAll, next: nextLesson?.id ?? null,
    })
    setScreen('end')
    confetti(chalOk ? 110 : 70)
    sfx('chime', 'win')
    cheer('binky', 'excited', chalOk ? 'Défi relevé !' : 'Diplôme obtenu !', 3000)
  }

  // ---------- Rendu ----------
  const top = (
    <div className={css.topBar}>
      <button className={css.back} onClick={studio ? goMenu : () => navigate('/jeu')}>← {studio ? 'Menu' : 'Retour'}</button>
      {studio && <span className={css.stepCount}>{screen === 'draw' ? `Étape ${step + 1} / ${lesson.steps.length}` : '🎨 Coloriage'}</span>}
      {studio && prefs.chrono && <span className={css.timer}>⏱️ {fmtTime(elapsed)}</span>}
      <span className={css.topSpace} />
      {screen === 'menu' && (
        <button className={css.iconBtn} onClick={() => { setScreen('works'); sfx('swap', 'tap') }} aria-label="Mes dessins">🖼️<b>{works.length}</b></button>
      )}
      <button className={css.iconBtn} onClick={() => setMutedState(m => !m)} aria-label={muted ? 'Activer le son' : 'Couper le son'}>{muted ? '🔇' : '🔊'}</button>
    </div>
  )

  if (screen === 'works') {
    return (
      <div className={css.page}>
        <Works works={works} onBack={goMenu} onNew={goMenu}
          onDelete={id => { deleteWork(id); setWorks(loadWorks()); sfx('swap', 'tap') }} />
      </div>
    )
  }

  if (screen === 'menu') {
    return (
      <div className={css.page}>
        {top}
        <div className={css.stripWrap}><Strip reaction={reaction} compact /></div>
        {note && <div className={css.note}>{note}</div>}
        <Menu done={done} daily={daily} prefs={prefs} best={best} onPrefs={changePrefs}
          onStart={id => start(id, null)}
          onChallenge={() => start(daily.lesson, daily)}
          onLocked={need => { sfx('error', 'error'); say(`🔒 ${lessonCount(need)} pour débloquer celui-là !`); cheer('meh', 'neutral', 'Bientôt !', 1400) }} />
        <div className={css.fx} ref={fxRef} aria-hidden="true" />
      </div>
    )
  }

  if (screen === 'end' && result) {
    const l = result.lesson
    return (
      <div className={css.page}>
        {top}
        <div className={css.stripWrap}><Strip reaction={reaction} compact /></div>
        <h2 className={css.endTitle}>{result.chalOk ? '🎯 Défi relevé !' : '🌟 Bravo, tu as dessiné !'}</h2>
        <img className={css.finalImg} src={result.img} alt={`Mon dessin : ${l.title}`} />
        {result.chalOk === false && result.chalMsg && <div className={css.chalFail}>🎯 Défi du jour : {result.chalMsg} Tu peux réessayer !</div>}
        {result.chalOk && <div className={css.chalWin}>✅ Défi du jour réussi · 🔥 {daily.streak} jour{daily.streak > 1 ? 's' : ''}</div>}
        <div className={css.diploma}>
          <div className={css.diplomaSeal}>🎓</div>
          <div className={css.diplomaTitle}>Diplôme de dessinateur</div>
          <div className={css.diplomaText}>Ce diplôme est décerné pour avoir dessiné</div>
          <div className={css.diplomaLesson}>{l.emoji} {l.title}</div>
          <div className={css.diplomaStars}>{'⭐'.repeat(l.level)}</div>
          <div className={css.diplomaSign}>Chipie, professeure · {fmtDate(result.date)}</div>
        </div>
        {result.grand && <div className={css.grand}>🏆 Tu as appris tous les dessins : grand diplôme d’artiste !</div>}
        {prefs.chrono && (
          <div className={css.timeLine}>⏱️ Dessin en {fmtTime(result.time)}{result.record ? ' · 🏅 nouveau record !' : ''}</div>
        )}
        <div className={css.saveLine}>{result.saved ? '🖼️ Ajouté à « Mes dessins »' : '⚠️ Plus de place pour enregistrer ce dessin'}</div>
        <div className={css.endActions}>
          {result.next && <button className={css.playBtn} onClick={() => start(result.next!, null)}>Dessin suivant : {lessonOf(result.next)?.emoji} →</button>}
          <button className={result.next ? css.menuBtn : css.playBtn} onClick={() => start(l.id, null)}>Recommencer</button>
          <button className={css.menuBtn} onClick={() => { setScreen('works'); sfx('swap', 'tap') }}>🖼️ Mes dessins</button>
          <button className={css.menuBtn} onClick={goMenu}>Retour au menu</button>
        </div>
        <div className={css.fx} ref={fxRef} aria-hidden="true" />
      </div>
    )
  }

  // Atelier : dessin puis coloriage (mêmes canvas)
  const isColor = screen === 'color'
  const isLast = step === lesson.steps.length - 1
  return (
    <div className={css.page}>
      {top}
      <div className={css.stripWrap}><Strip reaction={reaction} compact /></div>
      {note && <div className={css.note}>{note}</div>}
      <div className={css.progressWrap}>
        <div className={css.progressBar} style={{ width: `${isColor ? 100 : ((step + 1) / lesson.steps.length) * 100}%` }} />
      </div>

      <div className={css.drawingArea}>
        <canvas ref={fillsRef} width={W} height={H} className={css.layer} />
        {!isColor && <Guide lesson={lesson} step={step} mode={mode} peek={peek} grid={prefs.grid} replay={replay} />}
        <canvas
          ref={linesRef} width={W} height={H}
          className={`${css.layer} ${css.drawCanvas} ${isColor ? css.fillCursor : ''}`}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        />
      </div>

      {isColor ? (
        <div className={css.stepInfo}>
          <span className={css.stepEmoji}>🎨</span>
          <div>
            <div className={css.stepLabel}>Colorie ton dessin</div>
            <div className={css.stepDesc}>Touche l’intérieur d’une forme pour la remplir</div>
          </div>
        </div>
      ) : (
        <div className={css.stepInfo}>
          <span className={css.stepEmoji}>{cur.emoji}</span>
          <div className={css.stepText}>
            <div className={css.stepLabel}>{cur.label}</div>
            <div className={css.stepDesc}>{cur.desc}</div>
          </div>
          {mode !== 'none' && (
            <button className={css.replayBtn} onClick={() => { setReplay(r => r + 1); sfx('swap', 'soft') }} aria-label="Revoir le tracé">▶ Revoir</button>
          )}
        </div>
      )}

      <div className={css.toolRow}>
        {!isColor && (
          <>
            <button className={`${css.toolBtn} ${tool === 'draw' ? css.toolActive : ''}`} onClick={() => { setTool('draw'); sfx('pop', 'soft') }} aria-label="Crayon">✏️</button>
            <button className={`${css.toolBtn} ${tool === 'erase' ? css.toolActive : ''}`} onClick={() => { setTool('erase'); sfx('pop', 'soft') }} aria-label="Gomme">🧹</button>
          </>
        )}
        <button className={css.toolBtn} onClick={undo} disabled={undoN === 0} aria-label="Annuler">↩️</button>
        {!isColor && <button className={css.toolBtn} onClick={clearLines} aria-label="Tout effacer">🗑️</button>}
        {!isColor && (
          <button className={`${css.toolBtn} ${peek || mode === 'full' ? css.toolActive : ''}`} onClick={togglePeek} disabled={mode === 'full'} aria-label="Voir le guide">👁️</button>
        )}
        {!isColor && (
          <button className={`${css.toolBtn} ${prefs.grid ? css.toolActive : ''}`} onClick={() => changePrefs({ grid: !prefs.grid })} aria-label="Grille d’aide">📐</button>
        )}
      </div>

      <div className={css.palette}>
        {PALETTE.map(p => (
          <button key={p} className={`${css.swatch} ${color === p && (isColor || tool === 'draw') ? css.swatchActive : ''}`} style={{ background: p }}
            onClick={() => { setColor(p); setTool('draw'); sfx('pop', 'soft') }} aria-label={`Couleur ${p}`} />
        ))}
        {isColor && (
          <button className={`${css.swatch} ${css.rainbow} ${color === RAINBOW ? css.swatchActive : ''}`}
            onClick={() => { setColor(RAINBOW); sfx('pop', 'soft') }} aria-label="Arc-en-ciel" />
        )}
        <label className={`${css.swatch} ${css.custom}`} aria-label="Autre couleur">
          🎨
          <input type="color" value={color.startsWith('#') ? color : '#ff7aa8'} onChange={e => { setColor(e.target.value); setTool('draw') }} />
        </label>
      </div>

      {isColor
        ? <button className={css.nextBtn} onClick={finish}>✅ J’ai fini !</button>
        : <button className={css.nextBtn} onClick={next}>{isLast ? '🎨 Passer au coloriage' : 'Étape suivante →'}</button>}
      <div className={css.fx} ref={fxRef} aria-hidden="true" />
    </div>
  )
}
