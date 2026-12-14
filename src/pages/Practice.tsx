import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { day, drills } from '../domain/model.ts'
import type { Drill, Entry, Expression, Rating } from '../domain/model.ts'
import { answerMatches, recordResult } from '../domain/learning.ts'
import { isDue, ratingLabels, schedule } from '../domain/review.ts'
import { question, supports } from '../domain/exercises.ts'
import { useApp } from '../ui/app-context.ts'
import { Empty, Icon, Page, ProgressBar } from '../ui/ui.tsx'
import { drillHref, speak } from '../ui/actions.ts'
import type { IconName } from '../ui/ui.tsx'
const drillIcons: Record<Drill, IconName> = { cards:'book',quiz:'target',gap:'lesson',translate:'loop',listen:'sound',speak:'wave',speed:'bolt',order:'music',ai:'spark' }
const descriptions: Record<Drill,string> = { cards:'Вспомните перевод и оцените себя.',quiz:'Выберите перевод, выражение или контекст.',gap:'Верните выражение в предложение.',translate:'Сверьте перевод с учебным вариантом.',listen:'Послушайте и распознайте выражение.',speak:'Повторите за образцом.',speed:'Проверьте себя с таймером.',order:'Соберите предложение из слов.',ai:'Разговорная практика после подключения ИИ.' }

export function RatingCard({ entry, next, standalone = false }: { entry: Entry; next: () => void; standalone?: boolean }) {
  const { state, set, notify } = useApp()
  const [reveal, flip] = useState(false)
  const locked = entry.reviews.at(-1)?.date === day()
  function rate(rating: Rating) {
    set(current => ({ ...current, entries: current.entries.map(item => item.id === entry.id ? schedule(item,rating) : item) }))
    next()
  }
  return <section className="panel workout"><span className="pill accent">Интервальное повторение</span><h2 lang="en">{entry.expression.en}</h2><div className="actions"><button className="button" onClick={() => speak(entry.expression.en,state.profile,false,notify)}><Icon name="sound" size={17}/> Слушать</button><button className="button" onClick={() => flip(!reveal)}>{reveal ? 'Скрыть ответ' : 'Показать ответ'}</button></div>
    {reveal && <><p className="translation">{entry.expression.ru}</p>{state.profile.ipa && <p>{entry.expression.ipa}</p>}{state.profile.russian && <p>{entry.expression.russian}</p>}{!locked ? <div className="actions">{(Object.keys(ratingLabels) as Rating[]).map(rating => <button className="button" key={rating} onClick={() => rate(rating)}>{ratingLabels[rating]}</button>)}</div> : <p>Оценка на сегодня уже сохранена.</p>}</>}
    <button className="button" onClick={next}>{standalone ? 'Следующая карточка' : 'Пропустить'}</button>
  </section>
}

export function DrillCard({ item, mode, pool, next, reverse = false, variant = 'meaning', timer = false, inLesson = false }: { item: Expression; mode: Drill; pool: Expression[]; next: (correct: boolean) => void; reverse?: boolean; variant?: string; timer?: boolean; inLesson?: boolean }) {
  const { state, set, notify } = useApp()
  const [start] = useState(Date.now)
  const [input, setInput] = useState('')
  const [picked, pick] = useState<number[]>([])
  const [result, setResult] = useState<boolean | null>(null)
  const [hint, showHint] = useState(false)
  const [seconds, count] = useState(15)
  const { prompt, answers, options } = question(item,mode,reverse,variant,pool)
  const words = mode === 'order' ? (item.examples[0]?.en.split(/\s+/) ?? []).map((word,i) => ({ word,i })).sort((a,b) => a.word.localeCompare(b.word)) : []
  const audio = mode === 'listen' && variant === 'sentence' ? item.examples[0]?.en ?? item.en : item.en
  const subjective = mode === 'cards' || mode === 'speak'
  const voice = mode === 'listen' || subjective
  const timed = mode === 'speed' && timer
  function evaluate(correct: boolean) {
    setResult(correct)
    const date = day()
    const key = [date,mode,item.id].join(':')
    const seconds = Math.max(1,Math.min(180,Math.floor((Date.now() - start) / 1000)))
    set(current => recordResult(current,{ key,expression:item.id,label:item.en,drill:mode,correct,date,seconds,inLesson }))
  }
  useEffect(() => {
    if (!timed || result !== null) return
    const interval = setInterval(() => count(value => Math.max(0,value - 1)),1000)
    return () => clearInterval(interval)
  }, [timed,result])
  const expired = timed && seconds === 0 && result === null
  return <section className="panel workout">
    <div className="actions"><span className="pill accent">{drills[mode]}</span>{timed && <span className="pill">{seconds} с</span>}</div>
    <h2 lang={mode === 'listen' || mode === 'translate' && !reverse || mode === 'order' || mode !== 'translate' && reverse ? undefined : 'en'}>{mode === 'speak' ? item.en : prompt}</h2>
    {mode === 'speak' && <p>Послушайте образец и повторите вслух. Оцените свою практику самостоятельно.</p>}
    {mode === 'translate' && <p className="muted">Сверка с подготовленным вариантом. Приложение может не принять другой корректный перевод.</p>}
    {voice && <div className="actions"><button className="button" onClick={() => speak(audio,state.profile,false,notify)}><Icon name="sound" size={17}/> Слушать</button><button className="button" onClick={() => speak(audio,state.profile,true,notify)}>Медленно</button></div>}
    {(subjective || state.profile.hints) && mode !== 'listen' && <><button className="button" onClick={() => showHint(!hint)}>{hint ? 'Скрыть подсказку' : 'Показать подсказку'}</button>
      {hint && <div className="inset">{mode === 'cards' ? answers[0] : item.meaning || item.ru}{state.profile.ipa && item.ipa && <p>{item.ipa}</p>}{state.profile.russian && item.russian && <p>{item.russian}</p>}</div>}</>}
    {result === null && !expired && (subjective ? <div className="actions"><button className="button" onClick={() => evaluate(false)}>{mode === 'speak' ? 'Нужна практика' : 'Не вспомнил'}</button><button className="button primary" onClick={() => evaluate(true)}>{mode === 'speak' ? 'Повторил уверенно' : 'Вспомнил'}</button></div>
      : options.length > 0 ? <div className="answer-grid">{options.map(option => <button className="button" key={option} onClick={() => evaluate(answerMatches(option,answers))}>{option}</button>)}</div>
      : <form className="form" onSubmit={(event: FormEvent) => { event.preventDefault(); evaluate(answerMatches(mode === 'order' ? picked.map(i => words.find(word => word.i === i)?.word).join(' ') : input,answers)) }}>
        {mode === 'order' ? <><div className="word-pool" aria-label="Выбранные слова">{picked.map(i => <button key={i} className="chip selected" type="button" onClick={() => pick(picked.filter(value => value !== i))}>{words.find(word => word.i === i)?.word}</button>)}</div><div className="chips">{words.filter(word => !picked.includes(word.i)).map(word => <button key={word.i} className="chip" type="button" onClick={() => pick([...picked,word.i])}>{word.word}</button>)}</div></> : <label>Ваш ответ<input required value={input} onChange={event => setInput(event.target.value)}/></label>}
        <button className="button primary" disabled={mode === 'order' && !picked.length}>Проверить</button>
      </form>)}
    {expired && <div className="message">Время вышло. <button className="button" onClick={() => evaluate(false)}>Показать ответ</button></div>}
    {result !== null && <div className="message" role="status"><strong>{subjective ? 'Самооценка сохранена' : result ? 'Верно!' : 'Посмотрите учебный ответ'}</strong>
      {!subjective && <p>{answers.join(' / ')}</p>}{item.meaning && <p>{item.meaning}</p>}
      <button className="button primary" onClick={() => next(result)}>Далее <Icon name="arrow" size={17}/></button></div>}
  </section>
}
export function Practice({ mode, expressionId }: { mode?: string; expressionId?: string }) {
  const { state, expressions } = useApp()
  const [index, setIndex] = useState(0)
  const [reverse, reverseDirection] = useState(false)
  const [variant, setVariant] = useState('meaning')
  const [timer, setTimerEnabled] = useState(true)
  const [serial, setSerial] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [reviewIds] = useState(() => [...state.entries.filter(entry => isDue(entry)), ...state.entries.filter(entry => !isDue(entry))].filter(entry => entry.expression.ru).map(entry => entry.id))
  const [priority] = useState(() => [...(state.lesson?.items ?? []), ...state.results.filter(result => !result.correct).map(result => result.expression), ...state.entries.filter(entry => isDue(entry)).map(entry => entry.expression.id), ...state.entries.map(entry => entry.expression.id)])
  const canonical = expressions.map(item => state.entries.find(entry => entry.expression.id === item.id)?.expression ?? item)
  const ordered = [...canonical].sort((a,b) => {
    const rank = (id: string) => priority.includes(id) ? priority.indexOf(id) : Infinity
    return rank(a.id) === rank(b.id) ? 0 : rank(a.id) - rank(b.id)
  })
  const drill = mode && Object.hasOwn(drills,mode) ? mode as Drill : undefined
  if (mode === 'review') {
    const entry = state.entries.find(item => item.id === reviewIds[index])
    return <><Page title="Повторение" text="Оцените запоминание, чтобы назначить следующую дату."/>
      {entry ? <RatingCard key={entry.id} entry={entry} standalone next={() => setIndex(index + 1)}/> : <Empty title={index ? 'Повторение завершено' : 'Пока нечего повторять'}><a href="#/dictionary">Открыть словарь</a></Empty>}</>
  }
  if (drill === 'ai') return <><Page title="Диалог с ИИ" text="Будущий тренажёр разговорного английского."/><Empty title="Для диалога потребуется подключение ИИ"><p>Планируемые сценарии: путешествия, работа, друзья, музыка и футбол. Текстовый и голосовой диалоги появятся после выбора поставщика.</p><a href="#/practice">К локальным тренажёрам</a></Empty></>
  if (!drill) return <><Page title="Тренажёры" text="Закрепляйте изученное и тренируйте живую речь." action={<a className="button primary" href="#/practice/review"><Icon name="loop"/> Начать повторение</a>}/><div className="drill-grid">{(Object.keys(drills) as Drill[]).filter(key => key === 'ai' || state.profile.drills.includes(key)).map(key => <a className="panel drill-link" href={drillHref(key)} key={key}><span className="icon-tile"><Icon name={drillIcons[key]}/></span><h2>{drills[key]}</h2><p>{descriptions[key]}</p><Icon name="arrow" size={17}/></a>)}</div></>
  const pool = ordered.filter(item => supports(item,drill))
  const items = expressionId ? pool.filter(item => item.id === expressionId) : pool.slice(0,5)
  const item = items[index]
  return <><a href="#/practice" className="text-link back">← Тренажёры</a><Page title={drills[drill]} text={descriptions[drill]}/>
    {item ? <><div className="toolbar">
      {(['cards','quiz','translate'] as Drill[]).includes(drill) && <label className="inline-label">Направление<select value={reverse ? 'reverse' : 'normal'} onChange={event => { reverseDirection(event.target.value === 'reverse'); setSerial(serial + 1) }}><option value="normal">{drill === 'translate' ? 'Русский → английский' : 'Английский → русский'}</option><option value="reverse">{drill === 'translate' ? 'Английский → русский' : 'Русский → английский'}</option></select></label>}
      {(drill === 'quiz' || drill === 'listen') && <label className="inline-label">Задание<select value={variant} onChange={event => { setVariant(event.target.value); setSerial(serial + 1); if (drill === 'quiz') reverseDirection(false) }}><option value="meaning">Значение</option>{drill === 'quiz' ? <option value="context">Контекст</option> : <><option value="word">Запись выражения</option><option value="sentence">Запись предложения</option></>}</select></label>}
      {drill === 'speed' && <label className="check"><input type="checkbox" checked={timer} onChange={event => { setTimerEnabled(event.target.checked); setSerial(serial + 1) }}/> Таймер</label>}
    </div><ProgressBar value={index} max={items.length} label="Прогресс тренажёра"/>
    <DrillCard key={item.id + ':' + serial} item={item} mode={drill} pool={ordered} next={ok => { setIndex(index + 1); if (ok) setCorrect(correct + 1) }} reverse={reverse} variant={variant} timer={timer}/></> : <Empty title={index ? 'Тренировка завершена' : 'Нет подходящего материала'}>
      {index > 0 && <p>{correct} из {index} {drill === 'cards' || drill === 'speak' ? 'уверенных ответов' : 'правильных ответов'}</p>}{!index && <p>Для этого задания нужны заполненные поля карточки.</p>}<a href="#/practice">Выбрать тренажёр</a></Empty>}</>
}
