import type { ReactNode } from 'react'
import { Context } from './app-context.ts'
import { useStore } from './use-store.ts'
export function Store({ children }: { children: ReactNode }) {
  const store = useStore()
  return <Context value={store}>{children}</Context>
}
