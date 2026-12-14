import { day, normalize, toggle } from './model.ts'
import type { Context, Entry, Expression, Lesson, Result, State, Track } from './model.ts'
import { reviewQueue } from './review.ts'
export const entryFor = (entries: Entry[], en: string) => entries.find(entry => normalize(entry.expression.en) === normalize(en))
export function addEntry(entries: Entry[], expression: Expression, context?: Context, merge = false, now = new Date()): Entry[] {
  const duplicate = entryFor(entries, expression.en)
  if (duplicate) {
    if (!merge || !context || duplicate.contexts.some(item => item.text === context.text && item.trackId === context.trackId && item.source === context.source)) return entries
    return entries.map(item => item.id === duplicate.id ? { ...item, contexts: [...item.contexts, context] } : item)
  }
  const collision = entries.some(entry => entry.id === expression.id || entry.expression.id === expression.id)
  const id = collision ? crypto.randomUUID() : expression.id
  return [...entries, { id, expression: collision ? { ...expression, id } : expression, added: now.toISOString(), contexts: context ? [context] : [], favorite: false, reviews: [], status: 'new' }]
}
export function eligible(state: State, expressions: Expression[]) {
  const done = new Set([...state.known, ...state.sessions.flatMap(session => session.learned)])
  const studied = new Set(state.entries.filter(entry => entry.reviews.length).map(entry => normalize(entry.expression.en)))
  return expressions.filter(expression => !done.has(expression.id) && !studied.has(normalize(expression.en)))
}
export function suggest(state: State, tracks: Track[], expressions: Expression[]) {
  const newItems = eligible(state, expressions)
  return tracks.filter(track => newItems.some(expression => expression.trackId === track.id))
    .sort((a,b) => rank(b) - rank(a)).slice(0, 3).map(track => track.id)
  function rank(track: Track) {
    return newItems.filter(expression => expression.trackId === track.id).reduce((score, item) =>
      score + (item.level === state.profile.level || item.level === state.profile.target ? 2 : 1)
      + item.examples.filter(example => state.profile.interests.includes(example.context)).length, 0)
      + (state.favorites.includes(track.id) ? 3 : 0)
  }
}
export function lessonItems(state: State, ids: string[], expressions: Expression[]) {
  const planned = state.queue.filter(id => expressions.some(item => item.id === id))
  const candidates = eligible(state, expressions).filter(item => item.trackId && ids.includes(item.trackId)).map(item => item.id)
  return [...new Set([...planned, ...candidates])].slice(0, state.profile.count)
}
export function newLesson(state: State, tracks: Track[], expressions: Expression[]): Lesson {
  const selected = state.profile.mode === 'manual' ? [] : suggest(state, tracks, expressions)
  const ids = [...new Set([...state.plannedTracks, ...selected])].slice(0, 4)
  return { date: day(), tracks: ids, items: lessonItems(state, ids, expressions), index: 0, phase: 'plan', learned: [],
    reviewIds: state.profile.reviews ? reviewQueue(state.entries, state.profile.reviewLimit).map(entry => entry.id) : [] }
}
export function streak(state: State, now = new Date()) {
  const dates = new Set([...state.sessions.map(item => item.date), ...state.results.map(item => item.date), ...state.entries.flatMap(entry => entry.reviews.map(review => review.date))])
  const cursor = new Date(now)
  if (!dates.has(day(cursor))) cursor.setDate(cursor.getDate() - 1)
  let count = 0
  while (dates.has(day(cursor))) { count++; cursor.setDate(cursor.getDate() - 1) }
  return count
}
export function answerMatches(input: string, answers: string[]) {
  const clean = (value: string) => normalize(value).replace(/[.!?,;:«»"]/g, '').replace(/ё/g, 'е')
  return Boolean(clean(input)) && answers.some(answer => clean(answer) === clean(input))
}

export function planTrack(state: State, id: string, expressions: Expression[]) {
  const plannedTracks = toggle(state.plannedTracks,id)
  const lesson = state.lesson
  if (lesson?.phase !== 'plan') return { ...state, plannedTracks }
  const tracks = plannedTracks.includes(id) ? [...new Set([id,...lesson.tracks])].slice(0,4) : lesson.tracks.filter(item => item !== id)
  const pending = { ...state, plannedTracks }
  return { ...pending, lesson: { ...lesson, tracks, items: lessonItems(pending,tracks,expressions) } }
}
export function queueExpression(state: State, id: string, expressions: Expression[]) {
  const pending = { ...state, queue: [...new Set([id,...state.queue])] }
  const lesson = state.lesson
  if (lesson?.phase !== 'plan') return pending
  return { ...pending, lesson: { ...lesson, items: lessonItems(pending,lesson.tracks,expressions) } }
}
export function recordResult(state: State, result: Result) {
  return state.results.some(item => item.key === result.key) ? state : { ...state, results: [...state.results,result] }
}
