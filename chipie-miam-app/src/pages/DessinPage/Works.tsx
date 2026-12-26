import { useState } from 'react'
import { fmtDate, type Work } from './dessin'
import { lessonOf } from './lessons'
import css from './DessinPage.module.css'

interface Props {
  works: Work[]
  onBack: () => void
  onDelete: (id: string) => void
  onNew: () => void
}

/** Galerie « Mes dessins » avec comparaison avant / maintenant. */
export default function Works({ works, onBack, onDelete, onNew }: Props) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [compare, setCompare] = useState(false)

  const sel = works.find(w => w.id === openId) ?? null
  const first = sel ? [...works].reverse().find(w => w.lesson === sel.lesson) : undefined
  const canCompare = !!sel && !!first && first.id !== sel.id

  const close = () => { setOpenId(null); setConfirm(false); setCompare(false) }

  if (sel) {
    const l = lessonOf(sel.lesson)
    return (
      <>
        <div className={css.topBar}>
          <button className={css.back} onClick={close}>← Mes dessins</button>
        </div>
        <div className={css.detailTitle}>{l?.emoji} {l?.title}</div>
        {compare && first ? (
          <div className={css.compare}>
            <figure><img src={first.img} alt="Mon premier dessin" /><figcaption>Mon premier<br />{fmtDate(first.date)}</figcaption></figure>
            <figure><img src={sel.img} alt="Ce dessin" /><figcaption>Celui-ci<br />{fmtDate(sel.date)}</figcaption></figure>
          </div>
        ) : (
          <img className={css.detailImg} src={sel.img} alt={`Mon dessin : ${l?.title ?? ''}`} />
        )}
        {!compare && (
          <div className={css.detailMeta}>
            {fmtDate(sel.date)}{sel.challenge ? ' · 🎯 défi du jour' : ''}
          </div>
        )}
        <div className={css.endActions}>
          {canCompare && (
            <button className={css.playBtn} onClick={() => setCompare(c => !c)}>{compare ? 'Voir seul' : '🔍 Comparer avec mon premier'}</button>
          )}
          {confirm
            ? <button className={css.dangerBtn} onClick={() => { onDelete(sel.id); close() }}>Oui, supprimer</button>
            : <button className={css.menuBtn} onClick={() => setConfirm(true)}>🗑️ Supprimer</button>}
        </div>
      </>
    )
  }

  return (
    <>
      <div className={css.topBar}>
        <button className={css.back} onClick={onBack}>← Retour</button>
        <span className={css.stepCount}>🖼️ Mes dessins · {works.length}</span>
      </div>
      {works.length === 0 ? (
        <div className={css.empty}>
          <p>Tu n’as pas encore de dessin enregistré.</p>
          <button className={css.playBtn} onClick={onNew}>Dessiner !</button>
        </div>
      ) : (
        <div className={css.worksGrid}>
          {works.map(w => {
            const l = lessonOf(w.lesson)
            return (
              <button key={w.id} className={css.work} onClick={() => setOpenId(w.id)}>
                <img src={w.img} alt={l?.title ?? 'Dessin'} loading="lazy" />
                <span>{l?.emoji} {fmtDate(w.date)}</span>
              </button>
            )
          })}
        </div>
      )}
    </>
  )
}
