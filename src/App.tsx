import { useEffect, useState } from 'react'
import { Store } from './ui/store.tsx'
import { OfflineStatus } from './OfflineStatus.tsx'
import { useApp } from './ui/app-context.ts'
import { Empty, Icon } from './ui/ui.tsx'
import type { IconName } from './ui/ui.tsx'
import { Home } from './pages/Home.tsx'
import { Music, TrackPage } from './pages/Music.tsx'
import { Dictionary } from './pages/Dictionary.tsx'
import { Lessons } from './pages/Lessons.tsx'
import { Practice } from './pages/Practice.tsx'
import { Progress } from './pages/Progress.tsx'
import { Settings } from './pages/Settings.tsx'
import './App.css'

const navigation: { id: string; label: string; short: string; icon: IconName }[] = [
  { id: '', label: 'Главная', short: 'Главная', icon: 'home' },
  { id: 'music', label: 'Моя музыка', short: 'Музыка', icon: 'music' },
  { id: 'lessons', label: 'Уроки', short: 'Уроки', icon: 'lesson' },
  { id: 'dictionary', label: 'Мой словарь', short: 'Словарь', icon: 'book' },
  { id: 'practice', label: 'Тренажёры', short: 'Практика', icon: 'bolt' },
  { id: 'progress', label: 'Мой прогресс', short: 'Прогресс', icon: 'chart' },
  { id: 'settings', label: 'Настройки', short: 'Настройки', icon: 'settings' },
]
const readRoute = () => window.location.hash.replace(/^#\/?/, '').split('/').map(part => { try { return decodeURIComponent(part) } catch { return part } })
function Shell() {
  const { state, set, notice, error } = useApp()
  const [route, setRoute] = useState(readRoute)
  const [group, id, third] = route
  const { profile } = state
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const dark = profile.theme === 'dark' || profile.theme === 'system' && systemDark
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const update = () => setSystemDark(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light' }, [dark])
  useEffect(() => {
    const listener = () => { setRoute(readRoute()); window.scrollTo(0,0); document.getElementById('main-content')?.focus({ preventScroll: true }) }
    window.addEventListener('hashchange', listener)
    return () => window.removeEventListener('hashchange', listener)
  }, [])
  const sectionName = navigation.find(item => item.id === group)?.label
  useEffect(() => { document.title = (sectionName ?? 'Страница') + ' · English on Repeat' }, [sectionName])
  function nav(mobile: boolean) {
    return navigation.filter(item => !mobile || !['progress','settings'].includes(item.id)).map(item =>
      <a key={item.id} href={'#/' + item.id} className={group === item.id ? 'active' : ''} aria-current={group === item.id ? 'page' : undefined}><Icon name={item.icon}/><span>{mobile ? item.short : item.label}</span></a>)
  }
  let screen
  switch (group) {
    case '': screen = <Home/>; break
    case 'music': screen = id ? <TrackPage key={id} id={id}/> : <Music/>; break
    case 'lessons': screen = <Lessons/>; break
    case 'dictionary': screen = <Dictionary key={id ?? 'list'} id={id}/>; break
    case 'practice': screen = <Practice key={route.join('/')} mode={id} expressionId={third}/>; break
    case 'progress': screen = <Progress/>; break
    case 'settings': screen = <Settings/>; break
    default: screen = <Empty title="Страница не найдена"><a href="#/">Вернуться на главную</a></Empty>
  }
  return <div className="app">
    <a className="skip" href="#main-content" onClick={event => { event.preventDefault(); document.getElementById('main-content')?.focus() }}>К содержанию</a>
    <aside className="sidebar">
      <a href="#/" className="brand"><span className="brand-mark"><Icon name="wave" size={23}/></span><span>English <b>on Repeat</b><small>АНГЛИЙСКИЙ ЧЕРЕЗ МУЗЫКУ</small></span></a>
      <nav aria-label="Основное меню">{nav(false)}</nav>
      <a className="sidebar-profile" href="#/settings"><span className="avatar">{profile.name[0]?.toUpperCase() ?? 'H'}</span><span><b>{profile.name}</b><small>{profile.level} → {profile.target}</small></span><Icon name="chevron" size={16}/></a>
    </aside>
    <div className="workspace">
      <header className="topbar"><a href="#/" className="mobile-brand"><span className="brand-mark"><Icon name="wave" size={19}/></span> English on Repeat</a><span className="breadcrumb">{sectionName ?? 'English on Repeat'}</span>
        <div className="top-actions">
          <a className="icon-button mobile-action" aria-label="Мой прогресс" href="#/progress"><Icon name="chart"/></a>
          <button type="button" className="icon-button" aria-label={dark ? 'Включить светлую тему' : 'Включить тёмную тему'} onClick={() => set(current => ({ ...current, profile: { ...current.profile, theme: dark ? 'light' : 'dark' } }))}><Icon name={dark ? 'sun' : 'moon'}/></button>
          <a href="#/settings" className="avatar" aria-label="Настройки профиля">{profile.name[0]?.toUpperCase() ?? 'H'}</a>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="main">{error && <p className="message error" role="alert">{error}</p>}<OfflineStatus visible={!group}/>{screen}</main>
    </div>
    <nav className="bottom" aria-label="Навигация на телефоне">{nav(true)}</nav>
    <div className="toast-region" role="status">{notice && <span className="toast"><Icon name="wave" size={17}/>{notice}</span>}</div>
  </div>
}
export default function App() { return <Store><Shell/></Store> }
