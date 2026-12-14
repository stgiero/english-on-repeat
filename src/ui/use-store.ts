import { useEffect, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { catalog, content } from '../domain/catalog.ts'
import { fresh } from '../domain/model.ts'
import type { State } from '../domain/model.ts'
import { decode, storageKey } from '../domain/storage.ts'

function restore() {
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return { state: fresh(), message: '', protectedRaw: undefined }
    try { return { state: decode(raw), message: '', protectedRaw: undefined } }
    catch {
      try {
        localStorage.setItem(storageKey + '.recovery',raw)
        return { state: fresh(),message:'Локальные данные повреждены. Исходная копия сохранена для восстановления.',protectedRaw:undefined }
      } catch {
        return { state:fresh(),message:'Не удалось создать копию повреждённых данных. Исходный файл защищён от перезаписи; текущие изменения сохраняются только в этой вкладке.',protectedRaw:raw }
      }
    }
  } catch { return { state: fresh(), message: 'Локальное хранилище недоступно. Изменения могут потеряться после перезагрузки.',protectedRaw:undefined } }
}
export function useStore() {
  const [initial] = useState(restore)
  const [state, set]: [State, Dispatch<SetStateAction<State>>] = useState(initial.state)
  const [notice, notify] = useState('')
  const [error, setError] = useState(initial.message)
  useEffect(() => {
    if (initial.protectedRaw !== undefined) return
    try { localStorage.setItem(storageKey, JSON.stringify(state)) }
    catch { queueMicrotask(() => setError('Не удалось сохранить данные на устройстве. Экспортируйте резервную копию.')) }
  }, [state,initial.protectedRaw])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => notify(''), 3500)
    return () => clearTimeout(timer)
  }, [notice])
  const tracks = [...catalog, ...state.customTracks]
  const expressions = [...content, ...state.entries.map(entry => entry.expression).filter(item => !content.some(demo => demo.id === item.id))]
  return { state, set, notice, notify, error, tracks, expressions, protectedRaw:initial.protectedRaw }
}
