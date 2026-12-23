import { ATS_LEVELS, timeTarget } from '../lib/ats'
import type { ATSCategory, ATSCard } from '../types/triage'

interface ATSBadgeProps {
  category: ATSCategory
  card?: ATSCard
}

/** The assigned level: one large band in that level's colour. */
export function UrgencyBadge({ category, card }: ATSBadgeProps) {
  const level = ATS_LEVELS.find(l => l.category === category)!
  return (
    <div className="rounded-xl p-6 text-white" style={{ background: level.bg }}>
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-lg font-semibold">{category}</span>
        {card && <span className="text-lg font-semibold">{timeTarget(card.time_target_min)}</span>}
      </div>
      <p className="mt-6 text-[44px] font-bold leading-none tracking-[-.04em] sm:text-[52px]">{card?.label ?? category}</p>
      {card && (
        <p className="mt-3">{card.time_target_min === 0 ? 'Needs treatment now' : 'Longest wait before treatment, by the scale'}</p>
      )}
    </div>
  )
}
