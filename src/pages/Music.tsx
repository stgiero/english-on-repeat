import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { day, emptyExpression, normalize, toggle } from '../domain/model.ts'
import type { Expression, State, Track } from '../domain/model.ts'
import { addEntry, entryFor, planTrack, queueExpression } from '../domain/learning.ts'
import { matchPrepared, materialProvider, userSource } from '../domain/sources.ts'
import { useApp } from '../ui/app-context.ts'
import { ExpressionCard, ExpressionForm, SaveExpression } from '../ui/Expression.tsx'
import { Cover, Empty, Icon, Page } from '../ui/ui.tsx'
import { drillHref, speak, trackHref, wordHref } from '../ui/actions.ts'
const filters = ['Все композиции','Недавно прослушанные','Часто прослушиваемые','Не изученные','В процессе','Изученные','Избранные']
const studied = (state: State, track: Track) => state.sessions.some(session => session.tracks.includes(track.id))
const inProgress = (state: State, track: Track) => state.lesson?.phase !== 'done' && state.lesson?.tracks.includes(track.id) || state.entries.some(entry => entry.contexts.some(context => context.trackId === track.id))
export function Music() {
  const { state, set, tracks, expressions, notify } = useApp()
  const [now] = useState(Date.now)
  const [query, search] = useState('')
  const [filter, setFilter] = useState(filters[0])
  const [sort, sortBy] = useState('recent')
  const [adding, add] = useState(false)
  const [error, setError] = useState('')
  const shown = tracks.filter(track => {
    if (!normalize(track.title + ' ' + track.artist.name + ' ' + (track.album ?? '')).includes(normalize(query))) return false
    switch (filter) {
      case 'Недавно прослушанные': return track.listened && now - Date.parse(track.listened) <= 7 * 864e5
      case 'Часто прослушиваемые': return (track.plays ?? 0) >= 10
      case 'Не изученные': return !studied(state,track) && !inProgress(state,track)
      case 'В процессе': return !studied(state,track) && inProgress(state,track)
      case 'Изученные': return studied(state,track)
      case 'Избранные': return state.favorites.includes(track.id)
      default: return true
    }
  }).sort((a,b) => sort === 'plays' ? (b.plays ?? 0) - (a.plays ?? 0) : sort === 'title' ? a.title.localeCompare(b.title) : (b.listened ?? '').localeCompare(a.listened ?? ''))
  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const get = (key: string) => String(data.get(key) ?? '').trim()
    const title = get('title'), artist = get('artist'), url = get('url')
    if (!title || !artist || (url && !/^https?:\/\/[^\s]+$/i.test(url))) { setError('Укажите название, исполнителя и корректную ссылку HTTP или HTTPS.'); return }
    const original = tracks.find(track => normalize(track.title) === normalize(title) && normalize(track.artist.name) === normalize(artist))
    if (original) { window.location.hash = trackHref(original.id); return }
    const track: Track = { id: crypto.randomUUID(), title, artist: { name: artist }, album: get('album'), color: 'teal', url: url || undefined, source: userSource, lines: [] }
    set(current => planTrack({ ...current, customTracks: [...current.customTracks,track] },track.id,expressions))
    notify('Композиция включена в учебный план.')
    window.location.hash = trackHref(track.id)
  }
  return <>
    <Page title="Моя музыка" text="Выбирайте композиции и находите выражения для уроков." action={<button className="button primary" onClick={() => add(!adding)}><Icon name="plus"/> Добавить композицию</button>}/>
    <p className="message">История прослушиваний демонстрационная. Вымышленные композиции и исполнители отмечены в каталоге.</p>
    {adding && <form className="panel form" onSubmit={create}><div className="field-grid">
      <label>Композиция<input required name="title" maxLength={120}/></label><label>Исполнитель<input required name="artist" maxLength={120}/></label>
      <label>Альбом<input name="album" maxLength={120}/></label><label>Ссылка на оригинал<input name="url" type="url"/></label></div>
      {error && <p role="alert">{error}</p>}<button className="button primary">Добавить в учебный план</button></form>}
    <div className="toolbar"><label className="search"><Icon name="search"/><input aria-label="Поиск музыки" placeholder="Композиция или исполнитель" value={query} onChange={event => search(event.target.value)}/></label>
      <label className="inline-label">Сортировка<select value={sort} onChange={event => sortBy(event.target.value)}><option value="recent">По дате</option><option value="plays">По прослушиваниям</option><option value="title">По названию</option></select></label></div>
    <div className="chips">{filters.map(item => <button key={item} className={'chip' + (filter === item ? ' selected' : '')} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>)}</div>
    {!shown.length ? <Empty title="Композиции не найдены">Попробуйте другой запрос или фильтр.</Empty> : <div className="panel track-list">{shown.map(track => {
      const count = state.entries.filter(entry => entry.contexts.some(context => context.trackId === track.id)).length
      return <div className="track-row" key={track.id}>
        <a className="track-main" href={trackHref(track.id)}><Cover track={track}/><span><b>{track.title}</b><small>{track.artist.name}{track.album && ' · ' + track.album}</small></span></a>
        <span className="track-meta">{track.plays !== undefined ? track.plays + ' просл. · ' + day(new Date(track.listened ?? '')) : 'Добавлено вручную'}<small>{track.source.kind === 'original' ? 'Демо · ' : ''}{studied(state,track) ? 'Изучена' : inProgress(state,track) ? 'В процессе' : 'Не изучена'} · {count} в словаре</small></span>
        {track.url && <a className="text-link" href={track.url} target="_blank" rel="noreferrer">Оригинал</a>}
        <button className={'icon-button' + (state.favorites.includes(track.id) ? ' selected' : '')} aria-label={'Избранное: ' + track.title} aria-pressed={state.favorites.includes(track.id)} onClick={() => set(current => ({ ...current, favorites: toggle(current.favorites,track.id) }))}><Icon name="heart"/></button>
        <button className={'icon-button' + (state.plannedTracks.includes(track.id) ? ' selected' : '')} aria-label={'В учебный план: ' + track.title} aria-pressed={state.plannedTracks.includes(track.id)} onClick={() => set(current => planTrack(current,track.id,expressions))}><Icon name="plus"/></button>
      </div>
    })}</div>}
  </>
}
export function TrackPage({ id }: { id: string }) {
  const { tracks, state, set, notify, expressions } = useApp()
  const track = tracks.find(item => item.id === id)
  const [created] = useState(() => new Date().toISOString())
  const passage = useRef<HTMLDivElement>(null)
  const [text, setText] = useState('')
  const [rows, setRows] = useState<number[]>([])
  const [manual, setManual] = useState(false)
  const [analysis, setAnalysis] = useState(false)
  const [editing, setEditing] = useState(false)
  const [consent, setConsent] = useState(false)
  const [candidate, setCandidate] = useState<Expression | null>(null)
  const [focused, focusExpression] = useState<Expression | null>(null)
  useEffect(() => {
    function selectionChanged() {
      const selection = window.getSelection()
      const target = passage.current
      if (!selection?.anchorNode || !selection.focusNode || !target?.contains(selection.anchorNode) || !target.contains(selection.focusNode)) return
      const value = selection.toString().trim()
      if (!value) return
      setRows([]); setText(value); setManual(false); setAnalysis(false); setCandidate(null); setEditing(false)
    }
    document.addEventListener('selectionchange',selectionChanged)
    return () => document.removeEventListener('selectionchange',selectionChanged)
  },[])
  if (!track) return <Empty title="Композиция не найдена"><a href="#/music">К музыке</a></Empty>
  const source = materialProvider.getSource(track)
  const suggested = expressions.filter(item => item.trackId === id && item.id.startsWith('demo-'))
  const prior = state.entries.filter(entry => entry.contexts.some(context => context.trackId === id))
  const fragment = text.trim()
  const context = { text: source.canStore ? fragment : '', trackId: id, date: created, manual: true, source: track.url ?? source.url }
  const normalized = normalize(fragment)
  const matches = matchPrepared(suggested,fragment)
  const canSave = Boolean(fragment && fragment.length <= 2000 && (!manual || consent) && (source.canStore || context.source))
  function update(value: string, isManual: boolean) { setText(value); setManual(isManual); setAnalysis(false); setCandidate(null); setEditing(false) }
  function capture() {
    const selection = window.getSelection()
    if (selection?.anchorNode && selection.focusNode && passage.current?.contains(selection.anchorNode) && passage.current.contains(selection.focusNode) && selection.toString().trim()) {
      setRows([])
      update(selection.toString().trim(),false)
    }
  }
  function queue() {
    if (!canSave) return
    const exact = suggested.find(expression => normalize(expression.en) === normalized)
    const expression = exact ?? { ...emptyExpression(fragment), trackId: id }
    set(current => {
      const entries = addEntry(current.entries,expression,context,true)
      const saved = entryFor(entries,expression.en)?.expression
      return saved ? queueExpression({ ...current,entries },saved.id,[...expressions,saved]) : current
    })
    notify('Фрагмент сохранён и включён в ближайший урок.')
  }
  return <>
    <a className="text-link back" href="#/music">← Моя музыка</a>
    <div className="track-heading"><Cover track={track}/><Page title={track.title} text={track.artist.name + (track.album ? ' · ' + track.album : '')}/></div>
    <div className="actions"><button className={'button' + (state.plannedTracks.includes(id) ? ' selected' : '')} aria-pressed={state.plannedTracks.includes(id)} onClick={() => set(current => planTrack(current,id,expressions))}><Icon name="plus"/> {state.plannedTracks.includes(id) ? 'В учебном плане' : 'В учебный план'}</button>
      {track.url && <a className="button" href={track.url} rel="noreferrer" target="_blank">Оригинальная композиция</a>}
      {track.plays !== undefined && <span className="pill">Демо · {track.plays} прослушиваний · {day(new Date(track.listened ?? ''))}</span>}</div>
    <div className="two-columns section">
      <section className="panel form">
        <h2>Учебный текст</h2><p className="muted">{source.label}. {source.kind === 'original' ? 'Композиция и исполнитель вымышлены. Выделите текст или выберите строки кнопками.' : 'Вставляйте только фрагменты, которые вы вправе использовать.'}</p>
        <div className="lyrics" ref={passage} lang="en" onPointerUp={() => window.setTimeout(capture,0)} onTouchEnd={() => window.setTimeout(capture,200)} onContextMenu={() => window.setTimeout(capture,0)}>
          {track.lines.map((line,index) => <div key={line} className={rows.includes(index) ? 'line marked' : 'line'}><button type="button" className="line-toggle" aria-label={'Выбрать строку ' + (index + 1)} aria-pressed={rows.includes(index)} onClick={() => {
            const next = rows.includes(index) ? rows.filter(row => row !== index) : [...rows,index].sort((a,b) => a-b)
            setRows(next); update(next.map(row => track.lines[row]).join('\n'),false)
          }}>{String(index + 1).padStart(2,'0')}</button><span>{line}</span>{'\n'}</div>)}
        </div>
        {track.lines.length > 0 && <button className="button" type="button" onClick={capture}>Использовать выделение</button>}
        <label>Фрагмент для изучения<textarea rows={3} maxLength={2000} placeholder="Выделите текст, выберите строки или вставьте фрагмент" value={text} onChange={event => { setRows([]); update(event.target.value,true) }}/></label>
        {manual && fragment && <label className="check"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)}/> У меня есть право сохранить этот фрагмент.</label>}
        {fragment && <div className="actions">
          {canSave && <SaveExpression expression={suggested.find(item => normalize(item.en) === normalized) ?? { ...emptyExpression(source.canStore ? fragment : 'Фрагмент из источника'), trackId: id }} context={context} label="Сохранить как есть"/>}
          <button type="button" className="button" onClick={() => setAnalysis(!analysis)}>Разобрать и перевести</button>
          <button type="button" className="button" onClick={() => speak(fragment,state.profile,false,notify)}><Icon name="sound" size={17}/> Слушать</button>
          <button type="button" className="button" disabled={!canSave} onClick={queue}>В ближайший урок</button>
          <button type="button" className="button" disabled={!canSave} onClick={() => { setCandidate({ ...emptyExpression(fragment), trackId: id }); setEditing(true) }}>Заполнить карточку</button>
        </div>}
        {analysis && <div className="inset"><h3>Подготовленный разбор</h3>{matches.length ? matches.map(item => <div key={item.id} className="analysis-row"><strong lang="en">{item.en}</strong><span>{item.ru}</span><small>{item.grammar}</small><div className="actions">{canSave && <SaveExpression expression={item} context={context}/>}<a className="button" href={drillHref('cards',item.id)}>Упражнение</a></div></div>) : <p>Для этого фрагмента готового разбора пока нет.</p>}
        <p className="muted">Свободный перевод, разбор грамматики, сленга и переносного смысла произвольного текста станут доступны после подключения ИИ.</p></div>}
      </section>
      <section className="panel form"><h2>Учебные выражения</h2>{suggested.length ? suggested.map(item => <button className="word-row" key={item.id} onClick={() => focusExpression(focused?.id === item.id ? null : item)}><span><b lang="en">{item.en}</b><small>{item.ru}</small></span><Icon name="chevron" size={17}/></button>) : <p className="muted">Добавьте фрагмент, чтобы создать свою карточку.</p>}
      <h3>Из этой композиции в словаре</h3>{prior.length ? prior.map(entry => <a key={entry.id} href={wordHref(entry.id)}>{entry.expression.en}</a>) : <p className="muted">Сохранённых выражений пока нет.</p>}</section>
    </div>
    {editing && candidate && <ExpressionForm value={candidate} onCancel={() => setEditing(false)} onSave={expression => {
      if (!canSave) return
      set(current => ({ ...current, entries: addEntry(current.entries,expression,context,true) }))
      setEditing(false); notify('Карточка и контекст сохранены.')
    }}/>}
    {focused && <ExpressionCard key={focused.id} expression={focused}/>}
  </>
}
