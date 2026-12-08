import { useCallback, useMemo, useRef, useState } from 'react'

const MUTE_KEY = 'chipie-saute-carotte-muted'
// gamme pentatonique : chaque rebond plus haut joue la note suivante
const NOTES = [392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319]

export type Sound = 'note' | 'boing' | 'carrot' | 'bird' | 'rescue' | 'hit' | 'record' | 'moon' | 'crumble' | 'count' | 'go' | 'dead'

export function useJumperAudio() {
  const ctxRef = useRef<AudioContext | null>(null)
  const [muted, setMuted] = useState(() => localStorage.getItem(MUTE_KEY) === '1')
  const mutedRef = useRef(muted)

  const tone = useCallback((from: number, to: number, dur: number, type: OscillatorType = 'sine', vol = 0.17, delay = 0) => {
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

  const play = useCallback((sound: Sound, step = 0) => {
    const buzz = (pattern: number | number[]) => { try { navigator.vibrate?.(pattern) } catch { /* ignore */ } }
    if (sound === 'hit') buzz([70, 30, 90])
    else if (sound === 'boing') buzz(30)
    else if (sound === 'carrot') buzz(12)
    else if (sound === 'moon' || sound === 'record') buzz([30, 20, 30, 20, 90])
    else if (sound === 'rescue') buzz([40, 40, 40])
    if (mutedRef.current) return
    switch (sound) {
      case 'note': { const f = NOTES[step % NOTES.length]; tone(f, f, 0.16, 'triangle'); break }
      case 'boing': tone(180, 900, 0.3, 'triangle', 0.22); break
      case 'carrot': tone(880, 1320, 0.1); break
      case 'bird': [1200, 1600, 1400, 1900].forEach((f, i) => tone(f, f * 1.1, 0.07, 'sine', 0.12, i * 0.07)); break
      case 'rescue': [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.2, 'sine', 0.16, i * 0.12)); break
      case 'hit': tone(240, 60, 0.3, 'sawtooth', 0.23); break
      case 'record': [784, 988, 1175].forEach((f, i) => tone(f, f, 0.16, 'square', 0.09, i * 0.09)); break
      case 'moon': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.26, 'triangle', 0.18, i * 0.13)); break
      case 'crumble': tone(220, 90, 0.18, 'square', 0.07); break
      case 'count': tone(440, 440, 0.1, 'square', 0.09); break
      case 'go': tone(880, 880, 0.25, 'square', 0.09); break
      case 'dead': [523, 392, 330, 262].forEach((f, i) => tone(f, f, 0.25, 'triangle', 0.17, i * 0.18)); break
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
