import { useEffect, useRef, useState } from 'react'
import { day, toggle } from '../domain/model.ts'
import type { Lesson } from '../domain/model.ts'
import { eligible, lessonItems, newLesson } from '../domain/learning.ts'
import { useApp } from '../ui/app-context.ts'
import { ExpressionCard } from '../ui/Expression.tsx'
import { Cover, Empty, Icon, Page, ProgressBar } from '../ui/ui.tsx'
import { trackHref } from '../ui/actions.ts'
import { DrillCard, RatingCard } from './Practice.tsx'
const stages = [['plan','Подборка'],['learn','Выражения'],['practice','Практика'],['review','Повторение'],['done','Итоги']] as const

export function Lessons() {
  const { state, set, tracks, expressions, notify } = useApp()
  const seconds = useRef(0)
  const [replacing, replace] = useState(false)
  const [customize, setCustomize] = useState(false)
  const [planExpression, selectExpression] = useState('')
  const lesson = state.lesson ?? newLesson(state,tracks,expressions)
  const phase = lesson.phase
  const proposed = eligible(state, expressions)
  useEffect(() => {
    if (phase === 'plan' || phase === 'done') return
    let stamp = performance.now()
    let lastInput = stamp
    function activity() { lastInput = performance.now() }
    function sample() {
      const now = performance.now()
      if (document.visibilityState === 'visible' && now - lastInput < 120000) seconds.current += Math.min(1.5,(now - stamp) / 1000)
      stamp = now
    }
    function persist() {
      const delta = Math.floor(seconds.current)
      if (!delta) return
      seconds.current -= delta
      set(current => {
        if (!current.lesson || current.lesson.phase === 'done') return current
        return { ...current, lesson: { ...current.lesson, elapsed: (current.lesson.elapsed ?? 0) + delta } }
      })
    }
    const tick = window.setInterval(sample,1000)
    const flush = window.setInterval(persist,15000)
    document.addEventListener('pointerdown',activity)
    document.addEventListener('keydown',activity)
    document.addEventListener('visibilitychange',persist)
    return () => {
      clearInterval(tick); clearInterval(flush)
      document.removeEventListener('pointerdown',activity)
      document.removeEventListener('keydown',activity)
      document.removeEventListener('visibilitychange',persist)
      persist()
    }
  },[phase,set])
  const current = expressions.find(item => item.id === lesson.items[lesson.index])
  const exercise = state.profile.drills.find(item => item === 'quiz' || item === 'cards')
  const practices = exercise ? lesson.learned.map(id => expressions.find(item => item.id === id)).filter(item => item !== undefined && item.ru).slice(0,5) : []
  const practice = practices[lesson.index]
  const review = state.entries.find(item => item.id === lesson.reviewIds[lesson.index])
  const completed = state.sessions.find(item => item.date === day())
  const options = proposed.filter(item => !lesson.items.includes(item.id))
  function update(patch: Partial<Lesson>) {
    set(current => ({ ...current, lesson: { ...(current.lesson ?? lesson), ...patch } }))
  }
  function selection(ids: string[]) {
    if (ids.length > 4) { notify('В один урок можно включить до четырёх композиций.'); return }
    update({ tracks: ids, items: lessonItems(state,ids,expressions) })
  }
  function next(target: Lesson['phase'], index = 0, learned = lesson.learned, known?: string) {
    const now = Date.now()
    const delta = Math.floor(seconds.current)
    seconds.current -= delta
    set(current => {
      const elapsed = (current.lesson?.elapsed ?? 0) + delta
      const completedTracks = tracks.filter(track => lesson.tracks.includes(track.id) && learned.some(id => expressions.find(expression => expression.id === id)?.trackId === track.id)).map(track => track.id)
      return {
        ...current,
        lesson: { ...lesson, phase: target, index, learned, started: lesson.started ?? now, elapsed },
        known: known ? [...new Set([...current.known,known])] : current.known,
        queue: target === 'done' ? current.queue.filter(id => !lesson.items.includes(id)) : current.queue,
        sessions: target === 'done' ? [...current.sessions, { date: day(), seconds: elapsed, learned, tracks: completedTracks }] : current.sessions,
      }
    })
  }
  function afterLearn(learned: string[], known?: string) {
    if (lesson.index + 1 < lesson.items.length) return next('learn',lesson.index + 1,learned,known)
    const hasPractice = exercise && learned.some(id => expressions.some(item => item.id === id && item.ru))
    next(hasPractice ? 'practice' : lesson.reviewIds.length ? 'review' : 'done',0,learned,known)
  }
  const afterPractice = () => lesson.index + 1 < practices.length ? next('practice',lesson.index + 1) : next(lesson.reviewIds.length ? 'review' : 'done')
  const afterReview = () => lesson.index + 1 < lesson.reviewIds.length ? next('review',lesson.index + 1) : next('done')
  return <>
    <Page title="Ежедневный урок" text={state.profile.minutes + ' минут в учебном плане · цель ' + state.profile.count + ' выражений'} action={phase !== 'plan' && phase !== 'done' ? <a className="button" href="#/">Приостановить</a> : undefined}/>
    <ol className="steps">{stages.map(([id,label],index) => <li className={phase === id ? 'current' : ''} key={id} aria-current={phase === id ? 'step' : undefined}><span>{index + 1}</span> {label}</li>)}</ol>
    {phase === 'plan' && <section className="panel form"><h2>Подборка к уроку</h2>
      <p className="muted">{state.profile.mode === 'manual' ? 'Выберите композиции или добавьте свои выражения.' : state.profile.mode === 'auto' ? 'Подборка составлена из локального каталога с учётом интересов и изученных выражений.' : 'Подтвердите предложенную подборку или замените композиции.'}</p>
      {state.profile.mode === 'auto' && !customize && <div className="actions">{tracks.filter(track => lesson.tracks.includes(track.id)).map(track => <a className="pill accent" key={track.id} href={trackHref(track.id)}>{track.title}</a>)}<button className="button" onClick={() => setCustomize(true)}>Настроить подборку</button></div>}
      {(state.profile.mode !== 'auto' || customize) && <><div className="lesson-tracks">{tracks.map(track => <div className="choice-track" key={track.id}><label className="check"><input type="checkbox" checked={lesson.tracks.includes(track.id)} onChange={() => selection(toggle(lesson.tracks, track.id))}/><Cover track={track}/><span><b>{track.title}</b><small>{track.artist.name}</small></span></label><a className="icon-button" href={trackHref(track.id)} aria-label={'Открыть ' + track.title}><Icon name="chevron"/></a></div>)}</div>
      <a href="#/music" className="text-link">Добавить свою композицию <Icon name="plus" size={16}/></a>
      <details><summary>Изменить список выражений · {lesson.items.length}</summary><div className="form"><ul className="plan-list">{lesson.items.map(id => <li key={id}><span lang="en">{expressions.find(item => item.id === id)?.en ?? 'Удалённая карточка'}</span><button className="button" onClick={() => update({ items: lesson.items.filter(item => item !== id) })}>Убрать</button></li>)}</ul>
      <label>Добавить выражение<select value={planExpression} onChange={event => selectExpression(event.target.value)}><option value="">Выберите выражение</option>{options.map(item => <option key={item.id} value={item.id}>{item.en}</option>)}</select></label>
      <button className="button" disabled={!planExpression || lesson.items.length >= state.profile.count} onClick={() => { update({ items: [...new Set([...lesson.items,planExpression])] }); selectExpression('') }}>Добавить к уроку</button></div></details></> }
      <p>{lesson.items.length} новых · {lesson.reviewIds.length} на повторение</p>
      {!lesson.items.length && !lesson.reviewIds.length && <p className="message">Выберите композицию с учебным материалом или добавьте фрагмент вручную.</p>}
      <button className="button primary" disabled={!lesson.items.length && !lesson.reviewIds.length} onClick={() => next(lesson.items.length ? 'learn' : 'review')}><Icon name="play" size={17}/> Подтвердить и начать</button>
    </section>}
    {phase === 'learn' && <><p className="muted">Выражение {lesson.index + 1} из {lesson.items.length}</p><ProgressBar value={lesson.index} max={lesson.items.length} label="Прогресс знакомства с выражениями"/>
      {current ? <ExpressionCard key={current.id} expression={current} actions={<>
        <button className="button" onClick={() => afterLearn(lesson.learned,current.id)}>Уже знаю</button><button className="button" onClick={() => afterLearn(lesson.learned)}>Пропустить</button>
        <button className="button" onClick={() => replace(!replacing)}>Заменить</button><button className="button primary" onClick={() => afterLearn([...new Set([...lesson.learned,current.id])])}>Далее <Icon name="arrow" size={17}/></button>
      </>}/> : <Empty title="Карточка больше недоступна"><button className="button" onClick={() => afterLearn(lesson.learned)}>Продолжить</button></Empty>}
      {replacing && <div className="panel form"><label>Выражение на замену<select value="" onChange={event => { if (!event.target.value) return; update({ items: lesson.items.map((id,i) => i === lesson.index ? event.target.value : id) }); replace(false) }}><option value="">Выберите выражение</option>{options.map(item => <option value={item.id} key={item.id}>{item.en}</option>)}</select></label>{!options.length && <p>Других выражений в локальном наборе пока нет.</p>}</div>}</>}
    {phase === 'practice' && <><p className="muted">Практика · {Math.min(lesson.index + 1, practices.length)} из {practices.length}</p>{practice ?
      <DrillCard key={practice.id} item={practice} mode={exercise ?? 'cards'} pool={expressions} inLesson next={afterPractice}/> :
      <Empty title="Подходящих карточек для практики нет"><button className="button" onClick={afterPractice}>Продолжить урок</button></Empty>}</>}
    {phase === 'review' && (review ? <RatingCard key={review.id} entry={review} next={afterReview}/> : <Empty title="Повторение пропущено"><button className="button primary" onClick={afterReview}>Продолжить</button></Empty>)}
    {phase === 'done' && <section className="panel workout"><span className="icon-tile"><Icon name="check"/></span><h2>Урок завершён</h2>
      <p>Новых изучено: {lesson.learned.length} · Запланировано на повторение: {lesson.reviewIds.length}</p>
      {completed && <p>За сегодня: {new Set(state.sessions.filter(session => session.date === day()).flatMap(session => session.learned)).size} выражений из {state.profile.count}.</p>}
      <p className="muted">Сохраните полезные фразы и возвращайтесь к ним в тренажёрах.</p><div className="actions"><a className="button primary" href="#/progress">Мой прогресс</a><button className="button" onClick={() => set(current => ({ ...current, lesson: newLesson(current,tracks,expressions) }))}>Подготовить новый урок</button></div></section>}
  </>
}
