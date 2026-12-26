import { LessonThumb } from './Guide'
import {
  GUIDE_MODES, allDone, fmtTime, isUnlocked, liveStreak, lessonCount, ruleLabel, type Daily, type GuideMode, type Prefs,
} from './dessin'
import { LESSONS, lessonOf } from './lessons'
import css from './DessinPage.module.css'

interface Props {
  done: string[]
  daily: Daily
  prefs: Prefs
  best: Record<string, number>
  onPrefs: (patch: Partial<Prefs>) => void
  onStart: (lessonId: string) => void
  onChallenge: () => void
  onLocked: (need: number) => void
}

/** Écran d'accueil : défi du jour, réglages et choix de la leçon. */
export default function Menu({ done, daily, prefs, best, onPrefs, onStart, onChallenge, onLocked }: Props) {
  const lesson = lessonOf(daily.lesson)
  const streak = liveStreak(daily)
  const modeLabel = GUIDE_MODES.find(m => m.id === daily.mode)

  return (
    <>
      {lesson && (
        <div className={`${css.daily} ${daily.done ? css.dailyDone : ''}`}>
          <div className={css.dailyHead}>
            <span>📅 Défi du jour</span>
            {streak > 0 && <span className={css.streak}>🔥 {streak} jour{streak > 1 ? 's' : ''}</span>}
          </div>
          <div className={css.dailyBody}>
            <div className={css.dailyThumb}><LessonThumb lesson={lesson} /></div>
            <div className={css.dailyText}>
              <strong>{lesson.title}</strong>
              <span>{modeLabel?.emoji} {modeLabel?.label}, {ruleLabel(daily)}</span>
            </div>
            {daily.done
              ? <span className={css.stamp}>✅ Réussi</span>
              : <button className={css.dailyBtn} onClick={onChallenge}>Relever</button>}
          </div>
        </div>
      )}

      {allDone(done) && <div className={css.grand}>🎓 Tu as appris tous les dessins : grande artiste !</div>}

      <div className={css.sectionTitle}>Comment veux-tu dessiner ?</div>
      <div className={css.modes}>
        {GUIDE_MODES.map(m => (
          <button key={m.id} className={`${css.modeBtn} ${prefs.mode === m.id ? css.modeOn : ''}`} onClick={() => onPrefs({ mode: m.id as GuideMode })}>
            <span className={css.modeEmoji}>{m.emoji}</span>
            <span className={css.modeLabel}>{m.label}</span>
            <span className={css.modeDesc}>{m.desc}</span>
          </button>
        ))}
      </div>
      <div className={css.toggles}>
        <button className={`${css.toggle} ${prefs.grid ? css.toggleOn : ''}`} onClick={() => onPrefs({ grid: !prefs.grid })}>📐 Grille d’aide</button>
        <button className={`${css.toggle} ${prefs.chrono ? css.toggleOn : ''}`} onClick={() => onPrefs({ chrono: !prefs.chrono })}>⏱️ Chrono</button>
      </div>

      <div className={css.sectionTitle}>Choisis un dessin <span className={css.count}>{done.length}/{LESSONS.length}</span></div>
      <div className={css.lessons}>
        {LESSONS.map(l => {
          const open = isUnlocked(l.id, done)
          const ok = done.includes(l.id)
          return (
            <button key={l.id} className={`${css.lesson} ${open ? '' : css.locked} ${ok ? css.lessonDone : ''}`}
              onClick={() => (open ? onStart(l.id) : onLocked(l.need))}>
              <div className={css.lessonThumb}><LessonThumb lesson={l} /></div>
              <div className={css.lessonTitle}>{l.emoji} {l.title}</div>
              <div className={css.lessonMeta}>
                <span>{'⭐'.repeat(l.level)}</span>
                <span>{l.steps.length} étapes</span>
              </div>
              {!open && <div className={css.lock}>🔒 {lessonCount(l.need)}</div>}
              {ok && <div className={css.check}>✓{best[l.id] !== undefined && prefs.chrono ? ` ${fmtTime(best[l.id])}` : ''}</div>}
            </button>
          )
        })}
      </div>
    </>
  )
}
