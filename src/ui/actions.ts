import { useEffect, useState } from 'react'
import type { Profile } from '../domain/model.ts'
export function useVoices() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  useEffect(() => {
    if (!window.speechSynthesis) return
    const refresh = () => setVoices(window.speechSynthesis.getVoices().filter(voice => voice.lang.toLowerCase().startsWith('en') && voice.localService))
    refresh()
    window.speechSynthesis.addEventListener('voiceschanged', refresh)
    return () => window.speechSynthesis.removeEventListener('voiceschanged', refresh)
  }, [])
  return voices
}
export function speak(text: string, profile: Profile, slow: boolean, notify: (message: string) => void) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) { notify('Браузер не поддерживает синтез речи.'); return }
  const voices = window.speechSynthesis.getVoices().filter(voice => voice.localService && voice.lang.toLowerCase().startsWith('en'))
  const voice = voices.find(voice => voice.voiceURI === profile.voice) ?? voices.find(voice => voice.lang === profile.accent) ?? voices[0]
  if (!voice) { notify('Локальный английский голос недоступен. Проверьте настройки речи устройства.'); return }
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.voice = voice; utterance.lang = voice.lang; utterance.rate = slow ? Math.min(0.7,profile.rate) : profile.rate
  utterance.onerror = event => { if (!['canceled','interrupted'].includes(event.error)) notify('Не удалось воспроизвести произношение.') }
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(utterance)
}
export const trackHref = (id: string) => '#/music/' + encodeURIComponent(id)
export const wordHref = (id: string) => '#/dictionary/' + encodeURIComponent(id)
export const drillHref = (type: string, id?: string) => '#/practice/' + type + (id ? '/' + encodeURIComponent(id) : '')
