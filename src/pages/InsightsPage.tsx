import { useEffect, useState } from 'react'
import {
  Calendar,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  HeartPulse,
  RefreshCw,
} from 'lucide-react'

import { Card } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { useAuth } from '../context/AuthContext'
import { getSupabaseClient } from '../lib/supabase'
import { analyzeHeartRatePattern, evaluateClinicalTrends10Day, selectLatestTenDayMonitoringWindow, type MeasurementForAnalysis, type ActivityContextForAnalysis } from '../utils/healthAnalysis'

export function InsightsPage() {
  const { user } = useAuth()
  const [measurements, setMeasurements] = useState<MeasurementForAnalysis[]>([])
  const [activities, setActivities] = useState<ActivityContextForAnalysis[]>([])
  const [symptoms, setSymptoms] = useState<Array<{ occurred_at: string; name: string; severity: number | null; notes: string | null }>>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    async function loadData() {
      if (!user) {
        setMeasurements([])
        setLoadError('Sign in to view readings saved to your Aura account.')
        setLoading(false)
        return
      }

      const supabase = getSupabaseClient()
      if (!supabase) {
        setMeasurements([])
        setLoadError('The health-data connection is unavailable. Try again when you are connected to your account.')
        setLoading(false)
        return
      }

      setLoading(true)
      setLoadError(null)
      try {
        // Only request the fields used by the blood-pressure insight. This keeps
        // unrelated optional columns from preventing the web view from loading.
        const { data: measData, error: measurementError } = await supabase
          .from('health_measurements')
          .select('id, recorded_at, heart_rate_bpm, resting_heart_rate_bpm, systolic_mmhg, diastolic_mmhg')
          .eq('user_id', user.id)
          .order('recorded_at', { ascending: false })
          .limit(1000)

        if (measurementError) throw measurementError
        setMeasurements((measData ?? []).map((reading) => ({
          ...reading,
          heart_rate_bpm: reading.heart_rate_bpm ?? null,
          resting_heart_rate_bpm: reading.resting_heart_rate_bpm ?? null,
          spo2_pct: null,
          temperature_c: null,
          steps: null,
          sleep_minutes: null,
        })) as MeasurementForAnalysis[])

        // Fetch recent activities
        const { data: actData } = await (supabase.from('activity_context' as any) as any)
          .select('id, occurred_at, activity_type, intensity')
          .eq('user_id', user.id)
          .order('occurred_at', { ascending: false })
          .limit(50)

        if (actData) setActivities(actData as ActivityContextForAnalysis[])

        const { data: symptomData, error: symptomError } = await (supabase.from('symptoms' as any) as any)
          .select('occurred_at, name, severity, notes')
          .eq('user_id', user.id)
          .order('occurred_at', { ascending: false })
          .limit(50)

        if (symptomError) {
          console.warn('Symptom history is unavailable to insights:', symptomError.message)
          setSymptoms([])
        } else {
          setSymptoms((symptomData ?? []) as Array<{ occurred_at: string; name: string; severity: number | null; notes: string | null }>)
        }
      } catch (err) {
        console.error('Error loading data for insights:', err)
        setLoadError('We could not load your latest readings. Check your connection and try refreshing this page.')
      } finally {
        setLoading(false)
      }
    }

    void loadData()
  }, [user, refreshKey])

  const clinicalEvaluation = evaluateClinicalTrends10Day(measurements, activities)
  const monitoringWindow = selectLatestTenDayMonitoringWindow(measurements)
  const heartRatePattern = analyzeHeartRatePattern(measurements)
  const stageTwo = clinicalEvaluation.status === 'hypertension_stage_2'
  const stageOne = clinicalEvaluation.status === 'hypertension_stage_1'
  const recentCutoff = Date.now() - 10 * 24 * 60 * 60 * 1000
  const heartbeatSymptoms = symptoms.filter((symptom) => {
    const reportedAt = Date.parse(symptom.occurred_at)
    return Number.isFinite(reportedAt) && reportedAt >= recentCutoff
      && /palpitation|irregular[\s-]*heart(?:beat| rhythm)|heart[\s-]*flutter/i.test(`${symptom.name} ${symptom.notes ?? ''}`)
  })

  return (
    <>
      <PageHeader
        title="Insights & Clinical Analysis"
        description="AI-powered 10-day rolling baseline intelligence and pattern monitoring."
      />

      <div className="space-y-6">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setRefreshKey((key) => key + 1)}
            disabled={loading}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-ink px-3 py-2 text-sm text-snow transition hover:bg-raised disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Refreshing…' : 'Refresh readings'}
          </button>
        </div>

        {loadError && (
          <div role="alert">
            <Card className="border border-red-400/40 bg-red-400/5 p-4 text-sm text-red-200">
              {loadError}
            </Card>
          </div>
        )}

        {/* 10-Day Sustained Clinical Pattern Card */}
        <Card className={`p-6 border ${
          stageTwo
            ? 'border-red-400/40 bg-red-400/5'
            : stageOne
              ? 'border-amber-400/40 bg-amber-400/5'
              : 'border-line bg-ink'
        }`}>
          <div className="flex items-center gap-3 mb-4">
            <div className={`flex size-11 items-center justify-center rounded-2xl font-bold ${
              stageTwo
                ? 'bg-red-400/20 text-red-300'
                : stageOne
                  ? 'bg-amber-400/20 text-amber-300'
                  : 'bg-pulse/10 text-pulse'
            }`}>
              {stageTwo || stageOne ? <AlertTriangle className="size-5" /> : <TrendingUp className="size-5" />}
            </div>
            <div>
              <h2 className="font-display text-lg text-snow">{clinicalEvaluation.title}</h2>
              <p className="text-xs text-haze">Recent blood pressure pattern · screening ranges, not a diagnosis</p>
            </div>
          </div>

          {loading ? (
            <p className="text-sm text-haze">Analyzing health telemetry patterns...</p>
          ) : (
            <p className="text-sm text-snow leading-relaxed">
              {clinicalEvaluation.message}
            </p>
          )}
        </Card>

        <Card className={`p-5 border ${heartbeatSymptoms.length ? 'border-amber-400/35 bg-amber-400/5' : 'border-line bg-ink'}`}>
          <div className="flex items-start gap-3">
            <div className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${heartbeatSymptoms.length ? 'bg-amber-400/15 text-amber-200' : 'bg-pulse/10 text-pulse'}`}>
              <HeartPulse className="size-5" />
            </div>
            <div>
              <h2 className="font-display text-base text-snow">Heart-rate trend</h2>
              {loading ? (
                <p className="mt-1 text-sm leading-6 text-haze">Loading your saved heart-rate readings…</p>
              ) : heartRatePattern.status === 'no_readings' ? (
                <p className="mt-1 text-sm leading-6 text-haze">No heart-rate readings were found for this account. Add or sync heart-rate readings in Health Data to see your recent pattern.</p>
              ) : (
                <>
                  <div className="mt-3 grid gap-2 sm:grid-cols-3">
                    <div className="rounded-xl border border-line bg-ink/60 p-3">
                      <p className="text-xs text-haze">Latest {heartRatePattern.readingType === 'resting' ? 'resting ' : ''}reading</p>
                      <p className="mt-1 text-xl font-semibold text-snow">{Math.round(heartRatePattern.latestValue ?? 0)} <span className="text-xs font-medium text-haze">bpm</span></p>
                      <p className="mt-1 text-[11px] text-haze">{heartRatePattern.latestAt ? new Date(heartRatePattern.latestAt).toLocaleString() : '—'}</p>
                    </div>
                    <div className="rounded-xl border border-line bg-ink/60 p-3">
                      <p className="text-xs text-haze">Latest day median</p>
                      <p className="mt-1 text-xl font-semibold text-snow">{heartRatePattern.latestDayMedian === null ? '—' : Math.round(heartRatePattern.latestDayMedian)} <span className="text-xs font-medium text-haze">bpm</span></p>
                      <p className="mt-1 text-[11px] text-haze">{heartRatePattern.dayCount} day{heartRatePattern.dayCount === 1 ? '' : 's'} · {heartRatePattern.readingCount} readings</p>
                    </div>
                    <div className="rounded-xl border border-line bg-ink/60 p-3">
                      <p className="text-xs text-haze">Earlier days’ median</p>
                      <p className="mt-1 text-xl font-semibold text-snow">{heartRatePattern.previousDaysMedian === null ? '—' : Math.round(heartRatePattern.previousDaysMedian)} <span className="text-xs font-medium text-haze">bpm</span></p>
                      <p className="mt-1 text-[11px] text-haze">Comparison baseline</p>
                    </div>
                  </div>
                  {heartRatePattern.status === 'trend' && heartRatePattern.latestDayMedian !== null && heartRatePattern.previousDaysMedian !== null ? (
                    <p className="mt-2 text-sm leading-6 text-snow">
                      {heartRatePattern.changeFromPrevious === 0 ? 'Your latest day median matches the earlier days’ median.' : `Your latest day median is ${Math.abs(Math.round(heartRatePattern.changeFromPrevious ?? 0))} bpm ${heartRatePattern.changeFromPrevious! > 0 ? 'higher' : 'lower'} than the earlier days’ median.`}
                    </p>
                  ) : (
                    <p className="mt-2 text-sm leading-6 text-haze">Aura needs readings from at least two different days to compare this with your recent pattern. Newer readings will not replace the last completed comparison until another multi-day window is available.</p>
                  )}
                  {heartRatePattern.hasPendingReadings && <p className="mt-2 text-xs leading-5 text-haze">Newer heart-rate readings are accumulating; the last completed comparison remains visible until a new multi-day window is ready.</p>}
                </>
              )}
              {heartbeatSymptoms.length ? (
                <>
                  <p className="mt-1 text-sm leading-6 text-haze">
                    You also recorded {heartbeatSymptoms[0].name.toLowerCase()} on {new Date(heartbeatSymptoms[0].occurred_at).toLocaleString()}. Recurrent palpitations should be discussed with a healthcare professional; heart-rate readings alone cannot confirm an arrhythmia.
                  </p>
                  <p className="mt-2 text-xs leading-5 text-haze">
                    Seek urgent medical help if palpitations occur with chest pain, fainting, or severe shortness of breath.
                  </p>
                </>
              ) : (
                <p className="mt-2 text-xs leading-5 text-haze">
                  This compares heart-rate numbers, not heartbeat rhythm, and does not adjust for activity. If you notice palpitations, record them under Health Data → Symptoms and discuss recurring episodes with a healthcare professional. <a className="underline decoration-pulse/50 underline-offset-2 hover:text-snow" href="https://www.heart.org/en/health-topics/high-blood-pressure/The-facts-about-high-blood-pressure/all-about-heart-rate-pulse" target="_blank" rel="noreferrer">About heart rate</a>.
                </p>
              )}
            </div>
          </div>
        </Card>

        {/* Supporting Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="p-5 border border-line bg-ink">
            <div className="flex items-center gap-3 mb-2">
              <div className="flex size-9 items-center justify-center rounded-xl bg-pulse/10 text-pulse">
                <Calendar className="size-4" />
              </div>
              <h3 className="font-display text-sm text-snow">Latest Analyzed Window</h3>
            </div>
            <p className="text-xs text-haze">
              {!monitoringWindow.endsAt
                ? 'No blood-pressure readings were loaded for this account. Add or sync readings in Health Data, then refresh.'
                : monitoringWindow.isComplete
                  ? `Analyzed 10-day blood-pressure window ending ${new Date(monitoringWindow.endsAt).toLocaleDateString()}: ${monitoringWindow.measurements.length} readings across ${monitoringWindow.dayCount} days. ${monitoringWindow.hasPendingReadings ? 'Newer readings are accumulating; this analysis stays visible until they form a multi-day window.' : 'This analysis stays visible until enough newer readings are available for the next analysis.'}`
                  : `Collecting the first 10-day sample: ${monitoringWindow.measurements.length} reading${monitoringWindow.measurements.length === 1 ? '' : 's'} across ${monitoringWindow.dayCount} day${monitoringWindow.dayCount === 1 ? '' : 's'}. Aura needs readings from at least two different days to analyze a pattern.`}
            </p>
          </Card>

          <Card className="p-5 border border-line bg-ink">
            <div className="flex items-center gap-3 mb-2">
              <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300">
                <CheckCircle2 className="size-4" />
              </div>
              <h3 className="font-display text-sm text-snow">How this pattern is graded</h3>
            </div>
            <p className="text-xs text-haze">
              Blood pressure is averaged from readings on separate days and compared with reference ranges. Only a clinician can diagnose hypertension; stress or anxiety may affect readings, but this analysis cannot identify the cause or diagnose anxiety.
            </p>
          </Card>
        </div>
      </div>
    </>
  )
}
