import { useEffect, useState } from 'react';
import { getSupabaseClient } from '../lib/supabase';

type ActiveAlert = {
  userId: string;
  key: string;
  alerts: string[];
};

function getStoredAlert(storageKey: string): ActiveAlert | null {
  try {
    const stored = localStorage.getItem(storageKey);
    if (!stored) return null;

    const alert = JSON.parse(stored) as ActiveAlert;
    return typeof alert.userId === 'string' && typeof alert.key === 'string' && Array.isArray(alert.alerts) ? alert : null;
  } catch {
    return null;
  }
}

export function ActiveAlertBanner() {
  const [alert, setAlert] = useState<ActiveAlert | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadActiveAlert() {
      const supabase = getSupabaseClient();
      if (!supabase) return;

      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;

      const storageKey = `aura.active-health-alert:${user.id}`;
      const dismissedKey = `aura.dismissed-health-alert:${user.id}`;
      const storedAlert = getStoredAlert(storageKey);
      const dismissedAlertKey = localStorage.getItem(dismissedKey);

      if (storedAlert && storedAlert.key !== dismissedAlertKey) {
        setAlert(storedAlert);
        return;
      }

      if (storedAlert) localStorage.removeItem(storageKey);

      const { data: readings } = await supabase
        .from('health_measurements')
        .select('*')
        .eq('user_id', user.id)
        .order('recorded_at', { ascending: false })
        .limit(5) as { data: Array<any> | null; error: any };

      if (!readings?.length || cancelled) return;

      const latest = readings[0];
      const detectedAlerts: string[] = [];

      if (latest.spo2_pct !== null && latest.spo2_pct < 94) {
        detectedAlerts.push(`Low Oxygen Saturation (${latest.spo2_pct}%).`);
      }

      if (latest.systolic_mmhg !== null && latest.systolic_mmhg >= 130) {
        detectedAlerts.push(`Elevated Blood Pressure (${latest.systolic_mmhg}/${latest.diastolic_mmhg ?? '--'} mmHg).`);
      }

      if (latest.temperature_c !== null && latest.temperature_c > 37.5) {
        detectedAlerts.push(`Elevated Temperature (${latest.temperature_c}°C).`);
      }

      if (latest.heart_rate_bpm !== null && (latest.heart_rate_bpm > 110 || latest.heart_rate_bpm < 45)) {
        detectedAlerts.push(`Abnormal Heart Rate (${latest.heart_rate_bpm} BPM).`);
      }

      if (detectedAlerts.length === 0) {
        setAlert(null);
        return;
      }

      const nextAlert: ActiveAlert = {
        userId: user.id,
        key: `${latest.id}:${detectedAlerts.join('|')}`,
        alerts: detectedAlerts,
      };

      if (nextAlert.key === dismissedAlertKey) {
        setAlert(null);
        return;
      }

      try {
        localStorage.setItem(storageKey, JSON.stringify(nextAlert));
      } catch {
        // Keep the alert visible for this session if persistent storage is unavailable.
      }
      setAlert(nextAlert);
    }

    void loadActiveAlert();
    return () => { cancelled = true; };
  }, [refreshKey]);

  function dismissAlert() {
    if (!alert) return;

    try {
      localStorage.setItem(`aura.dismissed-health-alert:${alert.userId}`, alert.key);
      localStorage.removeItem(`aura.active-health-alert:${alert.userId}`);
    } catch {
      // The card can still be dismissed for the current app session.
    }

    setAlert(null);
    setRefreshKey((value) => value + 1);
  }

  if (!alert) return null;

  return (
    <section role="alert" className="my-2 space-y-2 rounded-2xl border border-red-500/40 bg-red-950/80 p-4 text-red-200 shadow-xl backdrop-blur-md">
      <div className="flex flex-wrap items-start gap-3">
        <h2 className="flex min-w-0 flex-1 items-start gap-2 text-sm font-bold leading-5 [overflow-wrap:anywhere]">
          <span aria-hidden="true">🚨</span>
          <span>Clinical Decision Support: Attention Required</span>
        </h2>
        <button
          type="button"
          onClick={dismissAlert}
          className="relative z-10 ml-auto shrink-0 whitespace-nowrap rounded-lg bg-red-900 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-200"
          aria-label="Dismiss health alert"
        >
          Dismiss
        </button>
      </div>
      <ul className="list-inside list-disc space-y-1 text-xs text-red-100">
        {alert.alerts.map((message) => <li key={message}>{message}</li>)}
      </ul>
    </section>
  );
}
