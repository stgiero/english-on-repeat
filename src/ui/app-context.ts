import { createContext, useContext } from 'react'
import type { useStore } from './use-store.ts'
export const Context = createContext<ReturnType<typeof useStore> | null>(null)
export function useApp() {
  const store = useContext(Context)
  if (!store) throw new Error('Хранилище приложения недоступно')
  return store
}
