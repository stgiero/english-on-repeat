import type { ReactNode } from 'react'
import type { Track } from '../domain/model.ts'
const paths = {
  home:'M3 10 12 3l9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M9 21v-7h6v7',
  music:'M9 18V5l12-2v13 M9 9l12-2 M9 18a3 2 0 1 1-6 0 3 2 0 1 1 6 0 M21 16a3 2 0 1 1-6 0 3 2 0 1 1 6 0',
  lesson:'M3 6l9-3 9 3-9 3z M6 8v7c4 3 8 3 12 0V8 M21 6v10',
  book:'M4 19V5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1 0-4h14 M8 7h8 M8 11h6',
  bolt:'M13 2 4 14h7l-1 8 10-12h-7z',
  chart:'M4 4v16h16 M8 15v2 M12 11v6 M16 7v10 M20 4v13',
  settings:'M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8 M9 3h6l1 3 3 1 2 4-2 2v3l-3 2-1 3H9l-1-3-3-1-2-4 2-2V8l3-2z',
  arrow:'M4 12h15m-6-6 6 6-6 6',
  chevron:'m9 6 6 6-6 6',
  play:'m9 5 11 7-11 7z',
  sound:'M3 9h4l5-4v14l-5-4H3z M16 8a6 6 0 0 1 0 8 M19 5a10 10 0 0 1 0 14',
  clock:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18 M12 7v5l3 2',
  flame:'M12 2c1 6 7 6 7 13a7 7 0 1 1-14 0c0-3 2-5 3-6 0 4 2 4 2 4 2-3 3-6 2-11z',
  target:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18 M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10 M12 12h.01',
  heart:'M12 20 4 12a5 5 0 0 1 8-6 5 5 0 0 1 8 6z',
  sun:'M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1 1 M18 18l1 1 M19 5l-1 1 M6 18l-1 1',
  moon:'M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11z',
  plus:'M12 5v14 M5 12h14',
  search:'M10 4a6 6 0 1 0 0 12 6 6 0 1 0 0-12 M15 15l5 5',
  check:'m4 12 5 5L20 6',
  loop:'M3 12V8a3 3 0 0 1 3-3h12l-3-3 M18 5l-3 3 M21 12v4a3 3 0 0 1-3 3H6l3 3 M6 19l3-3',
  wave:'M3 10v4 M7 6v12 M12 3v18 M17 6v12 M21 10v4',
  spark:'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
} as const
export type IconName = keyof typeof paths
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
export function Page({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return <div className="page-heading"><div><h1>{title}</h1>{text && <p>{text}</p>}</div>{action}</div>
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty panel"><span className="icon-tile"><Icon name="spark"/></span><h2>{title}</h2>{children}</div>
}
function coverClass(track: Track) {
  return ['violet','amber','teal','rose'].includes(track.color) ? track.color : 'teal'
}
export function Cover({ track }: { track: Track }) {
  return <span className={'cover ' + coverClass(track)} aria-hidden="true"><i/><Icon name="wave" size={18}/></span>
}
export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const ratio = Math.min(1, Math.max(0, value / Math.max(1,max)))
  return <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(max,value)}><span style={{ width: ratio * 100 + '%' }}/></div>
}
