import { categories, defaults, drills, emptyExpression, fresh, interests, levels, normalize } from './model.ts'
import type { Entry, Expression, Profile, State } from './model.ts'
export const storageKey = 'english-on-repeat.data'
const object = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === 'object' && !Array.isArray(value))
const string = (value: unknown): value is string => typeof value === 'string'
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(string)
const nonnegative = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0
const date = (value: unknown): value is string => string(value) && value.length >= 10 && Number.isFinite(Date.parse(value))
const optionalString = (value: unknown) => value === undefined || string(value)
const safeUrl = (value: unknown) => value === undefined || (string(value) && /^https?:\/\/[^\s]+$/i.test(value))
const invalid = () => { throw new Error('В файле есть данные неизвестного формата.') }

export function readEntries(data: unknown): Entry[] {
  if (!Array.isArray(data)) return invalid()
  return data.map(value => {
    if (!object(value)) return invalid()
    const expr = object(value.expression) ? value.expression : value
    if (!string(expr.en) || !expr.en.trim() || expr.en.length > 2000) return invalid()
    const base = emptyExpression(expr.en.trim())
    const expression = { ...base } as Expression
    for (const key of Object.keys(base) as (keyof Expression)[]) {
      if (key !== 'examples' && typeof base[key] === 'string' && expr[key] !== undefined && !string(expr[key])) return invalid()
      if (key !== 'examples' && string(expr[key])) Object.assign(expression, { [key]: expr[key] })
    }
    if (!expression.id.trim() || !levels.includes(expression.level) || !categories.includes(expression.category) || !optionalString(expr.trackId)) return invalid()
    expression.trackId = string(expr.trackId) ? expr.trackId : undefined
    if (expr.examples !== undefined) {
      if (!Array.isArray(expr.examples) || !expr.examples.every(ex => object(ex) && string(ex.en) && string(ex.ru) && string(ex.context))) return invalid()
      expression.examples = expr.examples
    }
    const contexts = value.contexts ?? []
    const reviews = value.reviews ?? []
    if (!Array.isArray(contexts) || !contexts.every(item => object(item) && string(item.text) && date(item.date) && optionalString(item.trackId) && safeUrl(item.source) && (item.manual === undefined || typeof item.manual === 'boolean'))) return invalid()
    if (!Array.isArray(reviews) || !reviews.every(item => object(item) && date(item.date) && ['again','hard','good','easy'].includes(String(item.rating)) && nonnegative(item.days))) return invalid()
    if ((value.due !== undefined && !date(value.due)) || (value.added !== undefined && !date(value.added))) return invalid()
    if (value.favorite !== undefined && typeof value.favorite !== 'boolean') return invalid()
    const status = value.status ?? 'new'
    if (status !== 'new' && status !== 'learning' && status !== 'mastered') return invalid()
    return { id: string(value.id) && value.id ? value.id : expression.id, expression, added: date(value.added) ? value.added : new Date().toISOString(), contexts, reviews, favorite: value.favorite === true, status, due: string(value.due) ? value.due : undefined }
  })
}
export function mergeEntries(before: Entry[], imported: Entry[]) {
  const result = [...before]
  for (const entry of imported) {
    const existing = result.findIndex(item => normalize(item.expression.en) === normalize(entry.expression.en))
    if (existing < 0) {
      const collision = result.some(item => item.id === entry.id || item.expression.id === entry.expression.id)
      const id = collision ? crypto.randomUUID() : entry.id
      result.push({ ...entry, id, expression: collision ? { ...entry.expression, id } : entry.expression })
      continue
    }
    const original = result[existing]
    const merged = [...original.contexts]
    for (const item of entry.contexts) if (!merged.some(other => other.text === item.text && other.trackId === item.trackId && other.source === item.source)) merged.push(item)
    result[existing] = { ...original, contexts: merged }
  }
  return result
}
function readProfile(value: unknown): Profile {
  if (!object(value)) return { ...defaults }
  const profile = { ...defaults }
  for (const [key, fallback] of Object.entries(defaults)) {
    const candidate = value[key]
    if (typeof candidate === typeof fallback && !Array.isArray(fallback)) Object.assign(profile, { [key]: candidate })
  }
  if (!profile.name.trim() || profile.name.length > 60) profile.name = defaults.name
  if (!levels.includes(profile.level)) profile.level = defaults.level
  if (!levels.includes(profile.target)) profile.target = defaults.target
  if (!['system','dark','light'].includes(profile.theme)) profile.theme = defaults.theme
  if (!['auto','manual','mixed'].includes(profile.mode)) profile.mode = defaults.mode
  if (!['en-US','en-GB'].includes(profile.accent)) profile.accent = defaults.accent
  for (const [key, min, max] of [['count',1,30], ['minutes',5,90], ['reviewLimit',1,30], ['rate',0.5,1.5]] as const) {
    if (!Number.isFinite(profile[key]) || profile[key] < min || profile[key] > max) profile[key] = defaults[key]
    if (key !== 'rate') profile[key] = Math.round(profile[key])
  }
  if (strings(value.interests)) profile.interests = value.interests.filter(item => interests.includes(item))
  if (strings(value.drills)) profile.drills = value.drills.filter(key => key !== 'ai' && Object.hasOwn(drills, key)) as Profile['drills']
  return profile
}
export function decode(raw: string): State {
  const value: unknown = JSON.parse(raw)
  if (!object(value) || (value.version !== 1 && value.version !== 2)) return invalid()
  if (value.version === 2 && (!object(value.profile) || !Array.isArray(value.entries))) return invalid()
  const state = fresh()
  state.profile = readProfile(value.profile)
  state.entries = mergeEntries([], readEntries(value.entries ?? value.dictionary ?? []))
  for (const key of ['favorites','expressionFavorites','queue','plannedTracks','known'] as const) {
    if (strings(value[key])) state[key] = [...new Set(value[key])]
    else if (value[key] !== undefined) return invalid()
  }
  if (value.results !== undefined && (!Array.isArray(value.results) || !value.results.every(item => object(item) && string(item.key) && string(item.expression) && string(item.label) && string(item.drill) && Object.hasOwn(drills,item.drill) && typeof item.correct === 'boolean' && date(item.date) && nonnegative(item.seconds) && (item.inLesson === undefined || typeof item.inLesson === 'boolean')))) return invalid()
  if (Array.isArray(value.results)) state.results = value.results
  if (value.sessions !== undefined && (!Array.isArray(value.sessions) || !value.sessions.every(item => object(item) && date(item.date) && nonnegative(item.seconds) && strings(item.learned) && strings(item.tracks)))) return invalid()
  if (Array.isArray(value.sessions)) state.sessions = value.sessions
  if (value.customTracks !== undefined && (!Array.isArray(value.customTracks) || !value.customTracks.every(item => object(item) && string(item.id) && string(item.title) && string(item.color) && object(item.artist) && string(item.artist.name) && safeUrl(item.url) && strings(item.lines) && object(item.source) && string(item.source.label) && ['original','licensed','link','user'].includes(String(item.source.kind)) && typeof item.source.canStore === 'boolean' && safeUrl(item.source.url) && optionalString(item.album) && (item.plays === undefined || nonnegative(item.plays)) && (item.listened === undefined || date(item.listened))))) return invalid()
  if (Array.isArray(value.customTracks)) state.customTracks = value.customTracks
  const lesson = value.lesson
  if (lesson !== undefined) {
    if (!object(lesson) || !date(lesson.date) || !strings(lesson.tracks) || !strings(lesson.items) || !strings(lesson.learned) || !strings(lesson.reviewIds) || !nonnegative(lesson.index) || !Number.isInteger(lesson.index) || !['plan','learn','practice','review','done'].includes(String(lesson.phase)) || (lesson.started !== undefined && !nonnegative(lesson.started)) || (lesson.elapsed !== undefined && !nonnegative(lesson.elapsed))) return invalid()
    state.lesson = lesson as unknown as State['lesson']
  }
  return state
}
function csvCell(value: string) {
  const safe = /^[=+\-@\t\r\n]/.test(value.trimStart()) ? "'" + value : value
  return '"' + safe.replaceAll('"', '""') + '"'
}
export function exportDictionary(entries: Entry[], format: 'JSON' | 'CSV') {
  if (format === 'JSON') return JSON.stringify({ version: 2, entries }, null, 2)
  return ['en,ru,ipa,data', ...entries.map(entry => [entry.expression.en,entry.expression.ru,entry.expression.ipa,JSON.stringify(entry)].map(csvCell).join(','))].join('\r\n')
}
function csvRows(raw: string) {
  const rows: string[][] = []
  let row: string[] = [], cell = '', quoted = false
  for (let i = 0; i <= raw.length; i++) {
    const char = raw[i]
    if (quoted) {
      if (char === undefined) return invalid()
      if (char === '"' && raw[i + 1] === '"') { cell += '"'; i++ }
      else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"' && !cell) quoted = true
    else if (char === ',') { row.push(cell); cell = '' }
    else if (char === '\n' || char === undefined) {
      row.push(cell.replace(/\r$/, ''))
      if (row.some(Boolean)) rows.push(row)
      row = []; cell = ''
    } else cell += char
  }
  return rows
}
export function importDictionary(raw: string, format: 'JSON' | 'CSV') {
  if (format === 'JSON') {
    const value: unknown = JSON.parse(raw)
    if (object(value) && value.version !== undefined && value.version !== 1 && value.version !== 2) return invalid()
    return readEntries(object(value) ? value.entries : value)
  }
  const [header, ...rows] = csvRows(raw.replace(/^\uFEFF/, ''))
  if (!header?.includes('en')) return invalid()
  const field = (row: string[], name: string) => row[header.indexOf(name)] ?? ''
  return readEntries(rows.map(row => {
    if (row.length !== header.length) return invalid()
    const payload = field(row, 'data')
    return payload ? JSON.parse(payload) : { en: field(row,'en'), ru: field(row,'ru'), ipa: field(row,'ipa') }
  }))
}
export function download(data: string, name: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const anchor = document.createElement('a')
  anchor.href = url; anchor.download = name; anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
