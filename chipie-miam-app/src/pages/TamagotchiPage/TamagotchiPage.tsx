import { useState, useEffect, useCallback, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { VEGETAUX, CATEGORIES, type Vegetal } from '../../data/vegetaux'
import Stage, { type StageHandle, type GameKind, type DragKind } from './Stage'
import type { BunnyMood } from './Bunny'
import { QUIRKS, greeting, rollPersonality, type QuirkId } from './life'
import { isBedtime, sceneWeatherFromKind, type SceneWeather } from './skyLight'
import {
  SEASONS, WEATHER_INFO, ACHIEVEMENTS, SHOP_ITEMS, RANDOM_EVENTS,
  getLevel, getMood, getSeason, getWeather, pickDailyQuests,
  type AchievementCheckState,
} from './tamagotchiData'
import { useWeather } from '../../services/weather'
import { playSfx } from '../../services/sfx'
import { haptic } from '../../services/haptics'
import { confetti } from '../../services/confetti'
import styles from './TamagotchiPage.module.css'
import VegetalImage from '../../components/VegetalImage/VegetalImage'

// ===== Utils =====
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function getRandomFood(count: number) {
  const pool = VEGETAUX.filter(v => v.image && !v.image.includes('placeholder'))
  return shuffle(pool).slice(0, count)
}

function clamp(v: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, v))
}

// ===== State =====
const STORAGE_KEY = 'chipie_tamagotchi_v2'

interface DailyCounters {
  feeds: number; waters: number; pets: number; brushes: number
  sleeps: number; fruits: number; hays: number; plays: number
  allHigh: number
}

interface QuestProgress {
  id: string; progress: number; claimed: boolean
}

interface TamaState {
  faim: number; soif: number; bonheur: number
  energie: number; sante: number; proprete: number
  lastUpdate: number; totalFed: number; startDate: string
  coins: number
  unlockedAchievements: string[]
  ownedItems: string[]
  equippedAccessory: string | null
  equippedDecorations: string[]
  equippedBackground: string | null
  uniqueFoodsGiven: string[]
  totalPets: number; totalBrushes: number; totalPlays: number
  questsCompletedTotal: number
  // Caractère de Chipie (tiré une fois pour toutes)
  quirk: QuirkId
  favFoods: string[]
  dislikedFood: string
  // Événements
  celebrated: string
  lastSeason: string
  parcelDay: string
  // Daily state
  dailyDate: string
  dailyCounters: DailyCounters
  dailyQuestProgress: QuestProgress[]
}

const DEFAULT_COUNTERS: DailyCounters = {
  feeds: 0, waters: 0, pets: 0, brushes: 0,
  sleeps: 0, fruits: 0, hays: 0, plays: 0, allHigh: 0,
}

function defaultState(): TamaState {
  const today = new Date().toISOString().split('T')[0]
  return {
    faim: 70, soif: 70, bonheur: 70, energie: 80, sante: 85, proprete: 75,
    lastUpdate: Date.now(), totalFed: 0, startDate: today,
    coins: 0,
    unlockedAchievements: [], ownedItems: [], equippedAccessory: null,
    equippedDecorations: [], equippedBackground: null, uniqueFoodsGiven: [],
    totalPets: 0, totalBrushes: 0, totalPlays: 0, questsCompletedTotal: 0,
    ...rollPersonality(String(Date.now()), VEGETAUX),
    celebrated: '', lastSeason: '', parcelDay: '',
    dailyDate: today, dailyCounters: { ...DEFAULT_COUNTERS },
    dailyQuestProgress: pickDailyQuests(today).map(q => ({ id: q.id, progress: 0, claimed: false })),
  }
}

function migrateOldState(): TamaState | null {
  try {
    const old = localStorage.getItem('chipie_tamagotchi')
    if (!old) return null
    const o = JSON.parse(old)
    const s = defaultState()
    s.faim = o.faim ?? 70; s.soif = o.soif ?? 70; s.bonheur = o.bonheur ?? 70
    s.totalFed = o.totalFed ?? 0; s.startDate = o.startDate ?? s.startDate
    s.lastUpdate = o.lastUpdate ?? Date.now()
    localStorage.removeItem('chipie_tamagotchi')
    return s
  } catch { return null }
}

const hourOf = (d: Date) => d.getHours() + d.getMinutes() / 60

function loadState(): TamaState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const s = JSON.parse(raw) as TamaState
      // Anciennes sauvegardes : Chipie se découvre un caractère
      if (!s.quirk) Object.assign(s, rollPersonality(String(Date.now()), VEGETAUX))
      s.celebrated ??= ''; s.lastSeason ??= ''; s.parcelDay ??= ''
      // Reset daily if new day
      const today = new Date().toISOString().split('T')[0]
      if (s.dailyDate !== today) {
        s.dailyDate = today
        s.dailyCounters = { ...DEFAULT_COUNTERS }
        s.dailyQuestProgress = pickDailyQuests(today).map(q => ({ id: q.id, progress: 0, claimed: false }))
      }
      return s
    }
  } catch { /* ignore */ }
  return migrateOldState() || defaultState()
}

function saveState(state: TamaState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function applyDecay(state: TamaState): TamaState {
  const now = Date.now()
  const mins = (now - state.lastUpdate) / 60000
  if (mins < 0.5) return { ...state, lastUpdate: now }
  const s = { ...state, lastUpdate: now }
  // La nuit Chipie dort : elle a moins faim et récupère de l'énergie
  let night = 0
  const steps = Math.min(Math.floor(mins / 10), 144)
  for (let i = 0; i < steps; i++) if (isBedtime(hourOf(new Date(now - i * 600000)))) night += 10
  night = Math.min(night, mins)
  const day = mins - night
  s.faim = clamp(s.faim - day * 0.35 - night * 0.12)
  s.soif = clamp(s.soif - day * 0.45 - night * 0.18)
  s.bonheur = clamp(s.bonheur - mins * 0.12)
  s.energie = clamp(s.energie - day * 0.2 + night * 0.3)
  s.proprete = clamp(s.proprete - mins * 0.08)
  // Health depends on other stats
  const avg = (s.faim + s.soif + s.bonheur + s.energie + s.proprete) / 5
  if (avg < 30) s.sante = clamp(s.sante - mins * 0.3)
  else if (avg < 50) s.sante = clamp(s.sante - mins * 0.05)
  else s.sante = clamp(s.sante + mins * 0.05)
  return s
}

// ===== Dialogue =====
function getDialogue(s: TamaState): string {
  if (s.faim <= 12) return 'J\'ai tellement faim... 🥺'
  if (s.soif <= 12) return 'De l\'eau s\'il te plaît ! 💧'
  if (s.energie <= 12) return 'Je suis épuisé(e)... 😴'
  if (s.proprete <= 15) return 'Je me sens tout sale... 🙁'
  if (s.bonheur <= 12) return 'Je me sens seul(e)... 😢'
  if (s.sante <= 20) return 'Je ne me sens pas bien... 🤒'
  const avg = (s.faim + s.soif + s.bonheur + s.energie + s.sante + s.proprete) / 6
  if (avg >= 85) return 'Je suis le plus heureux des lapins ! 🌟'
  if (s.bonheur >= 80) return 'Je t\'adore ! 💕'
  if (s.faim >= 85) return 'Mmmh, j\'ai bien mangé ! 😋'
  return ''
}

function getBunnyMood(s: TamaState): BunnyMood {
  if (Math.min(s.faim, s.soif, s.bonheur, s.energie, s.proprete) <= 12) return 'sad'
  const avg = (s.faim + s.soif + s.bonheur + s.energie + s.sante + s.proprete) / 6
  if (avg >= 85) return 'excited'
  if (avg >= 70) return 'happy'
  if (avg >= 50) return 'content'
  if (avg >= 30) return 'neutral'
  return 'sad'
}

// ===== Tabs =====
type TabId = 'soins' | 'quetes' | 'boutique' | 'succes'

interface DragState {
  kind: DragKind
  x: number
  y: number
  veg?: Vegetal
}

// ===== Component =====
export default function TamagotchiPage() {
  const navigate = useNavigate()
  // Temps passé loin de Chipie (lu avant que l'état soit mis à jour)
  const [away] = useState(() => (Date.now() - loadState().lastUpdate) / 3600000)
  const [state, setState] = useState(() => applyDecay(loadState()))
  const [foodOptions, setFoodOptions] = useState(() => getRandomFood(6))
  const [lastAction, setLastAction] = useState<string | null>(null)
  const [showFeed, setShowFeed] = useState(false)
  const [showPlay, setShowPlay] = useState(false)
  const [event, setEvent] = useState<string | null>(null)
  const [tab, setTab] = useState<TabId>('soins')
  const [newAchievement, setNewAchievement] = useState<string | null>(null)
  const [now, setNow] = useState(() => new Date())
  const [butterfly, setButterfly] = useState(false)
  const [parcel, setParcel] = useState(false)
  const [drag, setDrag] = useState<DragState | null>(null)
  const [playing, setPlaying] = useState(false)
  const stageRef = useRef<StageHandle>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const sayTimer = useRef(0)
  const dragCleanup = useRef<(() => void) | null>(null)

  const realWeather = useWeather()
  const hour = hourOf(now)
  const today = now.toISOString().split('T')[0]

  // Derived
  const daysAlive = Math.floor((now.getTime() - new Date(state.startDate + 'T00:00:00').getTime()) / 86400000)
  const season = getSeason(daysAlive)
  const weather: SceneWeather = realWeather ? sceneWeatherFromKind(realWeather.kind) : getWeather(daysAlive, season)
  const seasonData = SEASONS[season]
  const weatherData = WEATHER_INFO[weather]
  const levelInfo = getLevel(state.totalFed)
  const statAvg = (state.faim + state.soif + state.bonheur + state.energie + state.sante + state.proprete) / 6
  const mood = getMood(statAvg)
  const dialogue = getDialogue(state)
  const bunnyMood = getBunnyMood(state)
  const dailyQuests = useMemo(() => pickDailyQuests(state.dailyDate), [state.dailyDate])
  const birthdayToday = daysAlive >= 29 && ((daysAlive + 1) % 50 === 0 || (daysAlive >= 360 && state.startDate.slice(5) === today.slice(5)))
  const cake = birthdayToday && state.celebrated !== today

  const say = useCallback((text: string, ms = 2600) => {
    setLastAction(text)
    window.clearTimeout(sayTimer.current)
    sayTimer.current = window.setTimeout(() => setLastAction(null), ms)
  }, [])
  useEffect(() => () => { window.clearTimeout(sayTimer.current); dragCleanup.current?.() }, [])

  // Le panneau qui vient de s'ouvrir se place à l'écran
  useEffect(() => {
    if (showFeed || showPlay) panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [showFeed, showPlay])

  // Persist
  useEffect(() => { saveState(state) }, [state])

  // L'heure avance : la lumière du jardin aussi
  useEffect(() => {
    const i = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(i)
  }, [])

  // Decay every 30s
  useEffect(() => {
    const i = setInterval(() => setState(prev => applyDecay(prev)), 30000)
    return () => clearInterval(i)
  }, [])

  // Accueil : Chipie réagit au temps passé depuis ta dernière visite
  useEffect(() => {
    const first = state.totalFed === 0 && state.totalPets === 0 && away < 0.05
    const t = setTimeout(() => say(greeting(away, hourOf(new Date()), first), 4800), 700)
    return () => clearTimeout(t)
    // une seule fois à l'arrivée
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Changement de saison
  useEffect(() => {
    if (state.lastSeason === season) return
    if (state.lastSeason) {
      setEvent(`${seasonData.emoji} ${seasonData.label} : le jardin change de décor !`)
      setTimeout(() => setEvent(null), 5000)
    }
    setState(prev => ({ ...prev, lastSeason: season }))
  }, [season, seasonData, state.lastSeason])

  // Événements : papillon à attraper, colis, petits textes
  useEffect(() => {
    const i = setInterval(() => {
      const h = hourOf(new Date())
      const calm = h >= 6.5 && h < 21 && weather !== 'pluie' && weather !== 'orage'
      const r = Math.random()
      if (calm && r < 0.2) {
        setButterfly(true)
        setTimeout(() => setButterfly(false), 11500)
      } else if (!isBedtime(h) && r > 0.86) {
        setParcel(p => p || state.parcelDay !== new Date().toISOString().split('T')[0])
      } else if (r > 0.6) {
        const ev = RANDOM_EVENTS[Math.floor(Math.random() * RANDOM_EVENTS.length)]
        setEvent(ev.text)
        setState(prev => ({ ...prev, [ev.stat]: clamp((prev as unknown as Record<string, number>)[ev.stat] + ev.value) }))
        setTimeout(() => setEvent(null), 4000)
      }
    }, 38000)
    return () => clearInterval(i)
  }, [weather, state.parcelDay])

  // Achievement check
  useEffect(() => {
    const checkState: AchievementCheckState = {
      totalFed: state.totalFed, totalDays: daysAlive + 1,
      uniqueFoods: state.uniqueFoodsGiven, coins: state.coins,
      allStatsAbove90: state.faim >= 90 && state.soif >= 90 && state.bonheur >= 90 && state.energie >= 90 && state.sante >= 90 && state.proprete >= 90,
      allStatsAbove50: statAvg >= 50, currentHour: new Date().getHours(),
      totalPets: state.totalPets, totalBrushes: state.totalBrushes,
      totalPlays: state.totalPlays, itemsOwned: state.ownedItems.length,
      questsCompleted: state.questsCompletedTotal,
    }
    const newUnlocks: string[] = []
    for (const a of ACHIEVEMENTS) {
      if (!state.unlockedAchievements.includes(a.id) && a.condition(checkState)) {
        newUnlocks.push(a.id)
      }
    }
    if (newUnlocks.length > 0) {
      setState(prev => ({
        ...prev,
        unlockedAchievements: [...prev.unlockedAchievements, ...newUnlocks],
        coins: prev.coins + newUnlocks.reduce((sum, id) => sum + (ACHIEVEMENTS.find(a => a.id === id)?.rewardCoins || 0), 0),
      }))
      const first = ACHIEVEMENTS.find(a => a.id === newUnlocks[0])
      if (first) {
        setNewAchievement(`${first.icon} ${first.name}`)
        confetti(40)
        haptic('win')
        setTimeout(() => setNewAchievement(null), 3500)
      }
    }
  }, [state.totalFed, state.totalPets, state.totalBrushes, state.totalPlays, state.ownedItems.length, state.questsCompletedTotal, daysAlive, statAvg])

  // Update daily counters helper
  const updateCounter = useCallback((key: keyof DailyCounters, amount = 1) => {
    setState(prev => {
      const counters = { ...prev.dailyCounters, [key]: prev.dailyCounters[key] + amount }
      // Check allHigh
      const avg = (prev.faim + prev.soif + prev.bonheur + prev.energie + prev.sante + prev.proprete) / 6
      if (avg >= 70) counters.allHigh = 1
      // Update quest progress
      const qp = prev.dailyQuestProgress.map(q => {
        const quest = dailyQuests.find(dq => dq.id === q.id)
        if (!quest) return q
        if (quest.trackKey === key) return { ...q, progress: Math.min(quest.target, q.progress + amount) }
        if (quest.trackKey === 'allHigh' && counters.allHigh >= 1) return { ...q, progress: 1 }
        return q
      })
      return { ...prev, dailyCounters: counters, dailyQuestProgress: qp }
    })
  }, [dailyQuests])

  /** La nuit, Chipie dort dans son panier : on ne la dérange pas pour un repas. */
  const blockedBySleep = useCallback(() => {
    if (!stageRef.current?.sleepingTight()) return false
    say('Chut… Chipie dort 🌙 Touche-la doucement pour la réveiller.', 3200)
    haptic('soft')
    return true
  }, [say])

  // Actions
  const feed = useCallback((vegetal: Vegetal) => {
    if (blockedBySleep()) return
    const fav = state.favFoods.includes(vegetal.id)
    const hated = state.dislikedFood === vegetal.id
    const bad = vegetal.restriction === 'a_eviter'
    let faimBoost = 15, bonheurBoost = 10
    if (vegetal.categorie === 'fruits') { faimBoost = 8; bonheurBoost = 18 }
    if (vegetal.categorie === 'salades') { faimBoost = 22; bonheurBoost = 6 }
    if (vegetal.categorie === 'aromatiques') { faimBoost = 12; bonheurBoost = 14 }
    if (fav) { faimBoost = Math.round(faimBoost * 1.4); bonheurBoost += 16 }
    if (hated) { faimBoost = 4; bonheurBoost = -4 }
    if (bad) { faimBoost = -8; bonheurBoost = -12 }
    const cat = CATEGORIES.find(c => c.id === vegetal.categorie)

    setState(prev => ({
      ...prev,
      faim: clamp(prev.faim + faimBoost),
      bonheur: clamp(prev.bonheur + bonheurBoost),
      totalFed: prev.totalFed + 1, coins: prev.coins + (fav ? 3 : 1),
      uniqueFoodsGiven: prev.uniqueFoodsGiven.includes(vegetal.id) ? prev.uniqueFoodsGiven : [...prev.uniqueFoodsGiven, vegetal.id],
    }))
    updateCounter('feeds')
    if (vegetal.categorie === 'fruits') updateCounter('fruits')

    if (bad) {
      stageRef.current?.eat('meh')
      haptic('error'); playSfx('error')
      say(`😵 Beurk ! Chipie recrache ${vegetal.nom} !`)
    } else if (hated) {
      stageRef.current?.eat('meh')
      haptic('soft')
      say(`😒 Pfff… ${vegetal.nom}, ce n'est pas mon truc.`)
    } else if (fav) {
      stageRef.current?.eat('fav')
      haptic('success'); playSfx('chime')
      say(`😍 ${vegetal.nom} !!! C'est mon préféré ! 💖`, 3200)
    } else {
      stageRef.current?.eat('normal')
      haptic('tap'); playSfx('pop')
      say(`😋 Miam ! Chipie adore ${vegetal.nom} ! ${cat?.emoji || ''}`)
    }
    setShowFeed(false)
    setFoodOptions(getRandomFood(6))
  }, [blockedBySleep, state.favFoods, state.dislikedFood, updateCounter, say])

  const giveWater = useCallback(() => {
    if (blockedBySleep()) return
    setState(prev => ({ ...prev, soif: clamp(prev.soif + 25), bonheur: clamp(prev.bonheur + 4) }))
    updateCounter('waters')
    stageRef.current?.drink()
    haptic('tap'); playSfx('pop')
    say('💧 Glou glou ! Chipie boit avec plaisir !')
  }, [blockedBySleep, updateCounter, say])

  const giveHay = useCallback(() => {
    if (blockedBySleep()) return
    setState(prev => ({ ...prev, faim: clamp(prev.faim + 12), bonheur: clamp(prev.bonheur + 4), energie: clamp(prev.energie + 3) }))
    updateCounter('hays')
    stageRef.current?.hay()
    haptic('tap'); playSfx('pop')
    say('🌾 Crunch crunch ! Chipie grignote son foin !')
  }, [blockedBySleep, updateCounter, say])

  const petAction = useCallback(() => {
    if (blockedBySleep()) return
    stageRef.current?.hug()
    haptic('soft')
    say('🥰 Chipie vient se blottir… caresse-la avec ton doigt !', 3200)
  }, [blockedBySleep, say])

  /** Un « câlin » accompli en caressant Chipie du doigt */
  const onStroke = useCallback(() => {
    setState(prev => ({ ...prev, bonheur: clamp(prev.bonheur + 5), totalPets: prev.totalPets + 1 }))
    updateCounter('pets')
    setLastAction(cur => cur ?? '🥰 Chipie ferme les yeux de bonheur…')
    window.clearTimeout(sayTimer.current)
    sayTimer.current = window.setTimeout(() => setLastAction(null), 2000)
  }, [updateCounter])

  const onKiss = useCallback(() => {
    setState(prev => ({ ...prev, bonheur: clamp(prev.bonheur + 2) }))
    say('😚 Smack ! Un bisou sur le nez !', 1800)
  }, [say])

  const onWake = useCallback(() => say('Mmh… j’étais bien, moi ! 😴', 2600), [say])

  const sleepAction = useCallback(() => {
    if (blockedBySleep()) return
    setState(prev => ({ ...prev, energie: clamp(prev.energie + 30), bonheur: clamp(prev.bonheur + 5), sante: clamp(prev.sante + 5) }))
    updateCounter('sleeps')
    stageRef.current?.nap(4800)
    say('💤 Chipie file dans son panier pour une sieste…', 3600)
  }, [blockedBySleep, updateCounter, say])

  const startGame = useCallback((kind: GameKind) => {
    if (blockedBySleep()) return
    setShowPlay(false)
    setPlaying(true)
    stageRef.current?.startGame(kind)
    say(kind === 'brush' ? '🪮 Frotte doucement pour retirer les poils !' : kind === 'ball' ? '🎾 Touche le sol pour lancer la balle !' : kind === 'course' ? '🏃 Touche l’écran pour faire sauter Chipie !' : '🙈 Chipie va se cacher…', 3000)
  }, [blockedBySleep, say])

  const onGameEnd = useCallback((kind: GameKind, score: number) => {
    setPlaying(false)
    if (score <= 0) { say('D’accord, on arrête ! 🐰', 1800); return }
    confetti(36)
    haptic('win'); playSfx('chime')
    if (kind === 'brush') {
      setState(prev => ({ ...prev, proprete: clamp(prev.proprete + 25), bonheur: clamp(prev.bonheur + 8), totalBrushes: prev.totalBrushes + 1, coins: prev.coins + 2 }))
      updateCounter('brushes')
      say('✨ Chipie est toute propre et douce ! +2🪙', 3200)
    } else if (kind === 'ball') {
      setState(prev => ({ ...prev, bonheur: clamp(prev.bonheur + 18), energie: clamp(prev.energie - 8), totalPlays: prev.totalPlays + 1, coins: prev.coins + 3 }))
      updateCounter('plays')
      say('🎾 Quelle partie ! Chipie est ravie ! +3🪙', 3200)
    } else if (kind === 'course') {
      setState(prev => ({ ...prev, bonheur: clamp(prev.bonheur + 5 * score), energie: clamp(prev.energie - 6), totalPlays: prev.totalPlays + 1, coins: prev.coins + score }))
      updateCounter('plays')
      say(score >= 4 ? '🏅 Parcours parfait ! +4🪙' : `🏃 ${score} obstacle${score > 1 ? 's' : ''} sauté${score > 1 ? 's' : ''} ! +${score}🪙`, 3200)
    } else {
      setState(prev => ({ ...prev, bonheur: clamp(prev.bonheur + 6 * score), totalPlays: prev.totalPlays + 1, coins: prev.coins + score }))
      updateCounter('plays')
      say(score >= 3 ? '🏆 Tu m’as trouvée 3 fois ! +3🪙' : `🙈 Trouvée ${score} fois ! +${score}🪙`, 3200)
    }
  }, [updateCounter, say])

  // Événements
  const catchButterfly = useCallback(() => {
    setButterfly(false)
    setState(prev => ({ ...prev, bonheur: clamp(prev.bonheur + 6), coins: prev.coins + 2 }))
    stageRef.current?.binky()
    confetti(24)
    say('🦋 Attrapé ! Chipie est toute contente ! +2🪙', 2800)
  }, [say])

  const openParcel = useCallback(() => {
    setParcel(false)
    const roll = Math.random()
    const coins = 6 + Math.floor(Math.random() * 12)
    setState(prev => ({
      ...prev, parcelDay: today,
      coins: prev.coins + coins,
      bonheur: clamp(prev.bonheur + 8),
      faim: roll > 0.55 ? clamp(prev.faim + 14) : prev.faim,
    }))
    confetti(48)
    say(roll > 0.55 ? `📦 Un colis de carottes ! 🥕 +${coins}🪙` : `📦 Un colis surprise ! +${coins}🪙`, 3400)
  }, [say, today])

  const blowCake = useCallback(() => {
    setState(prev => ({ ...prev, celebrated: today, coins: prev.coins + 25, bonheur: 100 }))
    stageRef.current?.binky()
    say(`🎂 Jour ${daysAlive + 1} ensemble ! Joyeux anniversaire Chipie ! +25🪙`, 5000)
  }, [today, daysAlive, say])

  // Glisser un objet vers Chipie, la gamelle ou la mangeoire
  const beginDrag = useCallback((e: ReactPointerEvent, kind: DragKind, veg?: Vegetal) => {
    if (playing) return
    dragCleanup.current?.()
    const startX = e.clientX, startY = e.clientY
    let moved = false
    const finish = (ev: PointerEvent, cancelled: boolean) => {
      cleanup()
      setDrag(null)
      if (cancelled) return
      const target = (document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-drop]')?.dataset.drop
      const good = kind === 'food' ? target === 'chipie' : kind === 'water' ? target === 'bowl' : target === 'rack'
      if (!moved || good) {
        if (kind === 'food' && veg) feed(veg)
        else if (kind === 'water') giveWater()
        else if (kind === 'hay') giveHay()
      } else {
        say(kind === 'food' ? 'Glisse-le sur Chipie ! 🐰' : kind === 'water' ? 'Verse l’eau dans la gamelle ! 💧' : 'Mets le foin dans la mangeoire ! 🌾', 2200)
      }
    }
    const onMove = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 9) moved = true
      setDrag({ kind, veg, x: ev.clientX, y: ev.clientY })
    }
    const onUp = (ev: PointerEvent) => finish(ev, false)
    const onCancel = (ev: PointerEvent) => finish(ev, true)
    const cleanup = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      dragCleanup.current = null
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    dragCleanup.current = cleanup
    setDrag({ kind, veg, x: e.clientX, y: e.clientY })
  }, [playing, feed, giveWater, giveHay, say])

  // Claim quest reward
  const claimQuest = useCallback((questId: string) => {
    const quest = dailyQuests.find(q => q.id === questId)
    if (!quest) return
    setState(prev => ({
      ...prev,
      coins: prev.coins + quest.rewardCoins,
      totalFed: prev.totalFed + Math.floor(quest.rewardXp / 2), // XP bonus as extra feeds
      questsCompletedTotal: prev.questsCompletedTotal + 1,
      dailyQuestProgress: prev.dailyQuestProgress.map(q =>
        q.id === questId ? { ...q, claimed: true } : q
      ),
    }))
    confetti(40); haptic('success'); playSfx('collect')
  }, [dailyQuests])

  // Buy item
  const buyItem = useCallback((itemId: string) => {
    const item = SHOP_ITEMS.find(i => i.id === itemId)
    if (!item || state.coins < item.price || state.ownedItems.includes(itemId)) return
    setState(prev => ({
      ...prev,
      coins: prev.coins - item.price,
      ownedItems: [...prev.ownedItems, itemId],
    }))
    confetti(30); haptic('success'); playSfx('collect')
  }, [state.coins, state.ownedItems])

  // Equip item
  const equipItem = useCallback((itemId: string) => {
    const item = SHOP_ITEMS.find(i => i.id === itemId)
    if (!item || !state.ownedItems.includes(itemId)) return
    if (item.category === 'accessoire') {
      setState(prev => ({ ...prev, equippedAccessory: prev.equippedAccessory === itemId ? null : itemId }))
    } else if (item.category === 'fond') {
      setState(prev => ({ ...prev, equippedBackground: prev.equippedBackground === itemId ? null : itemId }))
    } else {
      setState(prev => {
        const has = prev.equippedDecorations.includes(itemId)
        return { ...prev, equippedDecorations: has ? prev.equippedDecorations.filter(d => d !== itemId) : [...prev.equippedDecorations, itemId] }
      })
    }
  }, [state.ownedItems])

  // Stats array for rendering
  const stats = [
    { key: 'faim', icon: '🥬', label: 'Faim', value: state.faim, color: '#4CAF50' },
    { key: 'soif', icon: '💧', label: 'Soif', value: state.soif, color: '#2196F3' },
    { key: 'bonheur', icon: '😊', label: 'Bonheur', value: state.bonheur, color: '#FF9800' },
    { key: 'energie', icon: '⚡', label: 'Énergie', value: state.energie, color: '#FFC107' },
    { key: 'sante', icon: '❤️', label: 'Santé', value: state.sante, color: '#F44336' },
    { key: 'proprete', icon: '✨', label: 'Propreté', value: state.proprete, color: '#9C27B0' },
  ]

  const quirk = QUIRKS[state.quirk]
  const nameOf = (id: string) => VEGETAUX.find(v => v.id === id)?.nom
  const favNames = state.favFoods.map(nameOf).filter(Boolean).join(', ')
  const hatedName = nameOf(state.dislikedFood)
  const bubble = (playing || isBedtime(hour)) && !lastAction ? null : (lastAction || dialogue || null)

  // Gestes de soin : certains se glissent, les autres se touchent
  const dragBtn = (kind: DragKind, emoji: string, label: string) => (
    <button key={label} className={`${styles.actionBtn} ${styles.dragBtn}`}
      onPointerDown={e => { if (e.button === 0 || e.pointerType !== 'mouse') beginDrag(e, kind) }}
      onClick={e => { if (e.detail === 0) (kind === 'water' ? giveWater : giveHay)() }}>
      <span className={styles.actionEmoji}>{emoji}</span>
      <span className={styles.actionLabel}>{label}</span>
    </button>
  )

  return (
    <div className={styles.page}>
      {/* Back button */}
      <button className={styles.back} onClick={() => navigate('/jeu')}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18">
          <path d="M15.75 19.5 8.25 12l7.5-7.5" />
        </svg>
      </button>

      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.levelBadge}>Niv. {levelInfo.level}</span>
          <span className={styles.levelTitle}>{levelInfo.title}</span>
        </div>
        <div className={styles.headerRight}>
          <span className={styles.coinBadge}>🪙 {state.coins}</span>
        </div>
      </div>

      {/* XP bar */}
      <div className={styles.xpBar}>
        <div className={styles.xpFill} style={{ width: `${(levelInfo.xp / levelInfo.xpNeeded) * 100}%` }} />
        <span className={styles.xpText}>{levelInfo.xp}/{levelInfo.xpNeeded} XP</span>
      </div>

      {/* Le jardin de Chipie */}
      <Stage
        ref={stageRef}
        hour={hour} season={season} weather={weather}
        background={state.equippedBackground} decorations={state.equippedDecorations}
        accessory={state.equippedAccessory} party={birthdayToday}
        mood={bunnyMood} quirk={state.quirk}
        stats={{ faim: state.faim, soif: state.soif, bonheur: state.bonheur, energie: state.energie, proprete: state.proprete }}
        bubble={bubble}
        dragKind={drag?.kind ?? null}
        butterfly={butterfly} parcel={parcel} cake={cake}
        onStroke={onStroke} onKiss={onKiss} onWake={onWake}
        onCatchButterfly={catchButterfly} onOpenParcel={openParcel} onBlowCake={blowCake}
        onGameEnd={onGameEnd}
      />

      {/* Humeur, météo, saison */}
      <div className={styles.infoRow}>
        <span className={styles.infoChip}>{mood.emoji} {mood.label}</span>
        <span className={styles.infoChip}>{weatherData.emoji} {weatherData.label}</span>
        <span className={styles.infoChip}>{seasonData.emoji} {seasonData.label}</span>
      </div>

      {/* Day info */}
      <p className={styles.dayInfo}>
        Jour {daysAlive + 1} — {state.totalFed} repas
      </p>

      {/* Achievement notification */}
      {newAchievement && (
        <div className={styles.achievementPopup}>
          🏆 Succès débloqué : {newAchievement}
        </div>
      )}

      {/* Event banner */}
      {event && <div className={styles.eventBanner}>{event}</div>}

      {/* Stats - circular gauges */}
      <div className={styles.statsGrid}>
        {stats.map(s => {
          const pct = Math.round(s.value)
          const circumference = 2 * Math.PI * 18
          const offset = circumference - (pct / 100) * circumference
          return (
            <div key={s.key} className={styles.statItem}>
              <svg className={styles.statRing} viewBox="0 0 44 44">
                <circle cx="22" cy="22" r="18" fill="none" stroke="var(--border-subtle)" strokeWidth="3.5" />
                <circle cx="22" cy="22" r="18" fill="none" stroke={pct <= 20 ? 'var(--accent-red)' : pct <= 40 ? 'var(--accent-yellow)' : s.color}
                  strokeWidth="3.5" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset}
                  transform="rotate(-90 22 22)" className={pct <= 20 ? styles.ringDanger : ''} />
              </svg>
              <span className={styles.statIcon}>{s.icon}</span>
              <span className={styles.statPct}>{pct}%</span>
            </div>
          )
        })}
      </div>

      {/* Tab navigation */}
      <div className={styles.tabBar}>
        {([
          { id: 'soins' as TabId, icon: '🩺', label: 'Soins' },
          { id: 'quetes' as TabId, icon: '📜', label: 'Quêtes' },
          { id: 'boutique' as TabId, icon: '🛍️', label: 'Boutique' },
          { id: 'succes' as TabId, icon: '🏆', label: 'Succès' },
        ]).map(t => (
          <button key={t.id} className={`${styles.tabBtn} ${tab === t.id ? styles.tabActive : ''}`} onClick={() => setTab(t.id)}>
            <span>{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className={styles.tabContent}>
        {/* ===== SOINS TAB ===== */}
        {tab === 'soins' && (
          <>
            <div className={styles.actionsGrid}>
              <button className={styles.actionBtn} onClick={() => { setShowFeed(!showFeed); setShowPlay(false) }}>
                <span className={styles.actionEmoji}>🥬</span><span className={styles.actionLabel}>Nourrir</span>
              </button>
              {dragBtn('water', '💧', 'Eau')}
              {dragBtn('hay', '🌾', 'Foin')}
              <button className={styles.actionBtn} onClick={petAction}>
                <span className={styles.actionEmoji}>🤗</span><span className={styles.actionLabel}>Câlin</span>
              </button>
              <button className={styles.actionBtn} onClick={() => startGame('brush')}>
                <span className={styles.actionEmoji}>🪮</span><span className={styles.actionLabel}>Brosser</span>
              </button>
              <button className={styles.actionBtn} onClick={() => { setShowPlay(!showPlay); setShowFeed(false) }}>
                <span className={styles.actionEmoji}>🎾</span><span className={styles.actionLabel}>Jouer</span>
              </button>
              <button className={styles.actionBtn} onClick={sleepAction}>
                <span className={styles.actionEmoji}>💤</span><span className={styles.actionLabel}>Dodo</span>
              </button>
            </div>
            <p className={styles.tip}>💡 Glisse 💧 sur la gamelle, 🌾 sur la mangeoire, un légume sur Chipie. Caresse-la du doigt, touche son nez pour un bisou !</p>

            {showPlay && (
              <div className={styles.foodPanel} ref={panelRef}>
                <span className={styles.foodTitle}>À quoi jouer ?</span>
                <div className={styles.playGrid}>
                  <button className={styles.playBtn} onClick={() => startGame('ball')}>
                    <span className={styles.playEmoji}>🎾</span><b>La balle</b><small>Lance, elle court la chercher</small>
                  </button>
                  <button className={styles.playBtn} onClick={() => startGame('course')}>
                    <span className={styles.playEmoji}>🏃</span><b>Le parcours</b><small>Fais-la sauter les obstacles</small>
                  </button>
                  <button className={styles.playBtn} onClick={() => startGame('hide')}>
                    <span className={styles.playEmoji}>🙈</span><b>Où est Chipie ?</b><small>Retrouve-la dans sa cachette</small>
                  </button>
                </div>
              </div>
            )}

            {showFeed && (
              <div className={styles.foodPanel} ref={panelRef}>
                <span className={styles.foodTitle}>Glisse un aliment sur Chipie</span>
                <div className={styles.foodGrid}>
                  {foodOptions.map(v => {
                    const cat = CATEGORIES.find(c => c.id === v.categorie)
                    const fav = state.favFoods.includes(v.id)
                    return (
                      <button key={v.id} className={`${styles.foodItem} ${styles.dragBtn}`}
                        onPointerDown={e => { if (e.button === 0 || e.pointerType !== 'mouse') beginDrag(e, 'food', v) }}
                        onClick={e => { if (e.detail === 0) feed(v) }}>
                        <VegetalImage vegetal={v} className={styles.foodImg} />
                        <div className={styles.foodInfo}>
                          <span className={styles.foodName}>{v.nom}</span>
                          <span className={styles.foodCat}>{cat?.emoji} {cat?.nom}</span>
                        </div>
                        {v.restriction === 'a_eviter' && <span className={styles.foodBad}>⚠️</span>}
                        {fav && <span className={styles.foodBad}>💚</span>}
                      </button>
                    )
                  })}
                </div>
                <button className={styles.foodRefresh} onClick={() => setFoodOptions(getRandomFood(6))}>
                  🔄 Autres aliments
                </button>
              </div>
            )}

            {/* Caractère */}
            <div className={styles.persona}>
              <span className={styles.personaTitle}>{quirk.emoji} Chipie est {quirk.label}</span>
              <span className={styles.personaText}>{quirk.blurb}</span>
              {favNames && <span className={styles.personaText}>💚 Elle adore : {favNames}</span>}
              {hatedName && <span className={styles.personaText}>🙅 Elle n’aime pas : {hatedName}</span>}
            </div>
          </>
        )}

        {/* ===== QUÊTES TAB ===== */}
        {tab === 'quetes' && (
          <div className={styles.questList}>
            <h3 className={styles.sectionTitle}>📜 Quêtes du jour</h3>
            {dailyQuests.map((quest, idx) => {
              const progress = state.dailyQuestProgress[idx]
              if (!progress) return null
              const done = progress.progress >= quest.target
              return (
                <div key={quest.id} className={`${styles.questCard} ${done ? styles.questDone : ''}`}>
                  <div className={styles.questHeader}>
                    <span className={styles.questIcon}>{quest.icon}</span>
                    <span className={styles.questText}>{quest.text}</span>
                  </div>
                  <div className={styles.questBottom}>
                    <div className={styles.questBarTrack}>
                      <div className={styles.questBarFill} style={{ width: `${(progress.progress / quest.target) * 100}%` }} />
                    </div>
                    <span className={styles.questProgress}>{progress.progress}/{quest.target}</span>
                    {done && !progress.claimed && (
                      <button className={styles.questClaim} onClick={() => claimQuest(quest.id)}>
                        🎁 +{quest.rewardCoins}🪙
                      </button>
                    )}
                    {progress.claimed && <span className={styles.questClaimed}>✅</span>}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* ===== BOUTIQUE TAB ===== */}
        {tab === 'boutique' && (
          <div className={styles.shopContainer}>
            {(['accessoire', 'decoration', 'fond'] as const).map(cat => {
              const items = SHOP_ITEMS.filter(i => i.category === cat)
              const catLabel = cat === 'accessoire' ? '🎀 Accessoires' : cat === 'decoration' ? '🌺 Décorations' : '🖼️ Fonds'
              return (
                <div key={cat}>
                  <h3 className={styles.sectionTitle}>{catLabel}</h3>
                  <div className={styles.shopGrid}>
                    {items.map(item => {
                      const owned = state.ownedItems.includes(item.id)
                      const equipped = item.category === 'accessoire' ? state.equippedAccessory === item.id
                        : item.category === 'fond' ? state.equippedBackground === item.id
                        : state.equippedDecorations.includes(item.id)
                      return (
                        <div key={item.id} className={`${styles.shopCard} ${equipped ? styles.shopEquipped : ''}`}>
                          <span className={styles.shopIcon}>{item.icon}</span>
                          <span className={styles.shopName}>{item.name}</span>
                          <span className={styles.shopDesc}>{item.description}</span>
                          {!owned ? (
                            <button className={styles.shopBuy} disabled={state.coins < item.price}
                              onClick={() => buyItem(item.id)}>
                              🪙 {item.price}
                            </button>
                          ) : (
                            <button className={`${styles.shopEquipBtn} ${equipped ? styles.equipped : ''}`}
                              onClick={() => equipItem(item.id)}>
                              {equipped ? 'Retirer' : 'Équiper'}
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* ===== SUCCÈS TAB ===== */}
        {tab === 'succes' && (
          <div className={styles.achievementList}>
            <h3 className={styles.sectionTitle}>🏆 Succès ({state.unlockedAchievements.length}/{ACHIEVEMENTS.length})</h3>
            {ACHIEVEMENTS.map(a => {
              const unlocked = state.unlockedAchievements.includes(a.id)
              return (
                <div key={a.id} className={`${styles.achievementCard} ${unlocked ? styles.achievementUnlocked : ''}`}>
                  <span className={styles.achievementIcon}>{unlocked ? a.icon : '🔒'}</span>
                  <div className={styles.achievementInfo}>
                    <span className={styles.achievementName}>{a.name}</span>
                    <span className={styles.achievementDesc}>{a.description}</span>
                  </div>
                  {unlocked && <span className={styles.achievementReward}>+{a.rewardCoins}🪙</span>}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Objet en train d'être glissé */}
      {drag && (
        <div className={styles.ghost} style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          {drag.kind === 'food' && drag.veg ? <VegetalImage vegetal={drag.veg} className={styles.ghostImg} /> : <span>{drag.kind === 'water' ? '💧' : '🌾'}</span>}
        </div>
      )}
    </div>
  )
}
