import { useEffect, useState } from 'react'
import { financialAPI } from '../services/api'

type ConnectionStatus = 'checking' | 'online' | 'offline'

export default function Header() {
  const [status, setStatus] =
    useState<ConnectionStatus>('checking')

  useEffect(() => {
    let active = true
    let pending = false

    async function checkConnection() {
      if (pending) return

      pending = true

      try {
        await financialAPI.health()
        if (active) setStatus('online')
      } catch {
        if (active) setStatus('offline')
      } finally {
        pending = false
      }
    }

    void checkConnection()

    const interval = window.setInterval(checkConnection, 15000)

    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [])

  const colors = {
    checking: 'bg-amber-400',
    online: 'bg-positive',
    offline: 'bg-negative',
  }

  const labels = {
    checking: 'Connecting',
    online: 'Connected',
    offline: 'Disconnected',
  }

  return (
    <header className="flex h-12 items-center justify-end border-b border-border bg-surface px-6">
      <div role="status" className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${colors[status]}`} />
        <span className="text-xs text-muted">
          {labels[status]}
        </span>
      </div>
    </header>
  )
}
