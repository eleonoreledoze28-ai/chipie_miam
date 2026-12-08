import { useCallback, useMemo, useRef, useState } from 'react'

const MUTE_KEY = 'chipie-course-muted'

export type Sound = 'jump' | 'jump2' | 'duck' | 'land' | 'glide' | 'collect' | 'food' | 'hit' | 'boss' | 'win' | 'wind' | 'count' | 'go' | 'dead'

export function useRunnerAudio() {
  const ctxRef = useRef<AudioContext | null>(null)
  const [muted, setMuted] = useState(() => localStorage.getItem(MUTE_KEY) === '1')
  const mutedRef = useRef(muted)

  const tone = useCallback((from: number, to: number, dur: number, type: OscillatorType = 'sine', vol = 0.18, delay = 0) => {
    try {
      if (!ctxRef.current) ctxRef.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
      const ac = ctxRef.current
      if (ac.state === 'suspended') void ac.resume()
      const t = ac.currentTime + delay
      const osc = ac.createOscillator()
      const gain = ac.createGain()
      osc.connect(gain)
      gain.connect(ac.destination)
      osc.type = type
      osc.frequency.setValueAtTime(from, t)
      osc.frequency.exponentialRampToValueAtTime(to, t + dur)
      gain.gain.setValueAtTime(vol, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur)
      osc.start(t)
      osc.stop(t + dur)
    } catch { /* son indisponible */ }
  }, [])

  /** combo : la note des friandises monte avec la série */
  const play = useCallback((sound: Sound, combo = 0) => {
    const buzz = (pattern: number | number[]) => { try { navigator.vibrate?.(pattern) } catch { /* ignore */ } }
    if (sound === 'hit') buzz([70, 30, 90])
    else if (sound === 'collect' || sound === 'food') buzz(15)
    else if (sound === 'boss') buzz([60, 60, 60, 60, 120])
    else if (sound === 'win') buzz([30, 20, 30, 20, 80])
    else if (sound === 'land') buzz(8)
    if (mutedRef.current) return
    const up = 1 + Math.min(12, combo) * 0.05
    switch (sound) {
      case 'jump': tone(320, 620, 0.12, 'triangle'); break
      case 'jump2': tone(480, 920, 0.14, 'triangle'); break
      case 'duck': tone(420, 180, 0.12, 'triangle', 0.14); break
      case 'land': tone(130, 70, 0.07, 'sine', 0.12); break
      case 'glide': tone(520, 700, 0.35, 'sine', 0.07); break
      case 'collect': tone(700 * up, 1050 * up, 0.09); break
      case 'food': tone(660 * up, 660 * up, 0.07); tone(990 * up, 990 * up, 0.12, 'sine', 0.16, 0.06); break
      case 'hit': tone(220, 60, 0.3, 'sawtooth', 0.25); break
      case 'boss': for (let i = 0; i < 3; i++) tone(180, 150, 0.16, 'square', 0.12, i * 0.22); break
      case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.18, 'triangle', 0.18, i * 0.1)); break
      case 'wind': tone(110, 70, 0.8, 'sawtooth', 0.05); break
      case 'count': tone(440, 440, 0.1, 'square', 0.1); break
      case 'go': tone(880, 880, 0.25, 'square', 0.1); break
      case 'dead': [392, 330, 262, 196].forEach((f, i) => tone(f, f, 0.25, 'triangle', 0.18, i * 0.18)); break
    }
  }, [tone])

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current
    mutedRef.current = next
    localStorage.setItem(MUTE_KEY, next ? '1' : '0')
    setMuted(next)
  }, [])

  return useMemo(() => ({ play, muted, toggleMute }), [play, muted, toggleMute])
}
