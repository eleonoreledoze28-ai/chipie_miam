import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { playSfx, type Sfx } from '../../services/sfx'
import { haptic, type HapticKind } from '../../services/haptics'
import { confetti } from '../../services/confetti'
import Strip, { type Reaction } from '../MemoryPage/Strip'
import { spark } from '../MemoryPage/fx'
import Canvas, { type CanvasHandle } from './Canvas'
import { ACCESSORIES, MODELS, defaultsOf, modelOf, paintFor, regionsOf, renderSpecDefs } from './models'
import {
  KINDS, PALETTE, THEMES, TOOLS, dayKey, deleteWork, isMuted, loadDaily, loadDraft, loadWorks, makeSpec, saveDaily,
  saveDraft, saveWork, setMuted, themeIndex, yesterdayKey,
  type Daily, type Kind, type ModelId, type Snap, type Stroke, type Tool, type Work,
} from './colorie'
import css from './ColoriePage.module.css'

const PRAISE = ['Joli !', 'Quelle couleur !', 'Magnifique !', 'J’adore !', 'Très beau !']
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
const blank = (id: ModelId): Snap => ({ fills: defaultsOf(modelOf(id)), strokes: [], acc: [] })
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
const isDone = (id: ModelId, s: Snap) => {
  const d = defaultsOf(modelOf(id))
  return regionsOf(modelOf(id)).every(r => s.fills[r.id] !== d[r.id])
}
const isBlank = (id: ModelId, s: Snap) => s.strokes.length === 0 && s.acc.length === 0 && !Object.keys(s.fills).some(k => s.fills[k] !== defaultsOf(modelOf(id))[k])

const BackIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18"><path d="M15.75 19.5 8.25 12l7.5-7.5" /></svg>
)

function Swatch({ spec }: { spec: string }) {
  const pid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const { fill, overlay } = paintFor(spec, pid)
  return (
    <svg viewBox="0 0 30 30" width="30" height="30" aria-hidden="true">
      {renderSpecDefs([spec], pid)}
      <rect width="30" height="30" rx="8" fill={fill} />
      {overlay && <rect width="30" height="30" rx="8" fill={overlay} />}
    </svg>
  )
}

// ===== Mes œuvres =====
function Works({ onOpen, onClose }: { onOpen: (w: Work) => void; onClose: () => void }) {
  const [works, setWorks] = useState<Work[]>(loadWorks)
  const [ask, setAsk] = useState<string | null>(null)
  const del = (id: string) => { deleteWork(id); setWorks(loadWorks()); setAsk(null); haptic('tap') }
  return (
    <div className={css.page}>
      <div className={css.topBar}>
        <button className={css.iconBtn} onClick={onClose} aria-label="Retour"><BackIcon /></button>
        <h1 className={css.screenTitle}>🖼️ Mes œuvres · {works.length}</h1>
        <span style={{ width: 36 }} />
      </div>
      {works.length === 0 && <p className={css.empty}>Pas encore d’œuvre. Colorie, puis touche « Enregistrer » !</p>}
      <div className={css.worksGrid}>
        {works.map(w => (
          <div key={w.id} className={css.work}>
            <button className={css.workThumb} onClick={() => onOpen(w)} aria-label={`Continuer : ${modelOf(w.model).label}`}>
              {w.thumb ? <img src={w.thumb} alt="" /> : <span>{modelOf(w.model).emoji}</span>}
            </button>
            <div className={css.workInfo}>
              <b>{modelOf(w.model).emoji} {modelOf(w.model).label}</b>
              <small>{new Date(w.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</small>
            </div>
            {ask === w.id ? (
              <div className={css.workAsk}>
                <button className={css.danger} onClick={() => del(w.id)}>Supprimer</button>
                <button className={css.ghost} onClick={() => setAsk(null)}>Non</button>
              </div>
            ) : (
              <div className={css.workAsk}>
                <button className={css.ghost} onClick={() => onOpen(w)}>✏️ Continuer</button>
                <button className={css.ghost} onClick={() => setAsk(w.id)} aria-label="Supprimer">🗑️</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

// ===== Page =====
export default function ColoriePage() {
  const navigate = useNavigate()
  const [init] = useState(loadDraft)
  const [model, setModel] = useState<ModelId>(init?.model ?? 'face')
  const [hist, setHist] = useState<{ past: Snap[]; cur: Snap; future: Snap[] }>(() => ({ past: [], cur: init?.snap ?? blank(init?.model ?? 'face'), future: [] }))
  const [workId, setWorkId] = useState<string | null>(init?.workId ?? null)
  const [tool, setTool] = useState<Tool>('fill')
  const [kind, setKind] = useState<Kind>('c')
  const [color, setColor] = useState('#ffb3c8')
  const [size, setSize] = useState(8)
  const [view, setView] = useState<'edit' | 'works'>('edit')
  const [daily, setDaily] = useState<Daily | null>(loadDaily)
  const [muted, setMutedState] = useState(isMuted)
  const [note, setNote] = useState<string | null>(null)
  const [reaction, setReaction] = useState<Reaction>({ pose: 'sit', mood: 'content', text: null, key: 0 })
  const mutedRef = useRef(muted)
  const reactTimer = useRef(0)
  const noteTimer = useRef(0)
  const celebrated = useRef(false)
  const strokeCount = useRef(0)
  const canvasRef = useRef<CanvasHandle>(null)
  const fxRef = useRef<HTMLDivElement>(null)

  useEffect(() => { mutedRef.current = muted; setMuted(muted) }, [muted])
  useEffect(() => () => { window.clearTimeout(reactTimer.current); window.clearTimeout(noteTimer.current) }, [])

  const def = modelOf(model)
  const snap = hist.cur
  const spec = makeSpec(kind, color)
  const done = isDone(model, snap)
  const theme = THEMES[themeIndex()]
  const themeMet = theme.met(snap.fills)
  const dailyDone = daily?.date === dayKey()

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

  // Brouillon : on retrouve son dessin en revenant
  useEffect(() => {
    const t = window.setTimeout(() => saveDraft({ model, snap, workId }), 400)
    return () => window.clearTimeout(t)
  }, [model, snap, workId])

  /** Applique un changement à l'état le plus récent (null = rien à changer) */
  const apply = useCallback((change: (s: Snap) => Snap | null) => {
    setHist(h => {
      const next = change(h.cur)
      return next ? { past: [...h.past.slice(-59), h.cur], cur: next, future: [] } : h
    })
  }, [])
  const undo = () => {
    if (!hist.past.length) return
    sfx('swap', 'soft'); cheer('meh', 'neutral', 'On annule !', 1000)
    setHist(h => ({ past: h.past.slice(0, -1), cur: h.past[h.past.length - 1], future: [h.cur, ...h.future] }))
  }
  const redo = () => {
    if (!hist.future.length) return
    sfx('swap', 'soft')
    setHist(h => ({ past: [...h.past, h.cur], cur: h.future[0], future: h.future.slice(1) }))
  }

  // Chef-d'œuvre : toutes les zones colorées
  useEffect(() => {
    if (!done || celebrated.current) return
    celebrated.current = true
    const t = window.setTimeout(() => {
      confetti(70)
      sfx('chime', 'win')
      cheer('binky', 'excited', 'Chef-d’œuvre !', 2200)
    }, 0)
    return () => window.clearTimeout(t)
  }, [done, cheer, sfx])

  const onFill = (id: string, x: number, y: number) => {
    apply(c => (c.fills[id] === spec ? null : { ...c, fills: { ...c.fills, [id]: spec } }))
    sfx('pop', 'soft')
    const layer = fxRef.current
    if (layer) for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + Math.random()
      spark(layer, i % 2 ? '✨' : '⭐', x, y, Math.cos(a) * 34, Math.sin(a) * 34, 12 + Math.random() * 6, 700)
    }
    if (Math.random() < 0.4) cheer('hop', 'happy', pick(PRAISE), 1200)
  }
  const onStroke = (s: Stroke) => {
    const kept = { ...s, p: s.p.length > 3000 ? s.p.filter((_, i) => i % 4 < 2) : s.p }
    apply(c => ({ ...c, strokes: [...c.strokes, kept] }))
    sfx('brush', 'soft')
    strokeCount.current += 1
    if (strokeCount.current % 4 === 0) cheer('sniff', 'happy', pick(PRAISE), 1200)
  }
  const toggleAcc = (id: string) => {
    const slot = ACCESSORIES.find(a => a.id === id)!.slot
    const on = snap.acc.includes(id)
    const rest = snap.acc.filter(x => ACCESSORIES.find(a => a.id === x)!.slot !== slot)
    apply(c => ({ ...c, acc: on ? rest : [...rest, id] }))
    sfx('swap', 'tap')
    if (!on) cheer('binky', 'excited', 'Trop chic !', 1500)
  }

  const saveCurrent = useCallback(async (silent: boolean, m: ModelId, s: Snap, id: string | null) => {
    const thumb = (await canvasRef.current?.thumb()) ?? ''
    const wid = id ?? uid()
    const ok = saveWork({ id: wid, model: m, date: Date.now(), thumb, snap: s })
    if (!ok && !silent) say('Stockage plein : supprime une ancienne œuvre.')
    return ok ? wid : null
  }, [say])

  const save = async () => {
    const wid = await saveCurrent(false, model, snap, workId)
    if (!wid) { sfx('error', 'error'); return }
    setWorkId(wid)
    sfx('chime', 'success')
    cheer('binky', 'excited', 'Enregistré !', 1800)
    if (themeMet && !dailyDone) {
      const prev = loadDaily()
      const d: Daily = { date: dayKey(), theme: themeIndex(), streak: prev && prev.date === yesterdayKey() ? prev.streak + 1 : 1 }
      saveDaily(d); setDaily(d)
      confetti(80); sfx('collect', 'win')
      say(`🎯 Défi du jour relevé !${d.streak > 1 ? ` Série de ${d.streak} jours 🔥` : ''}`)
    } else say('✔ Ajouté à « Mes œuvres »')
  }

  const switchModel = async (id: ModelId) => {
    if (id === model) return
    if (!isBlank(model, snap)) {
      const wid = await saveCurrent(true, model, snap, workId)
      if (wid) say('Dessin précédent gardé dans « Mes œuvres »')
    }
    setModel(id)
    setHist({ past: [], cur: blank(id), future: [] })
    setWorkId(null)
    celebrated.current = false
    sfx('swap', 'tap')
    cheer('sniff', 'happy', 'Nouveau dessin !', 1400)
  }

  const reset = () => {
    apply(() => blank(model))
    celebrated.current = false
    sfx('swap', 'tap')
    cheer('sniff', 'neutral', 'On repart de zéro !', 1400)
  }

  const open = (w: Work) => {
    setModel(w.model)
    setHist({ past: [], cur: w.snap, future: [] })
    setWorkId(w.id)
    celebrated.current = isDone(w.model, w.snap)
    setView('edit')
    sfx('swap', 'tap')
    cheer('hop', 'happy', 'On continue !', 1400)
  }

  if (view === 'works') return <Works onOpen={open} onClose={() => setView('edit')} />

  const freehand = tool !== 'fill'
  return (
    <div className={css.page}>
      <div className={css.topBar}>
        <button className={css.iconBtn} onClick={() => navigate('/jeu')} aria-label="Retour"><BackIcon /></button>
        <h1 className={css.screenTitle}>🎨 Colorie Chipie</h1>
        <div className={css.topBtns}>
          <button className={css.iconBtn} onClick={() => setMutedState(m => !m)} aria-label={muted ? 'Activer le son' : 'Couper le son'}>{muted ? '🔇' : '🔊'}</button>
          <button className={css.iconBtn} onClick={() => setView('works')} aria-label="Mes œuvres">🖼️</button>
        </div>
      </div>

      <Strip reaction={reaction} compact />

      <div className={css.models}>
        {MODELS.map(m => (
          <button key={m.id} className={`${css.modelBtn} ${m.id === model ? css.modelOn : ''}`} onClick={() => void switchModel(m.id)}>
            <span className={css.modelEmoji}>{m.emoji}</span><span>{m.label}</span>
          </button>
        ))}
      </div>

      {done && <div className={css.badge}>✨ Chef-d’œuvre terminé !</div>}
      <Canvas ref={canvasRef} model={def} snap={snap} tool={tool} color={color} size={size} onFill={onFill} onStroke={onStroke} />
      {note && <div className={css.note}>{note}</div>}

      <div className={css.tools}>
        {TOOLS.map(t => (
          <button key={t.id} className={`${css.toolBtn} ${tool === t.id ? css.toolOn : ''}`} onClick={() => { setTool(t.id); sfx('pop', 'soft') }} aria-label={t.label}>
            <span className={css.toolEmoji}>{t.emoji}</span><span className={css.toolName}>{t.label}</span>
          </button>
        ))}
        <button className={css.histBtn} onClick={undo} disabled={!hist.past.length} aria-label="Annuler">↩️</button>
        <button className={css.histBtn} onClick={redo} disabled={!hist.future.length} aria-label="Refaire">↪️</button>
      </div>

      {freehand && (
        <label className={css.sizeRow}>
          <span>Taille</span>
          <input type="range" min="2" max="30" value={size} onChange={e => setSize(Number(e.target.value))} />
          <i className={css.sizeDot} style={{ width: Math.max(6, size), height: Math.max(6, size), background: tool === 'eraser' ? '#999' : color }} />
        </label>
      )}

      <div className={css.palette}>
        {PALETTE.map(c => (
          <button key={c} className={`${css.swatch} ${color === c ? css.swatchOn : ''}`} style={{ background: c }} onClick={() => { setColor(c); sfx('pop', 'soft') }} aria-label={`Couleur ${c}`} />
        ))}
        <label className={`${css.swatch} ${css.custom}`} aria-label="Choisir une autre couleur">
          <input type="color" value={color} onChange={e => setColor(e.target.value)} />
        </label>
      </div>

      {tool === 'fill' && (
        <div className={css.kinds}>
          {KINDS.map(k => (
            <button key={k.id} className={`${css.kindBtn} ${kind === k.id ? css.kindOn : ''}`} onClick={() => { setKind(k.id); sfx('pop', 'soft') }} aria-label={k.label}>
              <Swatch spec={makeSpec(k.id, color)} /><span>{k.label}</span>
            </button>
          ))}
        </div>
      )}

      {def.dressable && (
        <>
          <h2 className={css.sectionTitle}>Habille Chipie</h2>
          <div className={css.accRow}>
            {ACCESSORIES.map(a => (
              <button key={a.id} className={`${css.accBtn} ${snap.acc.includes(a.id) ? css.accOn : ''}`} onClick={() => toggleAcc(a.id)}>
                <span className={css.accEmoji}>{a.emoji}</span><span>{a.label}</span>
              </button>
            ))}
          </div>
        </>
      )}

      <div className={`${css.daily} ${dailyDone ? css.dailyDone : ''}`}>
        <span className={css.dailyEmoji}>{theme.emoji}</span>
        <span className={css.dailyInfo}>
          <b>Défi du jour : {theme.text}</b>
          <small>{dailyDone ? `Relevé ✔${daily && daily.streak > 1 ? ` · série de ${daily.streak} jours 🔥` : ''}` : themeMet ? 'Réussi ! Enregistre pour valider.' : 'Colorie puis enregistre ton dessin.'}</small>
        </span>
        <span className={css.dailyMark}>{dailyDone ? '✅' : themeMet ? '🎉' : '○'}</span>
      </div>

      <div className={css.actions}>
        <button className={css.primary} onClick={() => void save()}>💾 Enregistrer</button>
        <button className={css.secondary} onClick={reset}>🔄 Recommencer</button>
      </div>
      <div className={css.fx} ref={fxRef} aria-hidden="true" />
    </div>
  )
}
