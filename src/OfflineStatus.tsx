import { useEffect, useState } from 'react'

type OfflineState = 'checking' | 'ready' | 'failed'

async function withTimeout<T>(result: Promise<T>, delay: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Offline cache check timed out')), delay)
    })
    return await Promise.race([result, deadline])
  } finally {
    clearTimeout(timer)
  }
}

async function checkOfflineCache(workers: ServiceWorkerContainer) {
  const worker = workers.controller ?? (await withTimeout(workers.ready, 45_000)).active
  if (!worker) return false

  const channel = new MessageChannel()
  try {
    const report = new Promise<boolean>(resolve => {
      channel.port1.onmessage = event => resolve(event.data?.ready === true)
    })
    worker.postMessage({ type: 'check-offline-cache' }, [channel.port2])
    return await withTimeout(report, 15_000)
  } finally {
    channel.port1.close()
  }
}

export function OfflineStatus({ visible }: { visible: boolean }) {
  const supported = 'serviceWorker' in navigator
  const [status, setStatus] = useState<OfflineState>('checking')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!import.meta.env.PROD || !supported) return
    const workers = navigator.serviceWorker
    let currentCheck = 0

    function check() {
      const id = ++currentCheck
      function report(ready: boolean) {
        if (id === currentCheck) setStatus(ready ? 'ready' : 'failed')
      }
      void checkOfflineCache(workers).then(report, () => report(false))
    }

    function checkOnReturn() {
      if (document.visibilityState === 'visible') check()
    }

    check()
    workers.addEventListener('controllerchange', check)
    window.addEventListener('online', check)
    document.addEventListener('visibilitychange', checkOnReturn)
    return () => {
      currentCheck++
      workers.removeEventListener('controllerchange', check)
      window.removeEventListener('online', check)
      document.removeEventListener('visibilitychange', checkOnReturn)
    }
  }, [supported, attempt])

  if (!visible || !import.meta.env.PROD) return null

  const message = !supported ? 'Офлайн-режим недоступен в этом браузере'
    : status === 'ready' ? 'Готово к офлайн-работе'
      : status === 'failed' ? 'Материалы не сохранены. Проверьте подключение.'
        : 'Сохраняем материалы для офлайн-работы…'

  return <div className="actions" style={{ marginBottom: 12 }}>
    <span className={'pill' + (status === 'ready' ? ' accent' : '')} role="status">{message}</span>
    {supported && status === 'failed' && <button className="chip" type="button" onClick={() => {
      setStatus('checking')
      setAttempt(count => count + 1)
    }}>Повторить</button>}
  </div>
}
