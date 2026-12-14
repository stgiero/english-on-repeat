import type { FormEvent, ReactNode } from 'react'
import { useState } from 'react'
import { categories, emptyExpression, levels } from '../domain/model.ts'
import type { Context, Expression } from '../domain/model.ts'
import { addEntry, entryFor } from '../domain/learning.ts'
import { useApp } from './app-context.ts'
import { Icon } from './ui.tsx'
import { drillHref, speak, wordHref } from './actions.ts'

export function SaveExpression({ expression, context, label = 'В словарь', favorite = false }: { expression: Expression; context?: Context; label?: string; favorite?: boolean }) {
  const { state, set, notify } = useApp()
  const [dialog, show] = useState(false)
  const existing = entryFor(state.entries, expression.en)
  const save = (merge: boolean) => {
    set(current => {
      const entries = addEntry(current.entries, expression, context, merge)
      return { ...current, entries: favorite ? entries.map(entry => entryFor(entries, expression.en)?.id === entry.id ? { ...entry, favorite: true } : entry) : entries }
    })
    show(false)
    notify(merge ? 'Контекст сохранён в словаре.' : 'Выражение добавлено в словарь.')
  }
  return <><button className="button" type="button" onClick={() => existing ? show(true) : save(false)}><Icon name="plus" size={16}/>{label}</button>
    {dialog && existing && <div className="message" role="status"><p>Это выражение уже есть в словаре.</p><div className="actions"><a className="button" href={wordHref(existing.id)} onClick={() => show(false)}>Открыть запись</a>{context && <button className="button" onClick={() => save(true)}>Добавить контекст</button>}<button className="button" onClick={() => show(false)}>Закрыть</button></div></div>}</>
}
export function ExpressionCard({ expression, actions, save = true }: { expression: Expression; actions?: ReactNode; save?: boolean }) {
  const { state, set, notify, tracks } = useApp()
  const [created] = useState(() => new Date().toISOString())
  const { profile } = state
  const track = tracks.find(item => item.id === expression.trackId)
  const example = expression.examples[0]
  const stored = state.entries.find(entry => entry.expression.id === expression.id)
  const favorite = stored?.favorite ?? state.expressionFavorites.includes(expression.id)
  const context = track ? { trackId: track.id, text: track.source.canStore ? track.lines.find(line => line.toLowerCase().includes(expression.en.toLowerCase())) ?? '' : '', source: track.url ?? track.source.url, date: created } : undefined
  function section(title: string, value: string) {
    return value && <details><summary>{title}</summary><p>{value}</p></details>
  }
  return <article className="panel expression">
    <div className="actions"><span className="pill accent">{expression.level}</span><span className="pill">{expression.category}</span>{!expression.ru && <span className="pill warning">Ожидает разбора</span>}</div>
    <h2 lang="en">{expression.en}</h2>
    <div className="phonetics">{profile.ipa && expression.ipa && <span>{expression.ipa}</span>}{profile.russian && expression.russian && <span>{expression.russian}</span>}</div>
    <div className="actions audio"><button className="button" onClick={() => speak(expression.en,profile,false,notify)}><Icon name="sound" size={17}/> Слушать</button><button className="button" onClick={() => speak(expression.en,profile,true,notify)}>Медленно</button></div>
    {expression.ru && <p className="translation">{expression.ru}</p>}
    {expression.extra && <p className="muted">{expression.extra}</p>}
    {expression.meaning && <p>{expression.meaning}</p>}
    {example && <div className="example"><strong lang="en">{example.en}</strong><span>{example.ru}</span></div>}
    <div className="details">
      {section('Как говорят носители', [expression.usage, expression.frequency, expression.region].filter(Boolean).join(' '))}
      {expression.examples.length > 0 && <details><summary>Примеры и диалог</summary>{expression.examples.map(item => <div className="example" key={item.en}><small>{item.context}</small><strong lang="en">{item.en}</strong><span>{item.ru}</span><button className="icon-button" aria-label="Озвучить пример" onClick={() => speak(item.en,profile,false,notify)}><Icon name="sound" size={17}/></button></div>)}{expression.dialogue && <><p className="dialogue" lang="en">{expression.dialogue}</p><button className="button" onClick={() => speak(expression.dialogue,profile,false,notify)}><Icon name="sound" size={17}/> Слушать диалог</button></>}</details>}
      {section('Особенности произношения', expression.pronunciation)}{section('Грамматика', expression.grammar)}{section('Синонимы и варианты', expression.alternatives)}{section('Типичные ошибки', expression.mistake)}
      {(track || expression.music) && <details><summary>Музыкальный контекст</summary><p>{expression.music}</p>{track && <a href={'#/music/' + track.id}>{track.title} · {track.artist.name}</a>}{context?.text && <p lang="en">{context.text}</p>}</details>}
    </div>
    <div className="actions">
      {save && <SaveExpression expression={expression} context={context} favorite={favorite}/>}
      <button className={'button' + (favorite ? ' selected' : '')} aria-pressed={favorite} onClick={() => set(current => ({ ...current, expressionFavorites: favorite ? current.expressionFavorites.filter(id => id !== expression.id) : [...new Set([...current.expressionFavorites,expression.id])], entries: current.entries.map(entry => entry.expression.id === expression.id ? { ...entry, favorite: !favorite } : entry) }))}><Icon name="heart" size={17}/> Избранное</button>
      {expression.ru && <a className="button" href={drillHref('cards', expression.id)}>Тренировать</a>}
      {actions}
    </div>
  </article>
}
const fields: [keyof Expression, string][] = [
  ['ru','Перевод'],['ipa','IPA'],['russian','Русская транскрипция'],['meaning','Значение'],
  ['extra','Дополнительные значения'],['usage','Стиль и употребление'],['grammar','Грамматика'],['alternatives','Синонимы и варианты'],['mistake','Типичные ошибки'],['pronunciation','Произношение в речи'],['region','Региональные различия'],['frequency','Распространённость и источник'],['dialogue','Мини-диалог'],['music','Музыкальный контекст'],
]
export function ExpressionForm({ value, onSave, onCancel }: { value?: Expression; onSave: (expression: Expression) => void; onCancel?: () => void }) {
  const [draft, setDraft] = useState(() => value ?? emptyExpression())
  const [examples, setExamples] = useState(() => value?.examples ?? [])
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!draft.en.trim()) return
    onSave({ ...draft, en: draft.en.trim(), examples: examples.filter(item => item.en.trim() && item.ru.trim()) })
  }
  return <form className="panel form" onSubmit={submit}>
    <label>Английское выражение или базовая форма<input required maxLength={2000} value={draft.en} onChange={event => setDraft({ ...draft, en: event.target.value })}/></label>
    <div className="field-grid">
      <label>Категория<select value={draft.category} onChange={event => setDraft({ ...draft, category: event.target.value as Expression['category'] })}>{categories.map(item => <option key={item}>{item}</option>)}</select></label>
      <label>Уровень CEFR<select value={draft.level} onChange={event => setDraft({ ...draft, level: event.target.value as Expression['level'] })}>{levels.map(item => <option key={item}>{item}</option>)}</select></label>
      {fields.slice(0,4).map(([key,title]) => <label key={key}>{title}<input value={String(draft[key] ?? '')} onChange={event => setDraft({ ...draft, [key]: event.target.value })}/></label>)}
    </div>
    <details><summary>Дополнительные поля карточки</summary><div className="field-grid">{fields.slice(4).map(([key,title]) => <label key={key}>{title}<textarea rows={2} value={String(draft[key] ?? '')} onChange={event => setDraft({ ...draft, [key]: event.target.value })}/></label>)}</div>
    <h3>Примеры</h3>{examples.map((item,index) => <div className="field-grid" key={index}>{([['en','Пример'],['ru','Перевод'],['context','Ситуация']] as const).map(([key,title]) => <label key={key}>{title}<input value={item[key]} onChange={event => setExamples(examples.map((other,i) => i === index ? { ...other, [key]: event.target.value } : other))}/></label>)}<button type="button" className="button" onClick={() => setExamples(examples.filter((_,i) => i !== index))}>Убрать пример</button></div>)}
    <button className="button" type="button" onClick={() => setExamples([...examples,{ en:'',ru:'',context:'' }])}>Ещё пример</button></details>
    <div className="actions"><button className="button primary" type="submit">Сохранить</button>{onCancel && <button type="button" className="button" onClick={onCancel}>Отмена</button>}</div>
  </form>
}
