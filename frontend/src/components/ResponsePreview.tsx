import type { ReactNode } from 'react'
import { ATS_LEVELS, timeTarget } from '../lib/ats'
import type { TriageResponse } from '../types/triage'
import { UrgencyBadge } from './UrgencyBadge'

interface ResponsePreviewProps {
  response: TriageResponse | null
  loading: boolean
}

function Row({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-t border-ink-3 py-5">
      <h3 className="mb-1.5 text-[15px] font-medium text-mist">{title}</h3>
      {children}
    </div>
  )
}

export function ResponsePreview({ response, loading }: ResponsePreviewProps) {
  const result = response?.triage_result
  const vision = response?.vision_result
  return (
    <section aria-live="polite" aria-busy={loading || undefined}>
      <h2 tabIndex={-1} className="mb-6 text-[30px] font-semibold leading-tight tracking-[-.03em] !outline-none">
        {loading ? 'Assessing' : result ? 'Suggested category' : 'Where will this patient land?'}
      </h2>

      {!result && (
        <>
          <ol className="grid gap-1.5">
            {ATS_LEVELS.map((l, i) => (
              <li
                key={l.category}
                className={`flex items-center justify-between rounded-lg px-5 font-semibold ${loading ? 'animate-scan' : ''}`}
                style={{ background: l.bg, width: `${100 - i * 9}%`, minHeight: 62, animationDelay: `${i * 0.16}s` }}
              >
                <span>{l.label}</span>
                <span>{timeTarget(l.minutes)}</span>
              </li>
            ))}
          </ol>
          <p className="mt-6 max-w-[44ch] text-mist">
            {loading
              ? 'Reviewing the complaint, vital signs and guidelines. This can take several seconds.'
              : 'The Australasian Triage Scale has five levels, each with a longest wait before treatment. Submit the intake to see a suggested one.'}
          </p>
        </>
      )}

      {response && result && (
        <div className="animate-settle">
          <p className="sr-only">ATS category</p>
          <UrgencyBadge category={result.ats_category} card={result.ats_card} />
          <div className="mt-7">
            <Row title="Why">
              <p className="text-[17px] leading-relaxed">{result.rationale}</p>
            </Row>
            <Row title="Model confidence">
              <p className="first-letter:uppercase">{result.confidence}</p>
            </Row>
            {vision && (
              <Row title="Image assessment">
                <p className="first-letter:uppercase">
                  {vision.risk}
                  {vision.confidence !== undefined && vision.confidence !== null && `, ${Math.round(vision.confidence * 100)}% confidence`}
                </p>
                {vision.rationale && <p className="mt-1 text-mist">{vision.rationale}</p>}
              </Row>
            )}
            <Row title="Sources">
              {result.sources.length > 0 ? (
                <ul className="grid gap-1.5">
                  {result.sources.map((s, i) => (
                    <li key={i} className="break-words">{s}</li>
                  ))}
                </ul>
              ) : (
                <p>No guideline was cited.</p>
              )}
            </Row>
            <p className="border-t border-ink-3 pt-5 text-[15px] text-mist">
              {result.disclaimer} Answered in {(response.latency_ms / 1000).toFixed(1)} s.
            </p>
          </div>
        </div>
      )}
    </section>
  )
}
