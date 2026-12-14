import { normalize } from './model.ts'
import type { Drill, Expression } from './model.ts'
function gapExample(item: Expression) {
  const key = item.en.trim().toLowerCase()
  return key ? item.examples.find(example => example.en.toLowerCase().includes(key)) : undefined
}
export function supports(item: Expression, mode: Drill) {
  if (mode === 'speak') return Boolean(item.en)
  if (mode === 'gap') return Boolean(gapExample(item))
  if (mode === 'translate' || mode === 'order') return Boolean(item.examples[0]?.en && item.examples[0]?.ru)
  return Boolean(item.ru)
}
export function question(item: Expression, mode: Drill, reverse: boolean, variant: string, pool: Expression[]) {
  const example = mode === 'gap' ? gapExample(item) : item.examples[0]
  if (mode === 'gap' && example) {
    const start = example.en.toLowerCase().indexOf(item.en.toLowerCase())
    return { prompt: example.en.slice(0,start) + ' ____ ' + example.en.slice(start + item.en.length), answers: [item.en], options: [] }
  }
  if (mode === 'translate' && example) return { prompt: reverse ? example.en : example.ru, answers: [reverse ? example.ru : example.en], options: [] }
  if (mode === 'order' && example) return { prompt: example.ru, answers: [example.en], options: [] }
  if (mode === 'quiz' || mode === 'speed' || mode === 'listen' && variant === 'meaning') {
    const context = mode === 'quiz' && variant === 'context' && example && pool.filter(other => other.id !== item.id && other.examples[0]?.ru).length >= 2
    const field = !context && reverse ? 'en' : 'ru'
    const answer = context ? example.ru : item[field]
    const wrong = [...new Set(pool.filter(other => other.id !== item.id).map(other => context ? other.examples[0]?.ru : other[field]).filter((value): value is string => Boolean(value && normalize(value) !== normalize(answer))))].slice(0,3)
    const options = [answer,...wrong]
    const offset = [...item.id].reduce((sum,char) => sum + char.charCodeAt(0),0) % options.length
    return { prompt: mode === 'listen' ? 'Прослушайте выражение и выберите значение.' : !context && reverse ? item.ru : item.en, answers: [answer], options: options.length > 1 ? [...options.slice(offset),...options.slice(0,offset)] : [] }
  }
  if (mode === 'listen') return { prompt: 'Запишите услышанное.', answers: [variant === 'sentence' && example ? example.en : item.en], options: [] }
  return { prompt: reverse ? item.ru : item.en, answers: [reverse ? item.en : item.ru], options: [] }
}
