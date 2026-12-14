import { useState } from 'react'
import { categories, complete, day, levels, normalize } from '../domain/model.ts'
import type { Entry, Expression } from '../domain/model.ts'
import { addEntry, entryFor } from '../domain/learning.ts'
import { isDue, ratingLabels } from '../domain/review.ts'
import { download, exportDictionary, importDictionary, mergeEntries } from '../domain/storage.ts'
import { useApp } from '../ui/app-context.ts'
import { ExpressionCard, ExpressionForm } from '../ui/Expression.tsx'
import { Empty, Icon, Page } from '../ui/ui.tsx'
import { trackHref, wordHref } from '../ui/actions.ts'
const statusName = (entry: Entry) => isDue(entry) && entry.reviews.length ? 'На повторение' : { new:'Новое',learning:'Изучаю',mastered:'Освоено' }[entry.status]
export function Dictionary({ id }: { id?: string }) {
  const { state, set, tracks, notify } = useApp()
  const [query, search] = useState('')
  const [filter, setFilter] = useState({ category:'', level:'', status:'', track:'', artist:'', date:'', flags:'' })
  const [sort, sortBy] = useState('new')
  const [editing, edit] = useState(false)
  const [error, setError] = useState('')
  const [duplicate, setDuplicate] = useState<Entry>()
  const [confirm, confirmDelete] = useState(false)
  const entry = state.entries.find(item => item.id === id)
  function save(expression: Expression) {
    const other = entryFor(state.entries.filter(item => item.id !== id),expression.en)
    if (other) { setDuplicate(other); return }
    set(current => ({ ...current, entries: entry ? current.entries.map(item => item.id === id ? { ...item, expression } : item) : addEntry(current.entries, expression) }))
    edit(false); setDuplicate(undefined); notify('Карточка сохранена.')
  }
  async function importFile(file?: File) {
    if (!file) return
    try {
      if (file.size > 10 * 1024 * 1024 || !/\.(csv|json)$/i.test(file.name)) throw new Error('Выберите JSON или CSV размером до 10 МБ.')
      const entries = importDictionary(await file.text(),/\.csv$/i.test(file.name) ? 'CSV' : 'JSON')
      set(current => ({ ...current, entries: mergeEntries(current.entries,entries) }))
      setError(''); notify('Импортировано. Совпадающие записи объединены по контексту.')
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Не удалось прочитать словарь.') }
  }
  const duplicateMessage = duplicate && <div className="message" role="status">Такое выражение уже есть. <a href={wordHref(duplicate.id)}>Открыть запись</a></div>
  if (id) {
    if (!entry) return <Empty title="Запись не найдена"><a href="#/dictionary">К словарю</a></Empty>
    return <><a href="#/dictionary" className="text-link back">← Мой словарь</a><Page title="Карточка выражения" action={<div className="actions"><button className="button" onClick={() => edit(!editing)}>Редактировать</button><button className="button danger" onClick={() => confirmDelete(true)}>Удалить</button></div>}/>
      {confirm && <div className="panel form" role="alert"><p>Удалить «{entry.expression.en}» и историю его повторений?</p><div className="actions"><button className="button danger" onClick={() => {
        set(current => ({ ...current, entries: current.entries.filter(item => item.id !== id), queue: current.queue.filter(item => item !== entry.expression.id) }))
        window.location.hash = '#/dictionary'; notify('Запись удалена.')
      }}>Да, удалить</button><button className="button" onClick={() => confirmDelete(false)}>Отмена</button></div></div>}
      {duplicateMessage}{editing ? <ExpressionForm value={entry.expression} onSave={save} onCancel={() => edit(false)}/> : <ExpressionCard expression={entry.expression} save={false}/>}
      <div className="two-columns section"><section className="panel form"><h2>Учебная история</h2><p>{statusName(entry)} · {complete(entry) ? 'Разбор заполнен' : 'Ожидает разбора'}</p><p>Добавлено: {day(new Date(entry.added))}</p><p>Следующее повторение: {entry.due ?? 'доступно сейчас'}</p>
        <p>Повторений: {entry.reviews.length}</p>{entry.reviews.map(review => <div key={review.date}>{review.date} · {ratingLabels[review.rating]} · {review.days} дн.</div>)}</section>
        <section className="panel form"><h2>Контексты и источники</h2>{entry.contexts.length ? entry.contexts.map((context,index) => {
          const track = tracks.find(item => item.id === context.trackId)
          return <div className="inset" key={index}>{track && <a href={trackHref(track.id)}>{track.title} · {track.artist.name}</a>}{context.text && <p lang="en">{context.text}</p>}{context.source && <a href={context.source} target="_blank" rel="noreferrer">Источник</a>}<small>{day(new Date(context.date))}</small></div>
        }) : <p className="muted">Источник не указан.</p>}</section></div></>
  }
  const shown = state.entries.filter(item => {
    const { expression, contexts } = item
    const sources = tracks.filter(track => contexts.some(context => context.trackId === track.id) || track.id === expression.trackId)
    return normalize([expression.en,expression.ru,expression.meaning,...contexts.map(context => context.text)].join(' ')).includes(normalize(query))
      && (!filter.category || expression.category === filter.category) && (!filter.level || expression.level === filter.level)
      && (!filter.status || statusName(item) === filter.status) && (!filter.track || sources.some(track => track.id === filter.track))
      && (!filter.artist || sources.some(track => track.artist.name === filter.artist)) && (!filter.date || day(new Date(item.added)) === filter.date)
      && (filter.flags !== 'favorite' || item.favorite) && (filter.flags !== 'due' || isDue(item)) && (filter.flags !== 'pending' || !complete(item))
  }).sort((a,b) => sort === 'alphabet' ? a.expression.en.localeCompare(b.expression.en) : sort === 'due' ? (a.due ?? a.added).localeCompare(b.due ?? b.added) : b.added.localeCompare(a.added))
  return <>
    <Page title="Мой словарь" text="Ваши выражения, примеры и музыкальные контексты." action={<button className="button primary" onClick={() => edit(!editing)}><Icon name="plus"/> Добавить выражение</button>}/>
    {duplicateMessage}{editing && <ExpressionForm onSave={save} onCancel={() => edit(false)}/>}
    <div className="toolbar"><label className="search"><Icon name="search"/><input aria-label="Поиск по словарю" placeholder="Поиск на русском или английском" value={query} onChange={event => search(event.target.value)}/></label>
    <label className="inline-label">Сортировка<select value={sort} onChange={event => sortBy(event.target.value)}><option value="new">Сначала новые</option><option value="alphabet">По алфавиту</option><option value="due">По дате повторения</option></select></label></div>
    <details className="panel filter-panel"><summary>Фильтры и перенос данных</summary><div className="field-grid">
      {([['category','Категория',categories],['level','Уровень',levels],['status','Статус',['Новое','Изучаю','На повторение','Освоено']],['artist','Исполнитель',[...new Set(tracks.map(track => track.artist.name))]]] as const).map(([key,title,options]) => <label key={key}>{title}<select value={filter[key]} onChange={event => setFilter({ ...filter,[key]:event.target.value })}><option value="">Все</option>{options.map(item => <option key={item}>{item}</option>)}</select></label>)}
      <label>Композиция<select value={filter.track} onChange={event => setFilter({ ...filter, track:event.target.value })}><option value="">Все</option>{tracks.map(track => <option value={track.id} key={track.id}>{track.title}</option>)}</select></label>
      <label>Дата добавления<input type="date" value={filter.date} onChange={event => setFilter({ ...filter,date:event.target.value })}/></label>
      <label>Подборка<select value={filter.flags} onChange={event => setFilter({ ...filter,flags:event.target.value })}><option value="">Все</option><option value="favorite">Избранное</option><option value="due">Пора повторить</option><option value="pending">Ожидает разбора</option></select></label>
    </div><div className="actions">{(['JSON','CSV'] as const).map(format => <button key={format} className="button" onClick={() => download(exportDictionary(state.entries,format),'dictionary.' + format.toLowerCase(),format === 'CSV' ? 'text/csv;charset=utf-8' : undefined)}>Экспорт {format}</button>)}
      <label className="file-control">Импорт JSON или CSV<input type="file" accept=".json,.csv" onChange={event => { void importFile(event.target.files?.[0]); event.target.value = '' }}/></label></div>{error && <p className="error" role="alert">{error}</p>}</details>
    {shown.length ? <div className="panel track-list">{shown.map(item => <div className="word-row" key={item.id}>
      <a href={wordHref(item.id)}><b lang="en">{item.expression.en}</b><small>{item.expression.ru || 'Ожидает разбора'}</small></a>
      <div className="entry-status"><span className="pill">{statusName(item)}</span><small>{item.expression.level} · {item.due ?? day(new Date(item.added))}</small></div>
      <button className={'icon-button' + (item.favorite ? ' selected' : '')} aria-label={'Избранное: ' + item.expression.en} aria-pressed={item.favorite} onClick={() => set(current => ({ ...current, expressionFavorites: item.favorite ? current.expressionFavorites.filter(id => id !== item.expression.id) : current.expressionFavorites, entries: current.entries.map(entry => entry.id === item.id ? { ...entry,favorite:!entry.favorite } : entry) }))}><Icon name="heart"/></button>
    </div>)}</div> : <Empty title={state.entries.length ? 'Совпадений нет' : 'Словарь пока пуст'}>{state.entries.length ? 'Попробуйте изменить фильтры.' : <a className="text-link" href="#/music">Найти выражения в музыке <Icon name="arrow" size={16}/></a>}</Empty>}
  </>
}
