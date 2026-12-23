import { useState, useRef, useEffect, type ChangeEvent, type ReactNode } from 'react'
import type { TriageFormData, Vitals, ComorbidityFlags, Onset, ArrivalMode, AVPU, Mechanism, PregnancyStatus } from '../types/triage'

const MAX_COMPLAINT = 150
const MAX_ALLERGIES = 200
const MAX_FILE_SIZE = 5 * 1024 * 1024
const ALLOWED_TYPES = ['image/jpeg', 'image/png']

interface TriageFormProps {
  onSubmit: (data: TriageFormData) => void
  onClear?: () => void
  loading: boolean
  apiError: string | null
}

const emptyVitals: Vitals = {
  hr: undefined, rr: undefined, spo2: undefined,
  temp: undefined, bp_systolic: undefined, bp_diastolic: undefined,
}

const emptyComorbidities: ComorbidityFlags = {
  cardiac_disease: false, diabetes_mellitus: false,
  respiratory_disease: false, immunocompromised: false,
  anticoagulants: false, renal_disease: false,
}

export function TriageForm({ onSubmit, onClear, loading, apiError }: TriageFormProps) {
  const [complaint, setComplaint] = useState('')
  const [vitals, setVitals] = useState<Vitals>({ ...emptyVitals })
  const [age, setAge] = useState<number | ''>('')
  const [sex, setSex] = useState<'male' | 'female' | ''>('')
  const [painScore, setPainScore] = useState<number | null>(null)
  const [onset, setOnset] = useState<Onset | ''>('')
  const [arrivalMode, setArrivalMode] = useState<ArrivalMode | ''>('')
  const [consciousness, setConsciousness] = useState<AVPU | ''>('')
  const [mechanism, setMechanism] = useState<Mechanism | ''>('')
  const [comorbidities, setComorbidities] = useState<ComorbidityFlags>({ ...emptyComorbidities })
  const [pregnancy, setPregnancy] = useState<PregnancyStatus | ''>('')
  const [allergies, setAllergies] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [validationError, setValidationError] = useState<string | null>(null)

  const fileRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    return () => { if (imagePreview) URL.revokeObjectURL(imagePreview) }
  }, [imagePreview])

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setValidationError(null)
    const f = e.target.files?.[0] ?? null
    if (imagePreview) { URL.revokeObjectURL(imagePreview); setImagePreview(null) }
    if (!f) { setImage(null); return }
    if (!ALLOWED_TYPES.includes(f.type)) {
      setValidationError('Image must be JPEG or PNG')
      if (fileRef.current) fileRef.current.value = ''
      return
    }
    if (f.size > MAX_FILE_SIZE) {
      setValidationError('Image must be 5 MB or smaller')
      if (fileRef.current) fileRef.current.value = ''
      return
    }
    setImage(f)
    setImagePreview(URL.createObjectURL(f))
  }

  function setVital(key: keyof Vitals, value: string) {
    if (value === '') {
      setVitals(prev => ({ ...prev, [key]: undefined }))
      return
    }
    const num = key === 'temp' ? parseFloat(value) : parseInt(value, 10)
    if (!isNaN(num)) setVitals(prev => ({ ...prev, [key]: num }))
  }

  function toggleComorbidity(key: keyof ComorbidityFlags) {
    setComorbidities(prev => ({ ...prev, [key]: !prev[key] }))
  }

  function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault()
    setValidationError(null)

    if (!complaint.trim()) { setValidationError('Chief complaint is required'); return }
    if (complaint.length > MAX_COMPLAINT) { setValidationError('Chief complaint must be ' + MAX_COMPLAINT + ' characters or fewer'); return }
    if (!sex) { setValidationError('Sex is required'); return }
    if (age === '' || (age as number) < 0 || (age as number) > 130) { setValidationError('Valid age (0-130) is required'); return }
    if (painScore === null) { setValidationError('Pain score is required'); return }

    const data: TriageFormData = {
      chief_complaint: complaint.trim(),
      vitals,
      age: age as number,
      sex: sex as 'male' | 'female',
      pain_score: painScore,
      onset: onset || undefined,
      arrival_mode: arrivalMode || undefined,
      consciousness: consciousness || undefined,
      mechanism: mechanism || undefined,
      comorbidities,
      pregnancy: pregnancy || undefined,
      allergies: allergies.trim() || undefined,
      image: image ?? undefined,
    }
    onSubmit(data)
  }

  function handleClear() {
    if (imagePreview) URL.revokeObjectURL(imagePreview)
    setComplaint(''); setVitals({ ...emptyVitals }); setAge(''); setSex('')
    setPainScore(null); setOnset(''); setArrivalMode(''); setConsciousness('')
    setMechanism(''); setComorbidities({ ...emptyComorbidities }); setPregnancy('')
    setAllergies(''); setImage(null); setImagePreview(null); setValidationError(null)
    if (fileRef.current) fileRef.current.value = ''
    onClear?.()
  }

  const displayError = validationError ?? apiError

  return (
    <section className="mx-auto max-w-[780px]">
      <h1 className="text-[38px] font-semibold leading-none tracking-[-.04em] sm:text-[48px]">ED Triage Intake</h1>
      <p className="mt-4 text-muted">Fields marked * are required. Research prototype, not for clinical use.</p>

      <form className="mt-10 grid grid-cols-1 gap-12" onSubmit={handleSubmit} noValidate>
        <Group title="The patient">
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="chief-complaint" className="label">Chief complaint *</label>
              <span id="complaint-counter" className={'text-sm tabular-nums ' + (complaint.length > MAX_COMPLAINT * 0.9 ? 'font-semibold text-alert' : 'text-muted')}>
                {complaint.length}/{MAX_COMPLAINT}
              </span>
            </div>
            <textarea
              id="chief-complaint"
              aria-label="Chief complaint"
              aria-describedby="complaint-counter"
              aria-invalid={!!validationError?.startsWith('Chief complaint') || undefined}
              value={complaint}
              onChange={e => setComplaint(e.target.value)}
              className="input min-h-[96px] text-lg"
              maxLength={MAX_COMPLAINT}
              placeholder="e.g. central chest pain radiating to jaw, onset 40 min ago, diaphoretic"
            />
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <label htmlFor="triage-age" className="label">Age *</label>
              <input
                id="triage-age"
                type="number"
                inputMode="numeric"
                min={0} max={130}
                value={age}
                onChange={e => setAge(e.target.value === '' ? '' : Number(e.target.value))}
                className="input"
                placeholder="e.g. 65"
              />
            </div>
            <Choices label="Sex *" options={['Male', 'Female']} value={sex && sex[0].toUpperCase() + sex.slice(1)} onChange={v => setSex(v.toLowerCase() as 'male' | 'female' | '')} fill />
          </div>
          {sex === 'female' && (
            <Choices label="Pregnancy" options={['Yes', 'No', 'Unknown']} value={pregnancy} onChange={v => setPregnancy(v as PregnancyStatus | '')} />
          )}
          <div role="group" aria-labelledby="pain-label">
            <span id="pain-label" className="label">Pain score *</span>
            <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-11">
              {Array.from({ length: 11 }, (_, i) => (
                <button key={i} type="button" aria-pressed={painScore === i} onClick={() => setPainScore(i)} className="choice !px-0 tabular-nums">
                  {i}
                </button>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-sm text-muted"><span>No pain</span><span>Worst possible</span></div>
          </div>
        </Group>

        <Group title="Vital signs" note="Usual adult range under each">
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
            {VITALS.map(v => (
              <div key={v.key} className="min-w-0">
                <label htmlFor={'vital-' + v.key} className="label">{v.label}</label>
                <div className="relative">
                  <input
                    id={'vital-' + v.key}
                    type="number"
                    inputMode="decimal"
                    step={v.key === 'temp' ? 0.1 : 1}
                    value={vitals[v.key] ?? ''}
                    onChange={e => setVital(v.key, e.target.value)}
                    aria-describedby={'range-' + v.key}
                    className="input pr-16 text-lg tabular-nums"
                  />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted">{v.unit}</span>
                </div>
                <span id={'range-' + v.key} className="mt-1.5 block text-sm text-muted">{v.range}</span>
              </div>
            ))}
          </div>
          <Choices label="Consciousness (AVPU)" options={['Alert', 'Verbal', 'Pain', 'Unresponsive']} value={consciousness} onChange={v => setConsciousness(v as AVPU | '')} />
        </Group>

        <Group title="How it started">
          <Choices label="Onset" options={['<1 hour', '1-6 hours', '6-24 hours', '>24 hours']} value={onset} onChange={v => setOnset(v as Onset | '')} />
          <Choices label="Arrival" options={['Ambulatory', 'Wheelchair', 'Stretcher', 'Ambulance']} value={arrivalMode} onChange={v => setArrivalMode(v as ArrivalMode | '')} />
          <Choices label="Mechanism, if trauma" options={['Fall', 'MVA', 'Assault', 'Penetrating', 'Other']} value={mechanism} onChange={v => setMechanism(v as Mechanism | '')} />
        </Group>

        <Group title="Risks">
          <fieldset>
            <legend className="label">Conditions and medicines</legend>
            <div className="grid gap-x-6 sm:grid-cols-2">
              {RISKS.map(([key, label]) => (
                <label key={key} className="flex min-h-[46px] cursor-pointer items-center gap-3 border-b border-line">
                  <input type="checkbox" checked={!!comorbidities[key]} onChange={() => toggleComorbidity(key)} className="size-5 accent-ink" />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="triage-allergies" className="label">Known allergies</label>
            <input id="triage-allergies" type="text" value={allergies} onChange={e => setAllergies(e.target.value)} maxLength={MAX_ALLERGIES} className="input" placeholder="e.g. penicillin, latex" />
          </div>
          <div>
            <label htmlFor="triage-image" className="label">Image</label>
            <div className="flex flex-wrap items-center gap-4">
              <input
                ref={fileRef}
                id="triage-image"
                type="file"
                accept="image/png,image/jpeg"
                aria-describedby="image-limits"
                onChange={handleFileChange}
                className="max-w-full text-muted file:mr-4 file:min-h-[44px] file:cursor-pointer file:rounded-lg file:border-0 file:bg-field file:px-5 file:font-medium file:text-ink hover:file:bg-line"
              />
              {imagePreview && (
                <div className="flex items-center gap-4">
                  <img src={imagePreview} alt="Selected" className="h-24 rounded-lg object-cover" />
                  <button
                    type="button"
                    onClick={() => { setImage(null); setImagePreview(null); if (fileRef.current) fileRef.current.value = '' }}
                    className="choice"
                  >
                    Remove image
                  </button>
                </div>
              )}
            </div>
            <p id="image-limits" className="mt-1.5 text-sm text-muted">JPEG or PNG, up to 5 MB</p>
          </div>
        </Group>

        <div>
          {displayError && (
            <p className="mb-5 rounded-lg bg-[#fdecea] px-5 py-3.5 font-medium text-alert" role="alert">{displayError}</p>
          )}
          <div className="flex gap-3">
            <button type="submit" disabled={loading} className="min-h-[58px] flex-1 rounded-lg bg-ink px-6 text-lg font-semibold text-white transition-colors hover:bg-ink-3 disabled:cursor-progress disabled:bg-ink-3">
              {loading ? 'Assessing…' : 'Submit triage'}
            </button>
            <button type="button" onClick={handleClear} className="choice px-7">Clear</button>
          </div>
        </div>
      </form>
    </section>
  )
}

const VITALS: { key: keyof Vitals; label: string; unit: string; range: string }[] = [
  { key: 'hr', label: 'Heart rate', unit: 'bpm', range: '60 to 100' },
  { key: 'rr', label: 'Breathing rate', unit: '/min', range: '12 to 20' },
  { key: 'spo2', label: 'SpO₂', unit: '%', range: '95 or more' },
  { key: 'temp', label: 'Temperature', unit: '°C', range: '36.1 to 37.2' },
  { key: 'bp_systolic', label: 'BP systolic', unit: 'mmHg', range: '100 to 140' },
  { key: 'bp_diastolic', label: 'BP diastolic', unit: 'mmHg', range: '60 to 90' },
]

const RISKS: [keyof ComorbidityFlags, string][] = [
  ['cardiac_disease', 'Cardiac disease'],
  ['diabetes_mellitus', 'Diabetes mellitus'],
  ['respiratory_disease', 'Respiratory disease'],
  ['immunocompromised', 'Immunocompromised'],
  ['anticoagulants', 'Anticoagulants'],
  ['renal_disease', 'Renal disease'],
]

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="border-t-2 border-ink pt-5">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6">
        <h2 className="text-[22px] font-semibold tracking-[-.02em]">{title}</h2>
        {note && <span className="text-sm text-muted">{note}</span>}
      </div>
      <div className="grid grid-cols-1 gap-7">{children}</div>
    </section>
  )
}

function Choices({ label, options, value, onChange, fill = false }: {
  label: string
  options: string[]
  value: string
  onChange: (v: string) => void
  fill?: boolean
}) {
  return (
    <div role="group" aria-label={label.replace(' *', '')}>
      <span className="label">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map(opt => (
          <button key={opt} type="button" aria-pressed={value === opt} onClick={() => onChange(value === opt ? '' : opt)} className={'choice ' + (fill ? 'min-h-[48px] flex-1' : '')}>
            {opt}
          </button>
        ))}
      </div>
    </div>
  )
}
