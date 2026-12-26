import { useEffect, useMemo, useRef, type Ref } from 'react'
import Scene from '../TamagotchiPage/Scene'
import Bunny, { type BunnyMood } from '../TamagotchiPage/Bunny'
import type { Act } from '../TamagotchiPage/life'
import type { Season } from '../TamagotchiPage/tamagotchiData'
import css from './MemoryPage.module.css'

export interface Reaction { pose: Act; mood: BunnyMood; text: string | null; key: number }

function seasonNow(): Season {
  const m = new Date().getMonth() + 1
  return m === 12 || m <= 2 ? 'hiver' : m <= 5 ? 'printemps' : m <= 8 ? 'ete' : 'automne'
}

function equippedAccessory(): string | null {
  try {
    const raw = localStorage.getItem('chipie_tamagotchi_v2')
    return raw ? ((JSON.parse(raw) as { equippedAccessory?: string | null }).equippedAccessory ?? null) : null
  } catch { return null }
}

interface Props {
  reaction: Reaction
  combo?: number
  /** pour que les cartes puissent faire voler des étincelles vers elle */
  bunnyRef?: Ref<HTMLDivElement>
  tall?: boolean
  compact?: boolean
}

/** Bandeau de jardin avec Chipie qui regarde (et commente) la partie. */
export default function Strip({ reaction, combo = 0, bunnyRef, tall, compact }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const season = useMemo(() => seasonNow(), [])
  const accessory = useMemo(() => equippedAccessory(), [])
  const hour = useMemo(() => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 }, [])

  // Les yeux suivent le doigt
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const svg = svgRef.current
      if (!svg) return
      const r = svg.getBoundingClientRect()
      const dx = (e.clientX - (r.left + r.width * 0.78)) / 130
      const dy = (e.clientY - (r.top + r.height * 0.38)) / 130
      svg.style.setProperty('--lx', String(Math.max(-1, Math.min(1, dx))))
      svg.style.setProperty('--ly', String(Math.max(-1, Math.min(1, dy))))
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])

  return (
    <div className={`${css.strip} ${tall ? css.stripTall : ''} ${compact ? css.stripCompact : ''}`}>
      <Scene hour={hour} season={season} weather="soleil" background={null} decorations={[]} bowl={0.6} hay={0.5}>
        <div className={css.stripLayer}>
          <div className={css.stripBunny} ref={bunnyRef}>
            <Bunny ref={svgRef} pose={reaction.pose} mood={reaction.mood} accessory={accessory} />
          </div>
          {reaction.text && <div className={css.stripBubble} key={reaction.key}>{reaction.text}</div>}
          {combo >= 2 && <div className={css.comboBadge} key={combo}>🔥 x{Math.min(combo, 5)}</div>}
        </div>
      </Scene>
    </div>
  )
}
