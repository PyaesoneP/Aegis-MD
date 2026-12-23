import type { ATSCategory } from '../types/triage'

/** The Australasian Triage Scale, most urgent first. */
export const ATS_LEVELS: { category: ATSCategory; label: string; minutes: number; bg: string }[] = [
  { category: 'ATS-1', label: 'Resuscitation', minutes: 0, bg: '#c81e1e' },
  { category: 'ATS-2', label: 'Emergency', minutes: 10, bg: '#c2410c' },
  { category: 'ATS-3', label: 'Urgent', minutes: 30, bg: '#a15c07' },
  { category: 'ATS-4', label: 'Semi-urgent', minutes: 60, bg: '#047857' },
  { category: 'ATS-5', label: 'Non-urgent', minutes: 120, bg: '#1d4ed8' },
]

export const timeTarget = (minutes: number) => (minutes === 0 ? 'Immediate' : `${minutes} min`)
