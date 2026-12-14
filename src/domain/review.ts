import { day } from './model.ts'
import type { Entry, Rating } from './model.ts'
const intervals = [1, 3, 7, 14, 30, 60, 120, 240, 365]
export const ratingLabels: Record<Rating, string> = { again: 'Не помню', hard: 'Трудно', good: 'Хорошо', easy: 'Легко' }
export const isDue = (entry: Entry, today = day()) => (entry.due ?? day(new Date(entry.added))) <= today
export function schedule(entry: Entry, rating: Rating, now = new Date()): Entry {
  const prior = entry.reviews.at(-1)
  if (prior?.date === day(now)) return entry
  const previous = prior ? Math.max(0, intervals.indexOf(prior.days)) : -1
  const shift = { again: -intervals.length, hard: -1, good: 1, easy: 2 }[rating]
  const days = intervals[Math.min(intervals.length - 1, Math.max(0, previous + shift))]
  const due = new Date(now)
  due.setDate(due.getDate() + days)
  return { ...entry, due: day(due), reviews: [...entry.reviews, { date: day(now), rating, days }], status: days >= 30 ? 'mastered' : 'learning' }
}
export function reviewQueue(entries: Entry[], max: number, today = day()) {
  const difficult = (entry: Entry) => entry.reviews.at(-1)?.rating === 'again' ? 0 : entry.reviews.at(-1)?.rating === 'hard' ? 1 : 2
  return entries.filter(entry => entry.expression.ru && isDue(entry, today))
    .sort((a, b) => difficult(a) - difficult(b) || (a.due ?? a.added).localeCompare(b.due ?? b.added)).slice(0, max)
}
