import type { GuideMode } from './dessin'
import { VIEW_H, VIEW_W, type Lesson } from './lessons'
import css from './DessinPage.module.css'

interface GuideProps {
  lesson: Lesson
  step: number
  mode: GuideMode
  /** montre le guide un instant, même en mode « sans guide » */
  peek: boolean
  grid: boolean
  replay: number
}

const GRID = Array.from({ length: 9 }, (_, i) => (i + 1) * 20)

/** Guide du dessin : tracés déjà faits, tracé à faire (animé) et grille d'aide. */
export function Guide({ lesson, step, mode, peek, grid, replay }: GuideProps) {
  const shown = mode !== 'none' || peek
  // En mode « estompé », le guide perd de sa force à chaque étape
  const strength = mode === 'fade' && !peek ? 1 - 0.7 * (step / Math.max(1, lesson.steps.length - 1)) : 1

  return (
    <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className={css.guideSvg} aria-hidden="true">
      {grid && (
        <g className={css.grid}>
          {GRID.map(n => (
            <g key={n}>
              <line x1={n} y1={0} x2={n} y2={VIEW_H} />
              <line x1={0} y1={n} x2={VIEW_W} y2={n} />
            </g>
          ))}
          <line x1={100} y1={0} x2={100} y2={VIEW_H} className={css.gridMid} />
        </g>
      )}
      {shown && lesson.steps.map((s, i) => {
        if (i > step) return null
        const active = i === step
        return (
          <g key={`${i}-${active ? replay : 0}`} opacity={(active ? 0.9 : 0.32) * strength}>
            {s.paths.map((d, j) => (
              <g key={j}>
                <path d={d} pathLength={1} fill="none" strokeWidth={active ? 3 : 1.6} strokeLinecap="round" strokeLinejoin="round"
                  stroke={active ? '#e8963a' : '#4cd964'} className={active ? css.guideDraw : undefined} />
                {active && (
                  <circle r={5} fill="#e8963a" className={css.pencil}>
                    <animateMotion dur="3s" repeatCount="indefinite" path={d} keyPoints="0;1;1" keyTimes="0;0.55;1" calcMode="linear" />
                  </circle>
                )}
              </g>
            ))}
          </g>
        )
      })}
    </svg>
  )
}

/** Petit aperçu d'une leçon pour le menu */
export function LessonThumb({ lesson }: { lesson: Lesson }) {
  return (
    <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className={css.thumbSvg} aria-hidden="true">
      {lesson.steps.flatMap(s => s.paths).map((d, i) => (
        <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  )
}
