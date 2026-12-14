import { day } from '../domain/model.ts'
import { eligible, newLesson, streak, suggest } from '../domain/learning.ts'
import { reviewQueue } from '../domain/review.ts'
import { useApp } from '../ui/app-context.ts'
import { Cover, Icon, Page, ProgressBar } from '../ui/ui.tsx'
import { trackHref } from '../ui/actions.ts'
import type { IconName } from '../ui/ui.tsx'

export function Home() {
  const { state, set, tracks, expressions } = useApp()
  const { profile } = state
  const learning = state.lesson && state.lesson.phase !== 'done'
  const today = new Set(state.sessions.filter(item => item.date === day()).flatMap(item => item.learned))
  const due = profile.reviews ? reviewQueue(state.entries, profile.reviewLimit).length : 0
  const recent = tracks.filter(track => track.listened).sort((a,b) => (b.listened ?? '').localeCompare(a.listened ?? '')).slice(0,4)
  const proposed = state.lesson?.phase !== 'done' && state.lesson ? state.lesson.items.length : newLesson(state,tracks,expressions).items.length
  const picks = suggest(state, tracks, expressions)
  const learned = new Set(state.sessions.flatMap(session => session.learned)).size
  function quick(href: string, icon: IconName, title: string, subtitle: string) {
    return <a className="quick panel" href={href}><span className="icon-tile"><Icon name={icon}/></span><span><b>{title}</b><small>{subtitle}</small></span><Icon name="chevron" size={17}/></a>
  }
  return <>
    <Page title={'Привет, ' + profile.name + '!'} text="Учите живой английский на музыке."/>
    <div className="home-grid">
      <section className="hero">
        <div className="hero-copy"><span className="hero-kicker"><Icon name="play" size={15}/> ЕЖЕДНЕВНЫЙ УРОК</span>
        <h2>Английский<br/>на повторе</h2>
        <p>Разберите выражения из музыкальных текстов и попробуйте их в живой речи.</p>
        <div className="hero-meta"><span><Icon name="clock" size={16}/> {profile.minutes} мин</span><span><Icon name="book" size={16}/> {proposed} новых</span><span><Icon name="loop" size={15}/> {due} на повторение</span></div>
        <a className="button primary" href="#/lessons" onClick={() => { if (state.lesson?.phase === 'done') set(current => ({ ...current, lesson: newLesson(current,tracks,expressions) })) }}><Icon name="play" size={17}/>{learning ? 'Продолжить урок' : 'Начать урок'}</a></div>
      </section>
      <section className="panel goal"><header><span className="icon-tile"><Icon name="target"/></span><h2>Цель на сегодня</h2></header>
        <div className="goal-count"><strong>{today.size}</strong><span>из {profile.count} выражений</span></div>
        <ProgressBar value={today.size} max={profile.count} label="Выполнение ежедневной цели"/>
        <div className="goal-detail"><span><Icon name="flame" size={18}/> Серия обучения</span><strong>{streak(state)} дн.</strong></div>
        <div className="goal-detail"><span><Icon name="book" size={17}/> В словаре</span><strong>{state.entries.length}</strong></div>
        <a href="#/progress" className="text-link">Смотреть прогресс <Icon name="arrow" size={16}/></a>
      </section>
    </div>
    <section className="home-section">
      <div className="section-title"><div><h2>Недавно прослушано</h2><p>Демонстрационная история прослушиваний</p></div><a className="text-link" href="#/music">Вся музыка <Icon name="arrow" size={17}/></a></div>
      <div className="recent-grid">{recent.map(track => <a className="recent panel" key={track.id} href={trackHref(track.id)}><Cover track={track}/><span><b>{track.title}</b><small>{track.artist.name}</small></span><Icon name="chevron" size={16}/></a>)}</div>
    </section>
    <section className="home-section">
      <div className="section-title"><div><h2>Продолжайте практику</h2><p>{learned ? 'Повторяйте материал и применяйте его в новых ситуациях.' : 'Сохраните полезное выражение из первого урока.'}</p></div></div>
      <div className="quick-grid">{quick('#/dictionary','book','Мой словарь',state.entries.length + ' сохранено')}{quick('#/practice','bolt','Тренажёры','Карточки и упражнения')}{quick('#/practice/review','loop','Повторение',due + ' в ближайшем плане')}</div>
    </section>
    <section className="home-section"><div className="section-title"><div><h2>Рекомендации к уроку</h2><p>{eligible(state, expressions).length ? 'Подборка из локальных учебных материалов.' : 'Выберите собственный фрагмент для нового урока.'}</p></div></div><div className="quick-grid">{tracks.filter(track => picks.includes(track.id)).map(track => <a className="recent panel" key={track.id} href={trackHref(track.id)}><Cover track={track}/><span><b>{track.title}</b><small>{track.artist.name}</small></span></a>)}</div></section>
  </>
}
