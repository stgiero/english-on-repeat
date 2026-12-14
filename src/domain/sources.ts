import { normalize } from './model.ts'
import type { Expression, TextSource, Track } from './model.ts'
export const original: TextSource = { kind: 'original', label: 'Оригинальный учебный текст', canStore: true }
export const userSource: TextSource = { kind: 'user', label: 'Фрагмент пользователя', canStore: true }
export interface MusicCatalog { list(): readonly Track[] }
export interface LearningMaterialProvider { getSource(track: Track): TextSource }
export const materialProvider: LearningMaterialProvider = { getSource: track => track.source }

const preparedForms: Record<string, string[]> = {
  'clear your head': ['clear my head','clear his head','clear her head','clear our heads','clear their heads'],
  'make up your mind': ['make up my mind','make up his mind','make up her mind','made up my mind','make up our minds'],
  'figure out': ['figured out','figure it out','figured it out'],
  'keep your head up': ['keep my head up','keep our heads up','keep their heads up'],
  'bring it up': ['bring up','brought up','brought it up'],
  'be on the same page': ['on the same page'],
  'turn it around': ['turn this around','turned it around'],
  'lose track of': ['lost track of'],
  'sort it out': ['sorted it out'],
  'take it slow': ['taking it slow','took it slow'],
  'go with the flow': ['went with the flow'],
}
// Поиск по известным формам из локального каталога.
export function matchPrepared(expressions: Expression[], fragment: string) {
  const tokens = (text: string) => ' ' + normalize(text).replace(/[^a-z0-9' ]/g,' ').replace(/ +/g,' ').trim() + ' '
  const input = tokens(fragment)
  return expressions.filter(item => [item.en,...(preparedForms[item.en] ?? [])].some(form => input.includes(tokens(form))))
}
