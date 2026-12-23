import { useState, useRef } from 'react'
import { submitTriage, ApiError } from '../lib/api'
import type { TriageFormData, TriageResponse } from '../types/triage'
import { TriageHeader } from './TriageHeader'
import { TriageForm } from './TriageForm'
import { ResponsePreview } from './ResponsePreview'

export function Shell() {
  const [loading, setLoading] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const [response, setResponse] = useState<TriageResponse | null>(null)
  const responseRef = useRef<HTMLDivElement | null>(null)

  async function handleSubmit(data: TriageFormData) {
    setApiError(null)
    setResponse(null)
    setLoading(true)

    responseRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' })

    try {
      const res = await submitTriage(data)
      setResponse(res)
      setTimeout(() => {
        responseRef.current?.querySelector('h2')?.focus()
      }, 0)
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        // Use the descriptive message (includes URL, status, and hint for fallback URLs).
        setApiError(err.message)
      } else if (err instanceof Error) {
        setApiError(err.message)
      } else {
        setApiError('An unexpected error occurred')
      }
    } finally {
      setLoading(false)
    }
  }

  function handleClear() {
    setApiError(null)
    setResponse(null)
  }

  return (
    <div className="flex min-h-screen flex-col">
      <TriageHeader />
      <main className="grid flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(400px,38%)]">
        <div className="px-5 py-10 sm:px-10 lg:py-12 xl:px-16">
          <TriageForm onSubmit={handleSubmit} onClear={handleClear} loading={loading} apiError={apiError} />
        </div>
        <div className="on-ink bg-ink-2 text-white">
          <div ref={responseRef} className="px-5 py-10 sm:px-10 lg:sticky lg:top-0 lg:max-h-screen lg:overflow-y-auto lg:py-12">
            <ResponsePreview response={response} loading={loading} />
          </div>
        </div>
      </main>
    </div>
  )
}
