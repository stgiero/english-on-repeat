import assert from 'node:assert/strict'
import { test } from 'node:test'
import { catalog, content } from '../src/domain/catalog.ts'
import { supports, question } from '../src/domain/exercises.ts'
import { addEntry, answerMatches, eligible, lessonItems, newLesson, planTrack, queueExpression, recordResult, streak } from '../src/domain/learning.ts'
import { day, defaults, emptyExpression, fresh } from '../src/domain/model.ts'
import type { Context, Result } from '../src/domain/model.ts'
import { matchPrepared } from '../src/domain/sources.ts'
import { isDue, reviewQueue, schedule } from '../src/domain/review.ts'
import { decode, exportDictionary, importDictionary, mergeEntries } from '../src/domain/storage.ts'

const clock = new Date(2026, 11, 15, 11)
const testEntry = () => addEntry([],content[0],undefined,false,clock)[0]
const fragment: Context = { text:'I figured it out.\nWe took it slow.', trackId:'night', date:clock.toISOString(), manual:true }

test('адаптивные интервалы растут и сокращаются, дата считается в местном календаре', () => {
  let entry = testEntry()
  assert.ok(isDue(entry,day(clock)))
  entry = schedule(entry,'good',clock)
  assert.equal(entry.due,'2026-12-16')
  assert.equal(schedule(entry,'easy',clock),entry)
  entry = schedule(entry,'easy',new Date(2026,11,16,11))
  assert.equal(entry.reviews.at(-1)?.days,7)
  assert.equal(entry.due,'2026-12-23')
  entry = schedule(entry,'hard',new Date(2026,11,23,11))
  assert.equal(entry.reviews.at(-1)?.days,3)
  entry = schedule(entry,'again',new Date(2026,11,26,11))
  assert.equal(entry.due,'2026-12-27')
  assert.equal(entry.status,'learning')
})
test('дневной лимит и приоритет трудных карточек', () => {
  const entries = [testEntry(), addEntry([],content[1],undefined,false,clock)[0], addEntry([],emptyExpression('fragment'),undefined,false,clock)[0]]
  entries[1] = schedule(entries[1],'again',clock)
  assert.equal(reviewQueue(entries,1,'2026-12-16')[0]?.id,entries[1].id)
  assert.equal(reviewQueue(entries,8,'2026-12-16').length,2)
})
test('сохранение пользовательского выделения и базовой формы', () => {
  const entries = addEntry([],content[0],fragment,false,clock)
  assert.equal(entries[0].expression.en,'figure out')
  assert.equal(entries[0].contexts[0].text,fragment.text)
  assert.equal(entries[0].contexts[0].trackId,fragment.trackId)
  assert.equal(entries[0].contexts[0].manual,true)
})
test('дубликаты с разным регистром объединяются только по явной команде', () => {
  const entries = addEntry([],content[0],fragment,false,clock)
  const another = { ...fragment, trackId:'coast', text:'I’ll figure it out.' }
  const duplicate = emptyExpression(' FIGURE   OUT ')
  assert.equal(addEntry(entries,duplicate,another),entries)
  const merged = addEntry(entries,duplicate,another,true)
  assert.equal(merged.length,1)
  assert.deepEqual(merged[0].contexts,[fragment,another])
  assert.equal(addEntry(merged,duplicate,another,true),merged)
  const renamed = [{ ...entries[0], expression: { ...entries[0].expression, en:'new base form' } }]
  const collision = addEntry(renamed,content[0],fragment)
  assert.notEqual(collision[0].id,collision[1].id)
})
test('экспорт и импорт словаря в JSON и CSV сохраняют расширенные поля', () => {
  const entry = schedule(addEntry([],content[0],fragment,false,clock)[0],'good',clock)
  for (const format of ['JSON','CSV'] as const) {
    const imported = importDictionary(exportDictionary([entry],format),format)
    assert.deepEqual(imported.map(item => JSON.parse(JSON.stringify(item))),[entry])
    assert.equal(mergeEntries([entry],imported).length,1)
  }
  assert.equal(importDictionary('en,ru,ipa\r\n"pick up","подхватить","/pɪk ʌp/"','CSV')[0].expression.en,'pick up')
})
test('валидация отклоняет неверный CSV, несовместимую версию и опасный URL', () => {
  assert.throws(() => importDictionary('ru\nтекст','CSV'))
  assert.throws(() => importDictionary('en,ru\n"слово','CSV'))
  assert.throws(() => importDictionary('{"version":99,"entries":[]}','JSON'))
  assert.throws(() => importDictionary(JSON.stringify([{ en:'test',contexts:[{ ...fragment,source:'javascript:alert(1)' }] }]),'JSON'))
  assert.throws(() => decode('{'))
  assert.throws(() => decode(JSON.stringify({ ...fresh(),customTracks:[{ id:'x' }] })))
})
test('резервная копия восстанавливает урок, настройки, словарь и прогресс', () => {
  const state = fresh()
  const exercise: Result = { key:'today:quiz:demo',expression:content[0].id,label:content[0].en,drill:'quiz',correct:true,date:day(clock),seconds:18 }
  state.entries = addEntry([],content[0],fragment,false,clock)
  state.lesson = { ...newLesson(state,catalog,content), phase:'learn',index:2, elapsed:92, learned:[] }
  state.sessions = [{ date:day(clock),learned:[content[0].id],tracks:['night'],seconds:180 }]
  state.profile.theme = 'light'
  const updated = recordResult(state,exercise)
  assert.equal(recordResult(updated,{ ...exercise, correct:false }),updated)
  const restored = decode(JSON.stringify(updated))
  assert.equal(restored.lesson?.index,2)
  assert.equal(restored.lesson?.elapsed,92)
  assert.equal(restored.profile.theme,'light')
  assert.equal(restored.entries[0].contexts[0].text,fragment.text)
  assert.equal(restored.results[0].correct,true)
  assert.equal(streak(restored,clock),1)
})
test('миграция версии 1 восстанавливает словарь без расширенных полей', () => {
  const restored = decode(JSON.stringify({ version:1,profile:{ name:'Anna',count:700 },dictionary:[{ en:'hold on',ru:'подожди' }] }))
  assert.equal(restored.version,2)
  assert.equal(restored.profile.name,'Anna')
  assert.equal(restored.profile.count,defaults.count)
  assert.equal(restored.entries[0].expression.en,'hold on')
  assert.deepEqual(restored.entries[0].expression.examples,[])
  assert.deepEqual(restored.entries[0].reviews,[])
})
test('план исключает уже изученное, принимает выбранную музыку и ручной фрагмент', () => {
  const state = fresh()
  const first = newLesson(state,catalog,content)
  assert.ok(first.tracks.length >= 2 && first.tracks.length <= 4)
  assert.equal(first.items.length,12)
  state.sessions = [{ date:day(clock),learned:first.items,tracks:[],seconds:300 }]
  assert.ok(eligible(state,content).every(item => !first.items.includes(item.id)))
  const manual = { ...state, profile: { ...state.profile,mode:'manual' as const } }
  assert.equal(newLesson(manual,catalog,content).tracks.length,0)
  const draft = planTrack({ ...manual, lesson:newLesson(manual,catalog,content) },'orbit',content)
  assert.deepEqual(draft.lesson?.tracks,['orbit'])
  const expression = emptyExpression('a custom phrase')
  const queued = queueExpression(draft,expression.id,[...content,expression])
  assert.equal(lessonItems(queued,['orbit'],[...content,expression])[0],expression.id)
  assert.equal(queued.lesson?.items[0],expression.id)
})
test('проверка ответов, пропусков и вариантов без вымышленных переводов', () => {
  assert.equal(answerMatches('  I’ll figure it out! ',["I'll figure it out."]),true)
  assert.equal(answerMatches('ВСЁ!', ['все']),true)
  assert.equal(answerMatches('no', ['yes']),false)
  assert.equal(answerMatches('   ', ['']),false)
  const item = content[0]
  assert.ok(supports(item,'gap'))
  const gap = question(item,'gap',false,'meaning',content)
  assert.ok(gap.prompt.includes('____'))
  assert.equal(gap.answers[0],item.en)
  const quiz = question(item,'quiz',false,'meaning',content)
  assert.equal(new Set(quiz.options).size,quiz.options.length)
  assert.ok(quiz.options.includes(item.ru))
  assert.ok(quiz.options.every(option => content.some(entry => entry.ru === option)))
  assert.equal(question(item,'listen',false,'word',content).prompt.includes(item.en),false)
  assert.equal(supports(emptyExpression('unknown phrase'),'translate'),false)
})
test('учебный каталог содержит 45 уникальных карточек, по три примера и оригинальные источники', () => {
  assert.equal(content.length,45)
  assert.equal(new Set(content.map(item => item.id)).size,content.length)
  assert.equal(new Set(content.map(item => item.en)).size,content.length)
  for (const item of content) {
    assert.ok(item.en && item.ru && item.ipa && item.russian && item.dialogue && item.grammar)
    assert.equal(item.examples.length,3)
    assert.ok(item.examples.every(example => example.en && example.ru && example.context))
    assert.ok(catalog.some(track => track.id === item.trackId && track.source.kind === 'original'))
  }
})

test('готовый разбор сопоставляет базовые формы и варианты из учебного текста', () => {
  const matches = matchPrepared(content,'I’ll make up my mind when I figure out the way home.')
  assert.deepEqual(matches.map(item => item.en),['figure out','make up your mind'])
  assert.deepEqual(matchPrepared(content,'We keep our heads up.').map(item => item.en),['keep your head up'])
  assert.equal(matchPrepared(content,'A fragment without any prepared term.').length,0)
})
