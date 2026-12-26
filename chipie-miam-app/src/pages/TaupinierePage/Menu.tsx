import Visitor from './Visitors'
import {
  BADGES, KINDS, KIND_ORDER, MODES, POWER_IDS, POWER_INFO, RULES, TERRAINS, bestAny, liveStreak, recordKey, starsOf, terrainOf,
  type Daily, type Mode, type Powers, type Prefs, type TerrainId,
} from './taupe'
import css from './TaupinierePage.module.css'

interface MenuProps {
  prefs: Prefs
  bests: Record<string, number>
  powers: Powers
  daily: Daily
  badgeCount: number
  onPrefs: (patch: Partial<Prefs>) => void
  onPlay: () => void
  onDaily: () => void
  onBadges: () => void
  onLocked: (need: number) => void
}

const stars = (n: number) => '⭐'.repeat(n) + '☆'.repeat(3 - n)

export default function Menu({ prefs, bests, powers, daily, badgeCount, onPrefs, onPlay, onDaily, onBadges, onLocked }: MenuProps) {
  const top = bestAny(bests)
  const best = bests[recordKey(prefs.mode, prefs.terrain)] ?? 0
  const streak = liveStreak(daily)
  const dt = terrainOf(daily.terrain)

  return (
    <>
      <div className={`${css.daily} ${daily.done ? css.dailyDone : ''}`}>
        <div className={css.dailyHead}>
          <span>📅 Défi du jour</span>
          {streak > 0 && <span className={css.streak}>🔥 {streak} jour{streak > 1 ? 's' : ''}</span>}
        </div>
        <div className={css.dailyBody}>
          <span className={css.dailyEmoji}>{dt.emoji}</span>
          <div className={css.dailyText}>
            <strong>{RULES[daily.rule].label}</strong>
            <span>Terrain : {dt.label} · mode Classique</span>
          </div>
          {daily.done ? <span className={css.stamp}>✅ Réussi</span> : <button className={css.dailyBtn} onClick={onDaily}>Relever</button>}
        </div>
      </div>

      <div className={css.sectionTitle}>Mode de jeu</div>
      <div className={css.modes}>
        {MODES.map(m => (
          <button key={m.id} className={`${css.modeBtn} ${prefs.mode === m.id ? css.modeOn : ''}`} onClick={() => onPrefs({ mode: m.id as Mode })}>
            <span className={css.modeEmoji}>{m.emoji}</span>
            <span className={css.modeLabel}>{m.label}</span>
            <span className={css.modeDesc}>{m.desc}</span>
          </button>
        ))}
      </div>

      <div className={css.sectionTitle}>Terrain</div>
      <div className={css.terrains}>
        {TERRAINS.map(t => {
          const open = top >= t.unlock
          const b = bests[recordKey(prefs.mode, t.id)] ?? 0
          return (
            <button key={t.id} className={`${css.terrain} ${css['t_' + t.id]} ${prefs.terrain === t.id ? css.terrainOn : ''} ${open ? '' : css.terrainLocked}`}
              onClick={() => (open ? onPrefs({ terrain: t.id as TerrainId }) : onLocked(t.unlock))}>
              <span className={css.terrainEmoji}>{t.emoji}</span>
              <span className={css.terrainName}>{t.label}</span>
              <span className={css.terrainDesc}>{open ? t.desc : `🔒 ${t.unlock} pts`}</span>
              {open && b > 0 && <span className={css.terrainStars}>{stars(starsOf(prefs.mode, b))}</span>}
            </button>
          )
        })}
      </div>

      <button className={css.playBtn} onClick={onPlay}>Jouer 🐰</button>
      <div className={css.bestLine}>🏆 Record : {best} {best > 0 && <span>{stars(starsOf(prefs.mode, best))}</span>}</div>

      <div className={css.sectionTitle}>Mes pouvoirs</div>
      <div className={css.powerInv}>
        {POWER_IDS.map(p => (
          <div key={p} className={css.powerChip}>
            <span className={css.powerEmoji}>{POWER_INFO[p].emoji}</span>
            <span className={css.powerName}>{POWER_INFO[p].label}</span>
            <span className={css.powerDesc}>{POWER_INFO[p].desc}</span>
            <b className={css.powerCount}>×{powers[p]}</b>
          </div>
        ))}
      </div>
      <div className={css.hint}>Tu en gagnes en terminant une partie avec des étoiles.</div>

      <div className={css.sectionTitle}>Qui sort du terrier ?</div>
      <div className={css.legend}>
        {KIND_ORDER.map(k => (
          <div key={k} className={css.legendItem}>
            <div className={css.legendArt}><Visitor kind={k} /></div>
            <span className={css.legendName}>{KINDS[k].label}</span>
            <span className={KINDS[k].good ? css.legendGood : css.legendBad}>{KINDS[k].desc}</span>
          </div>
        ))}
      </div>
      <div className={css.hint}>Enchaîne les caresses pour monter le multiplicateur jusqu’à x5. Glisse le doigt pour caresser plusieurs trous d’un coup : une famille réunie rapporte un bonus !</div>

      <button className={css.menuBtn} onClick={onBadges}>🏅 Mes badges · {badgeCount}/{BADGES.length}</button>
    </>
  )
}

export function BadgesView({ owned, onBack }: { owned: Record<string, string>; onBack: () => void }) {
  return (
    <>
      <div className={css.topBar}>
        <button className={css.back} onClick={onBack}>← Retour</button>
        <span className={css.topTitle}>🏅 Mes badges · {Object.keys(owned).length}/{BADGES.length}</span>
      </div>
      <div className={css.badges}>
        {BADGES.map(b => {
          const got = owned[b.id] !== undefined
          return (
            <div key={b.id} className={`${css.badge} ${got ? css.badgeOn : ''}`}>
              <span className={css.badgeEmoji}>{got ? b.emoji : '🔒'}</span>
              <span className={css.badgeLabel}>{b.label}</span>
              <span className={css.badgeDesc}>{b.desc}</span>
            </div>
          )
        })}
      </div>
    </>
  )
}
