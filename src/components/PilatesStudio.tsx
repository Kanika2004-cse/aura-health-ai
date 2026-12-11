import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Pause, Play, RotateCcw, Timer } from 'lucide-react'
import { Card } from './ui/Card'

type Move = {
  name: string
  focus: string
  seconds: number
  cue: string
  instruction: string
  pose: 'breath' | 'curl' | 'reach' | 'extend'
}

const moves: Move[] = [
  { name: 'Settle & breathe', focus: 'Find a comfortable seated posture', seconds: 40, cue: 'Relax your shoulders. Keep breathing naturally.', instruction: 'Sit on a stable chair with your feet supported. Breathe comfortably; do not force a deep breath or hold it.', pose: 'breath' },
  { name: 'Seated spine wave', focus: 'Gentle upper-back mobility', seconds: 45, cue: 'Move slowly and only through a comfortable range.', instruction: 'As you breathe out, gently round your upper back. Breathe in as you return to sitting tall.', pose: 'curl' },
  { name: 'Easy side reach', focus: 'A soft stretch through your sides', seconds: 60, cue: 'Keep both feet grounded. Switch sides halfway.', instruction: 'Reach one arm up and lean slightly to the other side. Keep the movement small; return to center and change sides.', pose: 'reach' },
  { name: 'Seated leg lengthener', focus: 'Light leg movement', seconds: 60, cue: 'Alternate legs. Do not lock your knee or strain.', instruction: 'Sit tall and slowly slide one foot forward, gently straightening the leg. Bring it back, then switch sides.', pose: 'extend' },
]

function Instructor({ pose }: { pose: Move['pose'] }) {
  const isCurl = pose === 'curl'
  const isReach = pose === 'reach'
  const isExtend = pose === 'extend'
  return (
    <div className="relative flex min-h-64 items-center justify-center overflow-hidden rounded-[1.6rem] border border-white/10 bg-[radial-gradient(ellipse_at_50%_85%,rgba(76,201,168,.2),transparent_58%),linear-gradient(145deg,#202d38,#15202a)] p-3 text-white">
      <div className="absolute left-5 top-5 rounded-full border border-white/10 bg-black/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-[.18em] text-white/65">Follow along</div>
      <svg viewBox="0 0 300 260" role="img" aria-label="Illustrated instructor demonstrating a seated Pilates movement" className="relative z-10 h-60 w-full max-w-[300px]">
        <ellipse cx="154" cy="226" rx="97" ry="12" fill="#0b141b" fillOpacity=".55" />
        <path d="M200 113v83m0-62h39m-39 62h38" stroke="#91a5a9" strokeWidth="7" strokeLinecap="round" />
        <path d="M196 129h31" stroke="#91a5a9" strokeWidth="8" strokeLinecap="round" />
        <g className="movement-guide-figure" style={{ transition: 'transform .5s ease' }}>
          <circle cx={isCurl ? 132 : 146} cy={isCurl ? 54 : 48} r="19" fill="#d9a98f" />
          <path d={isCurl ? 'M114 52q4-23 30-19q17 3 19 22q-16-12-31-8q-8 2-18 5' : 'M127 48q3-24 24-23q20 1 23 25q-17-10-30-8q-7 1-17 6'} fill="#302b40" />
          <path d={isCurl ? 'M129 72q23-6 37 8l16 50q-28 14-59 2l-8-41q-2-13 14-19' : 'M131 68q20-9 37 1l21 59q-29 15-61 3l-8-42q-3-14 11-21'} fill="#a998ed" />
          <path d={isReach ? 'M137 83Q111 81 103 58L91 28' : 'M136 84Q115 77 111 64L108 60'} fill="none" stroke="#d9a98f" strokeWidth="11" strokeLinecap="round" />
          <path d={isReach ? 'M168 81Q192 73 198 57' : 'M170 81Q190 86 199 104'} fill="none" stroke="#d9a98f" strokeWidth="11" strokeLinecap="round" />
          <path d={isExtend ? 'M169 129l25 30 32 5' : 'M169 129l20 29 15 31'} fill="none" stroke="#45415e" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M143 132l-7 36 7 28" fill="none" stroke="#45415e" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" />
          <path d={isExtend ? 'M226 164h12' : 'M204 188h13'} fill="none" stroke="#d9a98f" strokeWidth="8" strokeLinecap="round" />
          <path d="M134 196h18M201 196h17" fill="none" stroke="#d9a98f" strokeWidth="8" strokeLinecap="round" />
        </g>
        {isReach && <path d="M82 30q-9-5-16 0m24-9q-9-5-16 0" stroke="#4cc9a8" strokeWidth="3" strokeLinecap="round" opacity=".8" />}
        {isCurl && <path d="M105 47q-10 4-12 13m19-22q-9 2-13 8" stroke="#4cc9a8" strokeWidth="3" strokeLinecap="round" opacity=".8" />}
      </svg>
      <div className="absolute bottom-4 left-1/2 h-2 w-40 -translate-x-1/2 rounded-full bg-white/10" />
      <div className="absolute bottom-4 left-1/2 h-2 w-24 -translate-x-1/2 rounded-full bg-pulse/70" />
    </div>
  )
}

function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`
}

export function PilatesStudio({ patternStatus, movementHoldReason = null }: { patternStatus: string; movementHoldReason?: string | null }) {
  const [active, setActive] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [complete, setComplete] = useState(false)
  const [moveIndex, setMoveIndex] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(moves[0].seconds)
  const elevatedBp = patternStatus === 'hypertension_stage_1' || patternStatus === 'hypertension_stage_2'
  const currentMove = moves[moveIndex]

  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => setSecondsLeft((seconds) => Math.max(0, seconds - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [playing])

  useEffect(() => {
    if (!playing || secondsLeft !== 0) return
    if (moveIndex === moves.length - 1) {
      setPlaying(false)
      setComplete(true)
      return
    }
    const nextIndex = moveIndex + 1
    setMoveIndex(nextIndex)
    setSecondsLeft(moves[nextIndex].seconds)
  }, [playing, secondsLeft, moveIndex])

  function startOver() {
    setMoveIndex(0)
    setSecondsLeft(moves[0].seconds)
    setComplete(false)
    setPlaying(false)
    setActive(true)
  }

  function advance() {
    if (moveIndex === moves.length - 1) {
      setPlaying(false)
      setComplete(true)
      return
    }
    const nextIndex = moveIndex + 1
    setMoveIndex(nextIndex)
    setSecondsLeft(moves[nextIndex].seconds)
  }

  return (
    <Card className="border border-pulse/25 bg-gradient-to-br from-pulse/[0.06] via-panel to-flux/[0.06] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-pulse">Aura movement studio</p>
          <h2 className="mt-1 font-display text-xl text-snow">Beginner Pilates</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-haze">A calm, chair-based starter session with a moving instructor illustration, timed cues, and a step-by-step flow.</p>
        </div>
        <div className="flex gap-2 text-xs text-haze"><span className="rounded-full border border-line bg-ink/60 px-3 py-1.5">Beginner</span><span className="rounded-full border border-line bg-ink/60 px-3 py-1.5">About 4 min</span></div>
      </div>

      {elevatedBp && <div className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/5 p-3 text-sm leading-6 text-amber-100/90">Aura noticed repeated blood-pressure readings in a high reference range. This is not a diagnosis. Discuss them with a healthcare professional before starting a new routine; movement will not treat a high reading right now.</div>}
      {movementHoldReason && <div className="mt-4 rounded-xl border border-red-300/20 bg-red-300/5 p-3 text-sm leading-6 text-red-100/90">{movementHoldReason} Please get professional guidance before starting. If you are having severe symptoms now, seek urgent medical help.</div>}

      {!active ? (
        <div className="mt-5 grid gap-5 lg:grid-cols-[1.05fr_.95fr] lg:items-center">
          <Instructor pose="breath" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-haze">Your session</p>
            <div className="mt-3 space-y-2">
              {moves.map((move, index) => (
                <div key={move.name} className="flex items-center gap-3 rounded-xl border border-line/80 bg-ink/55 p-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-pulse/10 text-xs font-bold text-pulse">{String(index + 1).padStart(2, '0')}</span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-medium text-snow">{move.name}</span><span className="block text-xs text-haze">{move.focus}</span></span>
                  <span className="text-xs tabular-nums text-haze">{formatTime(move.seconds)}</span>
                </div>
              ))}
            </div>
            <button type="button" disabled={Boolean(movementHoldReason)} onClick={startOver} className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-pulse px-5 text-sm font-bold text-ink transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"><Play className="size-4 fill-current" /> Start Pilates session</button>
            <p className="mt-2 text-center text-xs text-haze">Move gently. You can pause or stop at any time.</p>
          </div>
        </div>
      ) : complete ? (
        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_1fr] lg:items-center">
          <Instructor pose="breath" />
          <div className="rounded-2xl border border-pulse/20 bg-ink/60 p-6 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-pulse/15 text-pulse"><Check className="size-6" /></span>
            <h3 className="mt-3 font-display text-xl text-snow">Session complete</h3>
            <p className="mt-2 text-sm leading-6 text-haze">You finished all four beginner movements. Take a moment to notice how you feel.</p>
            <button type="button" onClick={startOver} className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold text-snow hover:bg-white/5"><RotateCcw className="size-4" /> Do it again</button>
            <button type="button" onClick={() => { setActive(false); setComplete(false); setPlaying(false) }} className="ml-2 inline-flex min-h-11 items-center justify-center rounded-xl bg-pulse px-4 text-sm font-semibold text-ink">Finish</button>
          </div>
        </div>
      ) : (
        <div className="mt-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <button type="button" onClick={() => { setActive(false); setPlaying(false) }} className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm text-haze hover:text-snow"><ArrowLeft className="size-4" /> Session plan</button>
            <span className="text-xs font-semibold uppercase tracking-wide text-pulse">Move {moveIndex + 1} of {moves.length}</span>
          </div>
          <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-pulse to-flux transition-all duration-500" style={{ width: `${((moveIndex + 1) / moves.length) * 100}%` }} /></div>
          <div className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
            <Instructor pose={currentMove.pose} />
            <div className="flex flex-col rounded-2xl border border-line bg-ink/65 p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-pulse"><Timer className="size-4" /> {currentMove.focus}</div>
              <h3 className="mt-2 font-display text-2xl text-snow">{currentMove.name}</h3>
              <p className="mt-3 text-sm leading-6 text-haze">{currentMove.instruction}</p>
              <p className="mt-3 rounded-xl bg-white/[0.035] p-3 text-xs leading-5 text-haze">Coach cue: {currentMove.cue}</p>
              <div className="mt-4 flex items-center gap-3 rounded-xl border border-line bg-panel/70 p-3">
                <span className="min-w-20 font-mono text-3xl font-semibold tabular-nums text-snow">{formatTime(secondsLeft)}</span>
                <div className="flex flex-1 gap-2">
                  <button type="button" onClick={() => setPlaying((value) => !value)} disabled={Boolean(movementHoldReason)} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-pulse px-3 text-sm font-bold text-ink disabled:opacity-50">{playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 fill-current" />}{playing ? 'Pause' : 'Play'}</button>
                  <button type="button" onClick={() => { setPlaying(false); setSecondsLeft(currentMove.seconds) }} aria-label="Reset timer" className="flex min-h-11 w-11 items-center justify-center rounded-lg border border-line text-haze hover:text-snow"><RotateCcw className="size-4" /></button>
                </div>
              </div>
              <div className="mt-auto flex justify-between gap-2 pt-4">
                <button type="button" disabled={moveIndex === 0} onClick={() => { const previous = moveIndex - 1; setMoveIndex(previous); setSecondsLeft(moves[previous].seconds); setPlaying(false) }} className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-line px-3 text-sm text-snow disabled:opacity-40"><ArrowLeft className="size-4" /> Previous</button>
                <button type="button" onClick={advance} className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-line px-3 text-sm font-semibold text-pulse hover:bg-pulse/10">{moveIndex === moves.length - 1 ? 'Complete session' : 'Next move'} <ArrowRight className="size-4" /></button>
              </div>
            </div>
          </div>
        </div>
      )}

      <p className="mt-4 border-t border-line/70 pt-3 text-xs leading-5 text-haze">General wellness guidance, not medical treatment. Choose only movements that feel comfortable and accessible. Stop if you feel pain, dizziness, chest discomfort, or unusual breathlessness. <a className="underline decoration-pulse/50 underline-offset-2 hover:text-snow" href="https://www.heart.org/en/health-topics/high-blood-pressure/changes-you-can-make-to-manage-high-blood-pressure/getting-active-to-control-high-blood-pressure/" target="_blank" rel="noreferrer">Exercise guidance</a>.</p>
    </Card>
  )
}
