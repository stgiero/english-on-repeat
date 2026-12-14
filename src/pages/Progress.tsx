import { useState } from 'react'
import { day, drills } from '../domain/model.ts'
import { streak } from '../domain/learning.ts'
import { isDue } from '../domain/review.ts'
import { useApp } from '../ui/app-context.ts'
import { Empty, Icon, Page, ProgressBar } from '../ui/ui.tsx'

export function Progress() {
  const { state, expressions } = useApp()
  const [period, choose] = useState(7)
  const allDates = [...state.sessions.map(item => item.date), ...state.entries.map(item => day(new Date(item.added))), ...state.results.map(item => item.date)].sort()
  const today = day()
  const [todayDate] = useState(() => new Date())
  const duration = period || Math.max(1, allDates[0] ? Math.round((Date.parse(today) - Date.parse(allDates[0])) / 864e5) + 1 : 7)
  const step = duration > 60 ? Math.ceil(duration / 28) : 1
  const days = Array.from({ length: Math.ceil(duration / step) }, (_, index) => {
    const date = new Date(todayDate)
    date.setDate(date.getDate() - Math.max(0,duration - 1 - index * step))
    const end = new Date(date)
    end.setDate(end.getDate() + step - 1)
    return { start: day(date), end: day(end), label: date.toLocaleDateString('ru-RU',{ day:'numeric', month:'short' }) }
  })
  const results = state.results.filter(item => item.date >= (days[0]?.start ?? today))
  const checked = results.filter(result => result.drill !== 'cards' && result.drill !== 'speak')
  const rate = checked.length ? Math.round(100 * checked.filter(result => result.correct).length / checked.length) : undefined
  const learned = new Set(state.sessions.flatMap(session => session.learned))
  const todayLearned = new Set(state.sessions.filter(session => session.date === today).flatMap(session => session.learned)).size
  const uniqueTracks = new Set(state.sessions.flatMap(session => session.tracks))
  const time = state.sessions.reduce((sum,session) => sum + session.seconds,0)
    + state.results.filter(result => result.inLesson === false || result.inLesson === undefined && !state.sessions.some(session => session.date === result.date && session.learned.includes(result.expression))).reduce((sum,result) => sum + result.seconds,0)
  const stats = [
    ['Изучено выражений',learned.size],['В словаре',state.entries.length],['Освоено',state.entries.filter(entry => entry.status === 'mastered').length],
    ['Пора повторить',state.entries.filter(entry => entry.expression.ru && isDue(entry)).length],['Своих фрагментов',state.entries.flatMap(entry => entry.contexts).filter(item => item.manual).length],
    ['Изучено композиций',uniqueTracks.size],['Серия, дней',streak(state)],['Правильных ответов',rate === undefined ? '—' : rate + '%'],['Время занятий', Math.floor(time / 60) + ' мин'],
  ]
  const errors = [...new Set(results.filter(item => !item.correct).map(item => item.expression))].map(id => ({
    id, count: results.filter(item => item.expression === id && !item.correct).length,
    name: expressions.find(item => item.id === id)?.en ?? results.find(item => item.expression === id)?.label,
  })).sort((a,b) => b.count - a.count)
  const bars = days.map((date,index) => {
    const additions = state.entries.filter(item => day(new Date(item.added)) <= date.end).length
    const reviewed = state.entries.flatMap(item => item.reviews).filter(item => item.date >= date.start && item.date <= date.end).length
    const studied = new Set(state.sessions.filter(item => item.date >= date.start && item.date <= date.end).flatMap(item => item.learned)).size
    return { ...date, additions, reviewed, studied, index }
  })
  const max = Math.max(1,...bars.map(item => Math.max(item.additions,item.studied,item.reviewed)))
  return <>
    <Page title="Мой прогресс" text="Статистика по вашим занятиям, ответам и повторениям."/>
    <div className="stat-grid">{stats.map(([label,value]) => <div key={label} className="panel stat"><span>{label}</span><strong>{value}</strong></div>)}</div>
    <section className="panel form section"><div className="section-title"><h2>Динамика обучения</h2><div className="chips">{[[7,'Неделя'],[30,'Месяц'],[0,'Всё время']].map(([value,label]) => <button key={value} className={'chip' + (period === value ? ' selected' : '')} aria-pressed={period === value} onClick={() => choose(Number(value))}>{label}</button>)}</div></div>
      <div className="chart" role="img" aria-label="График размера словаря, изученных выражений и повторений">{bars.map(item => <div key={item.start} className="chart-group" title={item.label + ': ' + item.additions + ' в словаре, ' + item.studied + ' изучено, ' + item.reviewed + ' повторено'}>
        <i style={{ height: Math.max(1,item.additions / max * 100) + '%' }}/><i style={{ height: Math.max(1,item.studied / max * 100) + '%' }}/><i style={{ height: Math.max(1,item.reviewed / max * 100) + '%' }}/>
      </div>)}</div><div className="chart-labels"><span>{days[0]?.label}</span><span>{days.at(-1)?.label}</span></div>
      <div className="actions"><span className="legend">Словарь</span><span className="legend">Изучение</span><span className="legend">Повторение</span></div>
      <details><summary>Данные графика</summary>{bars.map(item => <p key={item.start}>{item.label} · словарь {item.additions} · изучено {item.studied} · повторено {item.reviewed}</p>)}</details>
    </section>
    <div className="two-columns section">
      <section className="panel form"><h2><Icon name="target"/> Ежедневная цель</h2><p>{todayLearned} из {state.profile.count} выражений сегодня</p><ProgressBar value={todayLearned} max={state.profile.count} label="Выражения за сегодня"/>
      <h3>История уроков</h3>{state.sessions.length ? [...state.sessions].reverse().map((session,i) => <p key={i}>{session.date} · {session.learned.length} выражений · {Math.round(session.seconds / 60)} мин</p>) : <p className="muted">Завершённых уроков пока нет.</p>}</section>
      <section className="panel form"><h2>Результаты упражнений</h2>{results.length ? Object.entries(drills).filter(([id]) => results.some(result => result.drill === id)).map(([id,label]) => {
        const items = results.filter(result => result.drill === id)
        return <p key={id}>{label} · {items.filter(item => item.correct).length} из {items.length}{id === 'cards' || id === 'speak' ? ' · самооценка' : ''}</p>
      }) : <p className="muted">За выбранный период ответов пока нет.</p>}
      {results.length > 0 && <details><summary>Отдельные ответы</summary>{[...results].reverse().map(item => <p key={item.key}>{item.date} · {drills[item.drill]} · {item.label} · {item.correct ? 'верно / уверенно' : 'нужна практика'}</p>)}</details>}</section>
      <section className="panel form"><h2>Категории в словаре</h2>{state.entries.length ? [...new Set(state.entries.map(entry => entry.expression.category))].map(category => <p key={category}>{category} · {state.entries.filter(item => item.expression.category === category).length}</p>) : <p className="muted">Словарь пока пуст.</p>}</section>
      {errors.length ? <section className="panel form"><h2>Стоит потренировать</h2>{errors.slice(0,8).map(item => <p key={item.id}><a href={'#/practice/cards/' + item.id}>{item.name}</a> · {item.count} затруднений</p>)}</section> : <Empty title="Нет отмеченных затруднений">Здесь появятся выражения, в которых вы ошибались.</Empty>}
    </div>
  </>
}
