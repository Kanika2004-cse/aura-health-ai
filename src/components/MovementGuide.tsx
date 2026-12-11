import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Footprints, Heart, MoveUpRight } from 'lucide-react'
import { Card } from './ui/Card'

type Movement = {
  id: 'walk' | 'seated-pilates'
  name: string
  duration: string
  summary: string
  steps: string[]
  cue: string
}

const movements: Movement[] = [
  {
    id: 'walk',
    name: 'Easy, comfortable walk',
    duration: 'Start with 5–10 minutes',
    summary: 'A low-impact way to add movement. Keep a pace where you can still talk comfortably.',
    steps: [
      'Choose a flat, familiar route and wear comfortable shoes.',
      'Walk slowly for the first few minutes to warm up.',
      'Continue at an easy pace where you can speak in full sentences.',
      'Slow down for the last few minutes. Stop if you feel unwell.',
    ],
    cue: 'Easy pace · keep breathing · no need to push',
  },
  {
    id: 'seated-pilates',
    name: 'Seated Pilates-inspired mobility',
    duration: 'About 5 minutes',
    summary: 'A gentle chair-based sequence for comfortable breathing and upper-back movement.',
    steps: [
      'Sit toward the front of a stable chair, with both feet supported on the floor.',
      'Sit tall and let your shoulders relax. Breathe in comfortably through your nose.',
      'As you breathe out, gently round your upper back a little. Keep the movement small and easy.',
      'Return to sitting tall as you breathe in. Repeat slowly a few times, without holding your breath.',
    ],
    cue: 'Small range · breathe continuously · stop if uncomfortable',
  },
]

function PersonIllustration({ movement, step }: { movement: Movement['id']; step: number }) {
  if (movement === 'walk') {
    const walking = step === 1 || step === 2
    return (
      <svg viewBox="0 0 220 145" role="img" aria-label="Simple illustration of a person walking slowly" className="h-36 w-full">
        <path d="M18 126H202" stroke="currentColor" strokeOpacity=".3" strokeWidth="2" />
        <g className="movement-guide-figure">
          <circle cx="109" cy="29" r="12" fill="currentColor" fillOpacity=".8" />
          <path d="M108 42L105 80M106 54L83 69M107 55L128 68" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
          <path d={walking ? 'M105 79L88 101L72 121M105 79L123 99L145 112' : 'M105 79L96 103L83 123M105 79L116 103L130 123'} stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M72 121H62M145 112L153 119" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
        </g>
        <path d="M56 132H164" stroke="currentColor" strokeOpacity=".12" strokeWidth="7" strokeLinecap="round" />
      </svg>
    )
  }

  const rounded = step === 2
  return (
    <svg viewBox="0 0 220 145" role="img" aria-label="Simple illustration of seated Pilates-inspired movement" className="h-36 w-full">
      <path d="M28 125H192" stroke="currentColor" strokeOpacity=".3" strokeWidth="2" />
      <path d="M133 63V119M133 84H170M133 119H166" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
      <g className="movement-guide-figure">
        <circle cx={rounded ? 94 : 103} cy={rounded ? 37 : 31} r="11" fill="currentColor" fillOpacity=".8" />
        <path d={rounded ? 'M99 48Q110 57 119 73L130 83' : 'M103 42Q105 59 116 73L130 83'} stroke="currentColor" strokeWidth="8" strokeLinecap="round" fill="none" />
        <path d="M113 60L92 72M115 61L132 70" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
        <path d="M130 83L112 96L108 119M130 83L151 95L155 119" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M108 119H96M155 119H167" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
        <path d="M75 23C68 31 68 39 75 47M147 23C154 31 154 39 147 47" stroke="currentColor" strokeOpacity=".45" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  )
}

export function MovementGuide({ patternStatus, movementHoldReason = null }: { patternStatus: string; movementHoldReason?: string | null }) {
  const [selectedId, setSelectedId] = useState<Movement['id'] | null>(null)
  const [step, setStep] = useState(0)
  const selected = movements.find((movement) => movement.id === selectedId) ?? null
  const hasRepeatedHighPattern = patternStatus === 'hypertension_stage_1' || patternStatus === 'hypertension_stage_2'

  return (
    <Card className="border border-pulse/25 bg-pulse/[0.035] p-6">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-pulse/10 text-pulse"><Heart className="size-5" /></span>
        <div>
          <h2 className="font-display text-lg text-snow">Your movement guide</h2>
          <p className="mt-1 text-sm leading-6 text-haze">Choose a gentle walk or a seated Pilates-inspired routine and follow the steps at your own pace. Regular movement may support general wellbeing over time; this guide does not treat a health condition.</p>
        </div>
      </div>

      {hasRepeatedHighPattern ? (
        <div className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/5 p-4 text-sm leading-6 text-amber-100/90">
          Aura found repeated blood-pressure readings in a high reference range. This is not a diagnosis. Discuss the readings with a healthcare professional before starting a new exercise routine, especially if you have a heart condition or activity restrictions. Movement will not treat a high reading right now; heart rate normally rises during exercise.
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-line bg-ink/60 p-4 text-sm leading-6 text-haze">
          Start gently and choose movements that feel comfortable. If you have a health condition, are pregnant, or have been told to limit activity, ask a healthcare professional what is appropriate for you.
        </div>
      )}

      <p className="mt-3 text-xs leading-5 text-haze">For any routine: breathe continuously, keep the effort comfortable, and stop if you feel chest discomfort, dizziness, unusual breathlessness, or unwell.</p>

      {movementHoldReason ? (
        <div className="mt-4 rounded-xl border border-red-300/20 bg-red-300/5 p-4 text-sm leading-6 text-red-100/90">
          {movementHoldReason} Please get professional advice before starting the movement guide. If you are having severe symptoms now, seek urgent medical help.
        </div>
      ) : !selected ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {movements.map((movement) => (
            <button
              key={movement.id}
              type="button"
              onClick={() => { setSelectedId(movement.id); setStep(0) }}
              className="rounded-2xl border border-line bg-ink p-4 text-left transition hover:border-pulse/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse"
            >
              <span className="flex items-center gap-2 font-medium text-snow">{movement.id === 'walk' ? <Footprints className="size-4 text-pulse" /> : <MoveUpRight className="size-4 text-pulse" />}{movement.name}</span>
              <span className="mt-1 block text-xs text-haze">{movement.duration}</span>
              <span className="mt-2 block text-sm leading-5 text-haze">{movement.summary}</span>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-pulse">Choose and view steps <ArrowRight className="size-3.5" /></span>
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-line bg-ink p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-pulse">Your selected activity · {selected.duration}</p>
              <h3 className="mt-1 font-display text-lg text-snow">{selected.name}</h3>
            </div>
            <button type="button" onClick={() => setSelectedId(null)} className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm text-haze hover:text-snow"><ArrowLeft className="size-4" /> Choose another</button>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-[200px_1fr] md:items-center">
            <div className="rounded-xl bg-panel p-2 text-pulse"><PersonIllustration movement={selected.id} step={step} /></div>
            <div>
              <p className="text-xs text-haze">Step {step + 1} of {selected.steps.length}</p>
              <p className="mt-2 min-h-14 text-base leading-7 text-snow">{selected.steps[step]}</p>
              <p className="mt-2 text-xs text-pulse">{selected.cue}</p>
              <div className="mt-4 flex items-center gap-2">
                <button type="button" onClick={() => setStep((current) => Math.max(0, current - 1))} disabled={step === 0} className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-line px-3 text-sm text-snow disabled:opacity-40"><ArrowLeft className="size-4" /> Back</button>
                {step < selected.steps.length - 1 ? (
                  <button type="button" onClick={() => setStep((current) => Math.min(selected.steps.length - 1, current + 1))} className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-pulse px-3 text-sm font-semibold text-ink">Next step <ArrowRight className="size-4" /></button>
                ) : (
                  <button type="button" onClick={() => { setStep(0); setSelectedId(null) }} className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-pulse px-3 text-sm font-semibold text-ink"><Check className="size-4" /> Done</button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <p className="mt-4 text-xs leading-5 text-haze">This is general movement information, not a personalized treatment plan. The figure is a simple guide; follow only movements that feel comfortable and accessible to you. <a className="underline decoration-pulse/50 underline-offset-2 hover:text-snow" href="https://www.heart.org/en/health-topics/high-blood-pressure/changes-you-can-make-to-manage-high-blood-pressure/getting-active-to-control-high-blood-pressure/" target="_blank" rel="noreferrer">American Heart Association: getting active with high blood pressure</a>.</p>
    </Card>
  )
}
