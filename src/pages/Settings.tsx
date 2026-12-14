import { useState } from 'react'
import { defaults, drills, fresh, interests, levels, toggle } from '../domain/model.ts'
import type { Drill, Profile, State } from '../domain/model.ts'
import { decode, download, storageKey } from '../domain/storage.ts'
import { useApp } from '../ui/app-context.ts'
import { Icon, Page } from '../ui/ui.tsx'
import { speak, useVoices } from '../ui/actions.ts'

export function Settings() {
  const { state, set, notify, protectedRaw } = useApp()
  const profile = state.profile
  const voices = useVoices()
  const [reset, confirmReset] = useState(false)
  const [name, setName] = useState(profile.name)
  const [replacement, setReplacement] = useState<State>()
  const [error,setError] = useState('')
  function update<K extends keyof Profile>(key: K, value: Profile[K]) {
    set(current => ({ ...current, profile: { ...current.profile, [key]: value } }))
  }
  async function restore(file?: File) {
    if (!file) return
    setReplacement(undefined)
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('Размер файла превышает 10 МБ.')
      setReplacement(decode(await file.text()))
      setError('')
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Не удалось прочитать копию.') }
  }
  function number(key: 'count' | 'minutes' | 'reviewLimit', title: string, min: number, max: number) {
    return <label>{title}<input type="number" min={min} max={max} key={key + profile[key]} defaultValue={profile[key]} onBlur={event => {
      const value = Number(event.target.value)
      const next = Number.isFinite(value) && event.target.value ? Math.min(max,Math.max(min,Math.round(value))) : defaults[key]
      event.target.value = String(next)
      update(key,next)
    }}/></label>
  }
  function flag(key: 'ipa' | 'russian' | 'hints' | 'reviews', label: string) {
    return <label className="check"><input type="checkbox" checked={profile[key]} onChange={event => update(key,event.target.checked)}/>{label}</label>
  }
  return <>
    <Page title="Настройки" text="Профиль, учебные цели, произношение и локальные данные."/>
    <div className="two-columns">
      <section className="panel form"><h2>Профиль</h2>
      <label>Имя<input value={name} maxLength={60} onChange={event => setName(event.target.value)} onBlur={() => { const clean = name.trim() || defaults.name; setName(clean); update('name',clean) }}/></label>
      <div className="field-grid">{(['level','target'] as const).map(key => <label key={key}>{key === 'level' ? 'Текущий уровень' : 'Целевой уровень'}<select value={profile[key]} onChange={event => update(key,event.target.value as Profile[typeof key])}>{levels.map(level => <option key={level}>{level}</option>)}</select></label>)}</div>
      <h3>Интересы</h3><div className="chips">{interests.map(item => <button className={'chip' + (profile.interests.includes(item) ? ' selected' : '')} key={item} aria-pressed={profile.interests.includes(item)} onClick={() => update('interests',toggle(profile.interests,item))}>{item}</button>)}</div>
      </section>
      <section className="panel form"><h2>Учебный план</h2>
      <div className="field-grid">{number('count','Новых выражений в день',1,30)}{number('minutes','Минут на урок',5,90)}</div>
      <label>Режим формирования урока<select value={profile.mode} onChange={event => update('mode',event.target.value as Profile['mode'])}><option value="auto">Автоматический</option><option value="manual">Ручной</option><option value="mixed">Смешанный</option></select></label>
      {flag('reviews','Добавлять повторение в ежедневный урок')}{number('reviewLimit','Максимум повторений в уроке',1,30)}
      <details><summary>Доступные тренажёры</summary>{(Object.keys(drills) as Drill[]).filter(key => key !== 'ai').map(key => <label className="check" key={key}><input type="checkbox" checked={profile.drills.includes(key)} onChange={() => update('drills',toggle(profile.drills,key) as Drill[])}/>{drills[key]}</label>)}</details>
      </section>
      <section className="panel form"><h2>Внешний вид и подсказки</h2>
      <label>Тема<select value={profile.theme} onChange={event => update('theme',event.target.value as Profile['theme'])}><option value="dark">Тёмная</option><option value="light">Светлая</option><option value="system">Системная</option></select></label>
      {flag('ipa','Показывать IPA')}{flag('russian','Показывать русскую транскрипцию')}{flag('hints','Показывать подсказки в тренировках')}
      </section>
      <section className="panel form"><h2>Произношение</h2>
      <label>Вариант английского<select value={profile.accent} onChange={event => set(current => ({ ...current,profile:{ ...current.profile,accent:event.target.value as Profile['accent'],voice:'' } }))}><option value="en-US">Американский</option><option value="en-GB">Британский</option></select></label>
      <label>Локальный голос<select value={voices.some(voice => voice.voiceURI === profile.voice) ? profile.voice : ''} onChange={event => update('voice',event.target.value)}><option value="">Автоматически</option>{voices.map(voice => <option value={voice.voiceURI} key={voice.voiceURI}>{voice.name} · {voice.lang}</option>)}</select></label>
      {!voices.length && <p className="muted">На устройстве пока не найден локальный английский голос.</p>}
      <label>Скорость · {profile.rate.toFixed(1)}×<input type="range" min="0.5" max="1.5" step="0.1" value={profile.rate} onChange={event => update('rate',Number(event.target.value))}/></label>
      <button className="button" onClick={() => speak('Let’s give it a shot.',profile,false,notify)}><Icon name="sound" size={17}/> Проверить голос</button>
      </section>
      <section className="panel form"><h2>Данные на устройстве</h2>
      <p className="muted">{state.entries.length} записей в словаре · {state.sessions.length} завершённых уроков</p>
      <div className="actions"><button className="button" onClick={() => download(JSON.stringify(state,null,2),'english-on-repeat-backup.json')}>Экспорт резервной копии</button>
      <label className="file-control">Импорт копии<input type="file" accept=".json" onChange={event => { void restore(event.target.files?.[0]); event.target.value = '' }}/></label></div>
      {error && <p className="error" role="alert">{error}</p>}
      {replacement && <div className="message" role="alert"><p>Заменить текущие данные копией? В копии записей: {replacement.entries.length}.</p><div className="actions"><button className="button danger" onClick={() => { set(replacement); setName(replacement.profile.name); setReplacement(undefined); notify('Резервная копия восстановлена.') }}>Заменить данные</button><button className="button" onClick={() => setReplacement(undefined)}>Отмена</button></div></div>}
      <button className="button" onClick={() => {
        try {
          const recovery = protectedRaw ?? localStorage.getItem(storageKey + '.recovery')
          if (recovery) download(recovery,'english-on-repeat-recovery.json')
          else notify('Копии повреждённых данных нет.')
        } catch { notify('Хранилище недоступно.') }
      }}>Скачать данные для восстановления</button>
      {reset ? <div className="message" role="alert"><p>Удалить настройки, словарь, незавершённый урок и всю историю обучения с этого устройства?</p><div className="actions"><button className="button danger" onClick={() => {
        set(fresh()); setName(defaults.name); confirmReset(false); setReplacement(undefined)
        try {
          localStorage.removeItem(storageKey + '.recovery')
          if (protectedRaw !== undefined) { localStorage.removeItem(storageKey); window.location.reload(); return }
        } catch { notify('Не удалось очистить резерв восстановления.'); return }
        notify('Локальные данные сброшены.')
      }}>Да, сбросить всё</button><button className="button" onClick={() => confirmReset(false)}>Отмена</button></div></div> : <button className="button danger" onClick={() => confirmReset(true)}>Сбросить локальные данные</button>}
      </section>
      <section className="panel form"><h2>Будущие интеграции</h2><p className="muted">Все подключения требуют отдельного согласования.</p>
      {['Last.fm','Spotify','Поставщик текстов песен','Supabase','Cloudflare','ИИ-преподаватель','Уведомления'].map(item => <div className="goal-detail" key={item}><span>{item}</span><span className="pill">Не подключено</span></div>)}</section>
    </div>
  </>
}
