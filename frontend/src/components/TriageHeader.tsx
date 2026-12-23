import { useEffect, useState } from 'react'
import { API_BASE_URL } from '../lib/api'
import { ATS_LEVELS } from '../lib/ats'

type HealthStatus = 'ok' | 'error' | 'checking'

const dotColors: Record<HealthStatus, string> = {
  ok: 'bg-[#34d399]',
  error: 'bg-[#f87171]',
  checking: 'bg-mist',
}

const dotLabels: Record<HealthStatus, string> = {
  ok: 'Server ready',
  error: 'Server unreachable',
  checking: 'Checking server',
}

export function TriageHeader() {
  const [health, setHealth] = useState<HealthStatus>('checking')

  useEffect(() => {
    let cancelled = false
    async function check() {
      try {
        const res = await fetch(`${API_BASE_URL}/health`, {
          signal: AbortSignal.timeout(5000),
        })
        if (!cancelled) setHealth(res.ok ? 'ok' : 'error')
      } catch {
        if (!cancelled) setHealth('error')
      }
    }
    check()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <header className="on-ink flex flex-wrap items-center justify-between gap-x-8 gap-y-2 bg-ink px-5 py-4 text-white sm:px-10">
      <p className="flex items-center gap-3 text-xl font-semibold tracking-[-.02em]">
        <svg width="26" height="24" viewBox="0 0 26 24" aria-hidden="true">
          {ATS_LEVELS.map((l, i) => (
            <rect key={l.category} y={i * 5} width={26 - i * 4} height="4" rx="1" fill={l.bg} />
          ))}
        </svg>
        Aegis-MD
      </p>
      <p className="flex items-center gap-2.5 text-[15px]" role="status" title={API_BASE_URL}>
        <span className={`size-2.5 rounded-full ${dotColors[health]}`} />
        {dotLabels[health]}
        <span className="hidden text-mist sm:inline">{API_BASE_URL}</span>
      </p>
    </header>
  )
}
