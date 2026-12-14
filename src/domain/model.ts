export const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export const categories = ['Слово', 'Фразовый глагол', 'Идиома', 'Сочетание', 'Разговорное', 'Сленг', 'Грамматика', 'Формальное', 'Сокращение', 'Связка', 'Фраза'] as const
export const interests = ['Музыка', 'Футбол', 'Путешествия', 'Технологии и гаджеты', 'IT и программирование', 'Силовые тренировки', 'Повседневное общение', 'Работа и деловое общение', 'Семья и отношения']
export const drills = { cards: 'Карточки', quiz: 'Варианты ответа', gap: 'Заполнение пропусков', translate: 'Перевод предложений', listen: 'Аудирование', speak: 'Произношение', speed: 'На скорость', order: 'Порядок слов', ai: 'Диалог с ИИ' } as const
export type Drill = keyof typeof drills
export type Rating = 'again' | 'hard' | 'good' | 'easy'
export type Profile = typeof defaults
export const defaults = {
  name: 'Harry', level: 'B1' as typeof levels[number], target: 'B2' as typeof levels[number],
  count: 12, minutes: 27, interests: [...interests], theme: 'dark' as 'system' | 'dark' | 'light',
  mode: 'mixed' as 'mixed' | 'auto' | 'manual', ipa: true, russian: true, hints: true,
  rate: 1, accent: 'en-US' as 'en-US' | 'en-GB', voice: '', reviews: true, reviewLimit: 8,
  drills: Object.keys(drills).filter(key => key !== 'ai') as Drill[],
}
export interface Artist { name: string }
export interface TextSource { kind: 'original' | 'licensed' | 'link' | 'user'; label: string; url?: string; canStore: boolean }
export interface Track { id: string; title: string; artist: Artist; album?: string; color: string; plays?: number; listened?: string; url?: string; source: TextSource; lines: string[] }
export interface Example { en: string; ru: string; context: string }
export interface Expression {
  id: string; en: string; ipa: string; russian: string; ru: string; level: typeof levels[number];
  category: typeof categories[number]; meaning: string; usage: string; grammar: string; alternatives: string;
  mistake: string; pronunciation: string; extra: string; frequency: string; region: string;
  examples: Example[]; dialogue: string; music: string; trackId?: string
}
export interface Context { text: string; trackId?: string; source?: string; date: string; manual?: boolean }
export interface Review { date: string; rating: Rating; days: number }
export interface Entry { id: string; expression: Expression; contexts: Context[]; added: string; favorite: boolean; reviews: Review[]; due?: string; status: 'new' | 'learning' | 'mastered' }
export interface Lesson { date: string; tracks: string[]; items: string[]; index: number; phase: 'plan' | 'learn' | 'practice' | 'review' | 'done'; learned: string[]; reviewIds: string[]; started?: number; elapsed?: number }
export interface Result { key: string; expression: string; label: string; drill: Drill; correct: boolean; date: string; seconds: number; inLesson?: boolean }
export interface Session { date: string; seconds: number; learned: string[]; tracks: string[] }
export interface State { version: 2; profile: Profile; entries: Entry[]; favorites: string[]; expressionFavorites: string[]; customTracks: Track[]; queue: string[]; plannedTracks: string[]; known: string[]; lesson?: Lesson; results: Result[]; sessions: Session[] }
export const day = (date = new Date()) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
export const normalize = (value: string) => value.normalize('NFKC').toLowerCase().trim().replace(/[’‘]/g, "'").replace(/\s+/g, ' ')
export const fresh = (): State => ({ version: 2, profile: { ...defaults }, entries: [], favorites: [], expressionFavorites: [], customTracks: [], queue: [], plannedTracks: [], known: [], results: [], sessions: [] })
export const emptyExpression = (en = ''): Expression => ({
  id: crypto.randomUUID(), en, ipa: '', russian: '', ru: '', level: 'B1', category: 'Фраза', meaning: '', usage: '', grammar: '', alternatives: '', mistake: '', pronunciation: '', extra: '', frequency: '', region: '', examples: [], dialogue: '', music: '',
})
export const toggle = (ids: string[], id: string) => ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id]
export const complete = (entry: Entry) => Boolean(entry.expression.ru.trim() && entry.expression.meaning.trim())
