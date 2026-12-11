import {
  combineDecisionStatuses,
  decideMetricStatus,
} from './decision'

export type HealthMetricKey =
  | 'heartRate'
  | 'spo2'
  | 'systolic'
  | 'diastolic'
  | 'temperature'
  | 'steps'
  | 'sleepMinutes'

export type AnalysisMaturity =
  | 'INITIAL'
  | 'EARLY_HISTORY'
  | 'EMERGING_PATTERN'
  | 'ESTABLISHED_7_DAY'

export type HealthStatus =
  | 'STABLE'
  | 'MONITOR'
  | 'PRIORITY'

export type MeasurementForAnalysis = {
  id: string
  recorded_at: string
  heart_rate_bpm: number | null
  resting_heart_rate_bpm?: number | null
  spo2_pct: number | null
  systolic_mmhg: number | null
  diastolic_mmhg: number | null
  temperature_c: number | null
  steps: number | null
  sleep_minutes: number | null
}

export type ActivityContextForAnalysis = {
  id?: string
  occurred_at: string
  activity_type: string | null
  intensity?: string | null
}

export type BaselineSummary = {
  metric: HealthMetricKey
  baseline: number | null
  current: number | null
  min: number | null
  max: number | null
  count: number
  deviation: number | null
  deviationPercent: number | null
}

export type MetricAnalysis = {
  metric: HealthMetricKey
  current: number | null
  baseline: number | null
  deviation: number | null
  deviationPercent: number | null
  historyCount: number
  persistentReadings: number
  persistenceWindow: number
  status: HealthStatus
  explanation: string
}

export type ClinicalEvaluationResult = {
  status: 'learning' | 'stable' | 'elevated_activity' | 'hypertension_stage_1' | 'hypertension_stage_2'
  title: string
  message: string
}

export type HealthAnalysis = {
  maturity: AnalysisMaturity
  status: HealthStatus
  measurementCount: number
  windowDays: number
  latestRecordedAt: string | null
  metrics: MetricAnalysis[]
  clinicalEvaluation?: ClinicalEvaluationResult
  summary: string
}

const metricFields: Record<
  HealthMetricKey,
  keyof MeasurementForAnalysis
> = {
  heartRate: 'heart_rate_bpm',
  spo2: 'spo2_pct',
  systolic: 'systolic_mmhg',
  diastolic: 'diastolic_mmhg',
  temperature: 'temperature_c',
  steps: 'steps',
  sleepMinutes: 'sleep_minutes',
}

const allMetrics: HealthMetricKey[] = [
  'heartRate',
  'spo2',
  'systolic',
  'diastolic',
  'temperature',
  'steps',
  'sleepMinutes',
]

function getMetricValue(
  measurement: MeasurementForAnalysis,
  metric: HealthMetricKey,
): number | null {
  const value = measurement[metricFields[metric]]

  if (
    typeof value !== 'number' ||
    !Number.isFinite(value)
  ) {
    return null
  }

  return value
}

function sortMeasurements(
  measurements: MeasurementForAnalysis[],
) {
  return [...measurements].sort(
    (a, b) =>
      new Date(b.recorded_at).getTime() -
      new Date(a.recorded_at).getTime(),
  )
}

export type TenDayMonitoringWindow = {
  measurements: MeasurementForAnalysis[]
  startsAt: string | null
  endsAt: string | null
  dayCount: number
  isComplete: boolean
  hasPendingReadings: boolean
}

/**
 * Keeps the most recent available ten-day blood-pressure sample visible even
 * when it was collected more than ten days ago. Newer BP readings move the
 * window forward; missing days do not erase the previous saved period.
 */
export function selectLatestTenDayMonitoringWindow(
  measurements: MeasurementForAnalysis[],
): TenDayMonitoringWindow {
  const bloodPressureRows = sortMeasurements(measurements).filter((measurement) => {
    const recordedAt = Date.parse(measurement.recorded_at)
    return Number.isFinite(recordedAt)
      && recordedAt <= Date.now()
      && (measurement.systolic_mmhg !== null || measurement.diastolic_mmhg !== null)
  })
  const latest = bloodPressureRows[0]
  if (!latest) {
    return { measurements: [], startsAt: null, endsAt: null, dayCount: 0, isComplete: false, hasPendingReadings: false }
  }

  const windowFor = (anchor: MeasurementForAnalysis) => {
    const endTime = Date.parse(anchor.recorded_at)
    const startTime = endTime - 10 * 24 * 60 * 60 * 1000
    const windowMeasurements = bloodPressureRows.filter((measurement) => {
      const recordedAt = Date.parse(measurement.recorded_at)
      return recordedAt >= startTime && recordedAt <= endTime
    })
    const days = new Set(windowMeasurements.map((measurement) => {
      const date = new Date(measurement.recorded_at)
      return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
    }))
    return {
      measurements: windowMeasurements,
      startsAt: new Date(startTime).toISOString(),
      endsAt: anchor.recorded_at,
      dayCount: days.size,
    }
  }

  const latestWindow = windowFor(latest)
  for (let index = 0; index < bloodPressureRows.length; index += 1) {
    const candidate = windowFor(bloodPressureRows[index])
    if (candidate.dayCount >= 2) {
      return { ...candidate, isComplete: true, hasPendingReadings: index > 0 }
    }
  }

  return { ...latestWindow, isComplete: false, hasPendingReadings: false }
}

export type HeartRatePatternResult = {
  status: 'no_readings' | 'collecting' | 'trend'
  readingType: 'resting' | 'general'
  latestValue: number | null
  latestAt: string | null
  latestDayMedian: number | null
  previousDaysMedian: number | null
  changeFromPrevious: number | null
  readingCount: number
  dayCount: number
  windowEndsAt: string | null
  hasPendingReadings: boolean
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle]
}

/**
 * Summarizes available heart-rate readings as daily medians and compares the
 * latest analyzed day with earlier days in its ten-day sample window.
 * This is a rate trend only; it does not evaluate electrical heart rhythm.
 */
export function analyzeHeartRatePattern(
  measurements: MeasurementForAnalysis[],
): HeartRatePatternResult {
  const validRows = sortMeasurements(measurements).filter((measurement) => {
    const recordedAt = Date.parse(measurement.recorded_at)
    return Number.isFinite(recordedAt) && recordedAt <= Date.now()
      && (typeof measurement.heart_rate_bpm === 'number' && Number.isFinite(measurement.heart_rate_bpm)
        || typeof measurement.resting_heart_rate_bpm === 'number' && Number.isFinite(measurement.resting_heart_rate_bpm))
  })
  const latestResting = validRows.find((measurement) => typeof measurement.resting_heart_rate_bpm === 'number' && Number.isFinite(measurement.resting_heart_rate_bpm))
  const latestGeneral = validRows.find((measurement) => typeof measurement.heart_rate_bpm === 'number' && Number.isFinite(measurement.heart_rate_bpm))
  const readingType: HeartRatePatternResult['readingType'] = latestResting
    && (!latestGeneral || Date.parse(latestResting.recorded_at) >= Date.parse(latestGeneral.recorded_at))
    ? 'resting'
    : 'general'
  const valueFor = (measurement: MeasurementForAnalysis) => readingType === 'resting'
    ? measurement.resting_heart_rate_bpm
    : measurement.heart_rate_bpm
  const rows = validRows.filter((measurement) => {
    const value = valueFor(measurement)
    return typeof value === 'number' && Number.isFinite(value)
  })
  if (!rows.length) {
    return {
      status: 'no_readings', readingType, latestValue: null, latestAt: null,
      latestDayMedian: null, previousDaysMedian: null, changeFromPrevious: null,
      readingCount: 0, dayCount: 0, windowEndsAt: null, hasPendingReadings: false,
    }
  }

  const windowFor = (anchor: MeasurementForAnalysis) => {
    const endTime = Date.parse(anchor.recorded_at)
    const startTime = endTime - 10 * 24 * 60 * 60 * 1000
    const windowRows = rows.filter((measurement) => {
      const recordedAt = Date.parse(measurement.recorded_at)
      return recordedAt >= startTime && recordedAt <= endTime
    })
    const daily = new Map<string, number[]>()
    for (const measurement of windowRows) {
      const date = new Date(measurement.recorded_at)
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
      const value = valueFor(measurement) as number
      daily.set(key, [...(daily.get(key) ?? []), value])
    }
    const dailyMedians = [...daily.entries()]
      .map(([day, values]) => ({ day, median: median(values) }))
      .sort((a, b) => a.day.localeCompare(b.day))
    return { windowRows, dailyMedians }
  }

  let selectedWindow = windowFor(rows[0])
  let hasPendingReadings = false
  for (let index = 0; index < rows.length; index += 1) {
    const candidate = windowFor(rows[index])
    if (candidate.dailyMedians.length >= 2) {
      selectedWindow = candidate
      hasPendingReadings = index > 0
      break
    }
  }

  const daily = selectedWindow.dailyMedians
  const latestDay = daily.at(-1) ?? null
  const analyzedLatest = selectedWindow.windowRows[0]
  const previousDays = daily.slice(0, -1).map((entry) => entry.median)
  const previousDaysMedian = previousDays.length ? median(previousDays) : null
  const latestValue = valueFor(analyzedLatest) as number
  const latestAt = analyzedLatest.recorded_at
  return {
    status: daily.length >= 2 ? 'trend' : 'collecting',
    readingType,
    latestValue,
    latestAt,
    latestDayMedian: latestDay?.median ?? null,
    previousDaysMedian,
    changeFromPrevious: latestDay && previousDaysMedian !== null
      ? latestDay.median - previousDaysMedian
      : null,
    readingCount: selectedWindow.windowRows.length,
    dayCount: daily.length,
    windowEndsAt: latestDay ? latestAt : null,
    hasPendingReadings,
  }
}

/**
 * Determines how mature the user's personal history is.
 */
export function getAnalysisMaturity(
  measurements: MeasurementForAnalysis[],
): AnalysisMaturity {
  if (measurements.length === 0) {
    return 'INITIAL'
  }

  const sorted = sortMeasurements(measurements)

  const latestTime = new Date(
    sorted[0].recorded_at,
  ).getTime()

  if (!Number.isFinite(latestTime)) {
    return 'INITIAL'
  }

  const earliestValidMeasurement = [...sorted]
    .reverse()
    .find((measurement) => {
      const time = new Date(
        measurement.recorded_at,
      ).getTime()

      return Number.isFinite(time)
    })

  if (!earliestValidMeasurement) {
    return 'INITIAL'
  }

  const earliestTime = new Date(
    earliestValidMeasurement.recorded_at,
  ).getTime()

  const historySpanDays =
    (latestTime - earliestTime) /
    (24 * 60 * 60 * 1000)

  if (historySpanDays <= 0) {
    return 'INITIAL'
  }

  if (historySpanDays < 2) {
    return 'EARLY_HISTORY'
  }

  if (historySpanDays < 7) {
    return 'EMERGING_PATTERN'
  }

  return 'ESTABLISHED_7_DAY'
}

/**
 * Calculates a personal baseline from previous readings
 * inside the latest 7-day window.
 */
function calculateMetricSummary(
  measurements: MeasurementForAnalysis[],
  metric: HealthMetricKey,
): BaselineSummary {
  if (measurements.length === 0) {
    return {
      metric,
      baseline: null,
      current: null,
      min: null,
      max: null,
      count: 0,
      deviation: null,
      deviationPercent: null,
    }
  }

  const sorted = sortMeasurements(measurements)

  const current = getMetricValue(
    sorted[0],
    metric,
  )

  const latestTime = new Date(
    sorted[0].recorded_at,
  ).getTime()

  if (!Number.isFinite(latestTime)) {
    return {
      metric,
      baseline: null,
      current,
      min: null,
      max: null,
      count: 0,
      deviation: null,
      deviationPercent: null,
    }
  }

  const sevenDaysAgo =
    latestTime -
    7 * 24 * 60 * 60 * 1000

  const previousValues = sorted
    .filter((measurement, index) => {
      if (index === 0) return false

      const time = new Date(
        measurement.recorded_at,
      ).getTime()

      return (
        Number.isFinite(time) &&
        time >= sevenDaysAgo &&
        time <= latestTime
      )
    })
    .map((measurement) =>
      getMetricValue(
        measurement,
        metric,
      ),
    )
    .filter(
      (value): value is number =>
        value !== null,
    )

  if (current === null) {
    return {
      metric,
      baseline: null,
      current: null,
      min:
        previousValues.length > 0
          ? Math.min(...previousValues)
          : null,
      max:
        previousValues.length > 0
          ? Math.max(...previousValues)
          : null,
      count: previousValues.length,
      deviation: null,
      deviationPercent: null,
    }
  }

  if (previousValues.length === 0) {
    return {
      metric,
      baseline: null,
      current,
      min: current,
      max: current,
      count: 0,
      deviation: null,
      deviationPercent: null,
    }
  }

  const baseline =
    previousValues.reduce(
      (sum, value) => sum + value,
      0,
    ) / previousValues.length

  const deviation = current - baseline

  const deviationPercent =
    baseline !== 0
      ? (deviation / Math.abs(baseline)) * 100
      : null

  return {
    metric,
    baseline,
    current,
    min: Math.min(...previousValues),
    max: Math.max(...previousValues),
    count: previousValues.length,
    deviation,
    deviationPercent,
  }
}

/**
 * Measures whether recent readings repeatedly move in the
 * same direction as the current deviation.
 */
function calculatePersistence(
  measurements: MeasurementForAnalysis[],
  metric: HealthMetricKey,
  baseline: number | null,
): {
  persistentReadings: number
  persistenceWindow: number
} {
  if (
    baseline === null ||
    !Number.isFinite(baseline)
  ) {
    return {
      persistentReadings: 0,
      persistenceWindow: 0,
    }
  }

  const sorted = sortMeasurements(
    measurements,
  )

  const current = getMetricValue(
    sorted[0],
    metric,
  )

  if (current === null) {
    return {
      persistentReadings: 0,
      persistenceWindow: 0,
    }
  }

  const currentDirection =
    current > baseline
      ? 'UP'
      : current < baseline
        ? 'DOWN'
        : 'NONE'

  if (currentDirection === 'NONE') {
    return {
      persistentReadings: 0,
      persistenceWindow: 0,
    }
  }

  const previousValues = sorted
    .slice(1, 4)
    .map((measurement) =>
      getMetricValue(
        measurement,
        metric,
      ),
    )
    .filter(
      (value): value is number =>
        value !== null,
    )

  const persistentReadings =
    previousValues.filter((value) => {
      if (currentDirection === 'UP') {
        return value > baseline
      }

      return value < baseline
    }).length

  return {
    persistentReadings,
    persistenceWindow:
      previousValues.length,
  }
}

export function buildSevenDayBaseline(
  measurements: MeasurementForAnalysis[],
): Record<
  HealthMetricKey,
  BaselineSummary
> {
  return {
    heartRate:
      calculateMetricSummary(
        measurements,
        'heartRate',
      ),
    spo2:
      calculateMetricSummary(
        measurements,
        'spo2',
      ),
    systolic:
      calculateMetricSummary(
        measurements,
        'systolic',
      ),
    diastolic:
      calculateMetricSummary(
        measurements,
        'diastolic',
      ),
    temperature:
      calculateMetricSummary(
        measurements,
        'temperature',
      ),
    steps:
      calculateMetricSummary(
        measurements,
        'steps',
      ),
    sleepMinutes:
      calculateMetricSummary(
        measurements,
        'sleepMinutes',
      ),
  }
}

function hasMeaningfulDeviation(
  deviationPercent: number | null,
): boolean {
  if (
    deviationPercent === null ||
    !Number.isFinite(deviationPercent)
  ) {
    return false
  }

  return Math.abs(deviationPercent) >= 10
}

function analyzeMetric(
  summary: BaselineSummary,
  measurements: MeasurementForAnalysis[],
): MetricAnalysis {
  if (summary.current === null) {
    return {
      metric: summary.metric,
      current: null,
      baseline: summary.baseline,
      deviation: null,
      deviationPercent: null,
      historyCount: summary.count,
      persistentReadings: 0,
      persistenceWindow: 0,
      status: 'STABLE',
      explanation:
        'No current measurement is available for this metric.',
    }
  }

  if (summary.count === 0) {
    return {
      metric: summary.metric,
      current: summary.current,
      baseline: null,
      deviation: null,
      deviationPercent: null,
      historyCount: 0,
      persistentReadings: 0,
      persistenceWindow: 0,
      status: 'STABLE',
      explanation:
        'This is an initial reading. Aura will use it as part of your growing personal health history.',
    }
  }

  const persistence =
    calculatePersistence(
      measurements,
      summary.metric,
      summary.baseline,
    )

  const meaningfulDeviation =
    hasMeaningfulDeviation(
      summary.deviationPercent,
    )

  const status =
    decideMetricStatus({
      metric: summary.metric,
      current: summary.current,
      baseline: summary.baseline,
      deviationPercent:
        summary.deviationPercent,
      historyCount: summary.count,
      persistentReadings:
        persistence.persistentReadings,
      persistenceWindow:
        persistence.persistenceWindow,
      hasMeaningfulDeviation:
        meaningfulDeviation,
    })

  let explanation =
    'This reading is relatively close to your recent personal pattern.'

  if (!meaningfulDeviation) {
    explanation =
      'This reading is relatively close to your recent personal pattern.'
  } else if (
    persistence.persistentReadings >= 3
  ) {
    explanation =
      'This reading differs from your recent personal pattern and similar changes have appeared repeatedly in recent readings.'
  } else if (
    persistence.persistentReadings >= 2
  ) {
    explanation =
      'This reading differs from your recent personal pattern and similar changes have appeared in multiple recent readings.'
  } else {
    explanation =
      'This reading differs from your recent personal pattern, but there is not yet enough repeated evidence to determine whether the change is persistent.'
  }

  return {
    metric: summary.metric,
    current: summary.current,
    baseline: summary.baseline,
    deviation: summary.deviation,
    deviationPercent:
      summary.deviationPercent,
    historyCount: summary.count,
    persistentReadings:
      persistence.persistentReadings,
    persistenceWindow:
      persistence.persistenceWindow,
    status,
    explanation,
  }
}

/**
 * Evaluates a 7-to-10 day rolling baseline of health telemetry,
 * cross-referencing activity logs to distinguish between acute exercise spikes
 * and sustained clinical patterns (e.g., Stage 1 or Stage 2 Hypertension).
 */
export function evaluateClinicalTrends10Day(
  measurements: MeasurementForAnalysis[],
  activities: ActivityContextForAnalysis[] = []
): ClinicalEvaluationResult {
  const windowReadings = selectLatestTenDayMonitoringWindow(measurements ?? []).measurements
  if (windowReadings.length === 0) {
    return {
      status: 'learning',
      title: 'No blood-pressure readings found',
      message: 'Insights did not receive any saved blood-pressure readings for this account. Add or sync readings in Health Data, then refresh. If readings already exist, check that you are signed into the same account.'
    }
  }

  const readingDays = new Set(windowReadings.map((measurement) => {
    const date = new Date(measurement.recorded_at)
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
  }))

  if (readingDays.size < 2) {
    return {
      status: 'learning',
      title: 'Building a blood pressure pattern',
      message: `The latest saved 10-day window contains ${windowReadings.length} blood-pressure reading${windowReadings.length === 1 ? '' : 's'} across ${readingDays.size} day${readingDays.size === 1 ? '' : 's'}. Add readings on another day to compare a pattern. A single high reading is not enough to identify one.`
    }
  }

  const systolicValues = windowReadings
    .map((m) => m.systolic_mmhg)
    .filter((v): v is number => v !== null)
  const diastolicValues = windowReadings
    .map((measurement) => measurement.diastolic_mmhg)
    .filter((value): value is number => value !== null)
  const average = (values: number[]) => values.length
    ? values.reduce((sum, value) => sum + value, 0) / values.length
    : null
  const averageSystolic = average(systolicValues)
  const averageDiastolic = average(diastolicValues)
  const averageLabel = `${averageSystolic === null ? '—' : Math.round(averageSystolic)}/${averageDiastolic === null ? '—' : Math.round(averageDiastolic)} mmHg`

  const activityNearReading = windowReadings.some((measurement) => {
    const measurementTime = Date.parse(measurement.recorded_at)
    return activities.some((activity) => {
      const activityTime = Date.parse(activity.occurred_at)
      const type = activity.activity_type?.toLowerCase() ?? ''
      const isIntense = type.includes('exercise') || type.includes('cycling') || type.includes('high')
      return isIntense && Number.isFinite(activityTime)
        && Math.abs(activityTime - measurementTime) <= 30 * 60 * 1000
    })
  })
  const activityNote = activityNearReading
    ? 'At least one reading was logged near intense activity. Repeat readings while rested and share the record with a healthcare professional.'
    : ''
  const clinicalReviewNote = 'These are screening ranges, not a diagnosis. A healthcare professional must confirm hypertension. Stress or anxiety can affect blood pressure, but these readings cannot determine the cause or diagnose anxiety.'

  const stageTwo = (averageSystolic !== null && averageSystolic >= 140)
    || (averageDiastolic !== null && averageDiastolic >= 90)
  const stageOne = (averageSystolic !== null && averageSystolic >= 130)
    || (averageDiastolic !== null && averageDiastolic >= 80)

  if (stageTwo) {
    return {
      status: 'hypertension_stage_2',
      title: 'Repeated readings in the Stage 2 reference range',
      message: `Your average blood pressure across ${readingDays.size} different days is ${averageLabel}, within the Stage 2 hypertension reference range. Please arrange a prompt review with a healthcare professional. ${activityNote} ${clinicalReviewNote}`.trim(),
    }
  }

  if (stageOne) {
    return {
      status: 'hypertension_stage_1',
      title: 'Repeated readings in the Stage 1 reference range',
      message: `Your average blood pressure across ${readingDays.size} different days is ${averageLabel}, within the Stage 1 hypertension reference range. Please discuss these readings with a healthcare professional. ${activityNote} ${clinicalReviewNote}`.trim(),
    }
  }

  return {
    status: 'stable',
    title: 'No repeated high blood pressure pattern detected',
    message: `Your average blood pressure across ${readingDays.size} different days is ${averageLabel}, below the Stage 1 reference range. This screening result does not rule out health concerns; discuss symptoms or concerns with a healthcare professional.`,
  }
}

// Preserve the existing shared health summary behavior on Dashboard and Health Data.
// The stricter, clinician-facing grading above is used directly by Insights only.
function evaluateSharedClinicalTrends(
  measurements: MeasurementForAnalysis[],
  activities: ActivityContextForAnalysis[] = []
): ClinicalEvaluationResult {
  if (!measurements || measurements.length === 0) {
    return { status: 'learning', title: 'Baseline Learning (0/5)', message: 'Aura is collecting your initial health data to build a 10-day personal baseline.' }
  }

  const sorted = sortMeasurements(measurements)
  const tenDaysAgo = Date.now() - 10 * 24 * 60 * 60 * 1000
  const windowReadings = sorted.filter((measurement) => new Date(measurement.recorded_at).getTime() >= tenDaysAgo)

  if (windowReadings.length < 5) {
    return { status: 'learning', title: `Baseline Learning (${windowReadings.length}/5 minimum)`, message: 'Keep logging your daily readings. Aura requires at least 5 entries across a 10-day window to evaluate sustained patterns.' }
  }

  const systolicValues = windowReadings.map((measurement) => measurement.systolic_mmhg).filter((value): value is number => value !== null)
  if (systolicValues.length === 0) {
    return { status: 'stable', title: 'Stable Baseline', message: 'No blood pressure readings recorded in your 10-day window.' }
  }

  const averageSystolic = systolicValues.reduce((sum, value) => sum + value, 0) / systolicValues.length
  const recentIntenseActivity = activities.find((activity) => {
    const time = new Date(activity.occurred_at).getTime()
    const type = activity.activity_type?.toLowerCase() || ''
    return time >= tenDaysAgo && (type.includes('exercise') || type.includes('cycling') || type.includes('high'))
  })

  if (averageSystolic >= 130 && averageSystolic <= 139) {
    if (recentIntenseActivity) {
      return { status: 'elevated_activity', title: 'Elevated Readings (Activity Linked)', message: `Your 10-day average systolic pressure is ${Math.round(averageSystolic)} mmHg (Stage 1 range), but physical activity (${recentIntenseActivity.activity_type}) was logged nearby. This elevation may be exercise-induced.` }
    }
    return { status: 'hypertension_stage_1', title: 'Sustained Stage 1 Hypertension Pattern', message: `Over your 10-day monitoring window, your average systolic pressure has remained elevated at ${Math.round(averageSystolic)} mmHg at rest (no intense physical activity logged). We recommend consulting your physician.` }
  }
  if (averageSystolic >= 140) {
    return { status: 'hypertension_stage_2', title: 'Sustained Cardiovascular Strain Detected', message: `Clinical Alert: Your 10-day average systolic pressure is averaging ${Math.round(averageSystolic)} mmHg. Sustained patterns at rest indicate elevated cardiovascular strain. Please schedule a doctor consultation.` }
  }
  return { status: 'stable', title: 'Stable 10-Day Baselines', message: 'Your 10-day health telemetry remains within optimal clinical baselines with no sustained anomalies detected.' }
}

export function analyzeHealthHistory(
  measurements: MeasurementForAnalysis[],
  activities: ActivityContextForAnalysis[] = []
): HealthAnalysis {
  const sorted =
    sortMeasurements(measurements)

  if (sorted.length === 0) {
    return {
      maturity: 'INITIAL',
      status: 'STABLE',
      measurementCount: 0,
      windowDays: 0,
      latestRecordedAt: null,
      metrics: [],
      summary:
        'Add a health reading to begin your personal health analysis.',
    }
  }

  const latestRecordedAt =
    sorted[0].recorded_at

  const maturity =
    getAnalysisMaturity(sorted)

  const baselines =
    buildSevenDayBaseline(sorted)

  const metrics = allMetrics
    .map((metric) =>
      analyzeMetric(
        baselines[metric],
        sorted,
      ),
    )
    .filter(
      (analysis) =>
        analysis.current !== null,
    )

  const status =
    combineDecisionStatuses(metrics)

  const clinicalEvaluation = evaluateSharedClinicalTrends(sorted, activities)

  const earliestValidMeasurement =
    [...sorted]
      .reverse()
      .find((measurement) => {
        const time = new Date(
          measurement.recorded_at,
        ).getTime()

        return Number.isFinite(time)
      })

  let windowDays = 0

  if (earliestValidMeasurement) {
    const latestTime = new Date(
      sorted[0].recorded_at,
    ).getTime()

    const earliestTime = new Date(
      earliestValidMeasurement.recorded_at,
    ).getTime()

    if (
      Number.isFinite(latestTime) &&
      Number.isFinite(earliestTime) &&
      latestTime >= earliestTime
    ) {
      windowDays = Math.floor(
        (latestTime - earliestTime) /
          (24 * 60 * 60 * 1000),
      )
    }
  }

  let summary: string

  switch (maturity) {
    case 'INITIAL':
      summary =
        'Your first reading has been analyzed. Aura is beginning to learn your personal pattern.'
      break

    case 'EARLY_HISTORY':
      summary =
        'Aura has started comparing your readings with your recent history. Your personal pattern is still developing.'
      break

    case 'EMERGING_PATTERN':
      summary =
        'Aura is beginning to identify your recent personal pattern. More history will make the comparison more reliable.'
      break

    case 'ESTABLISHED_7_DAY':
      summary =
        'Aura has enough recent history to establish an initial 7-day personal pattern and track changes over time.'
      break
  }

  return {
    maturity,
    status,
    measurementCount:
      sorted.length,
    windowDays,
    latestRecordedAt,
    metrics,
    clinicalEvaluation,
    summary,
  }
}
