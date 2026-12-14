import {
  ActivityState,
  DEFAULT_THRESHOLDS,
  HealthProfile,
  RegisteredClinic,
  ThresholdConfig,
  VitalReading,
} from '../types';

export type EvaluationOutcome =
  | { status: 'normal'; note: string }
  | { status: 'pending_recheck'; reasons: string[]; consecutiveCount: number; requiredCount: number }
  | { status: 'danger_confirmed'; reasons: string[] };

export class DangerDetector {
  private consecutiveAbnormalCount = 0;

  reset(): void {
    this.consecutiveAbnormalCount = 0;
  }

  evaluate(
    reading: VitalReading,
    config: ThresholdConfig = DEFAULT_THRESHOLDS
  ): EvaluationOutcome {
    if (reading.fallDetected) {
      this.consecutiveAbnormalCount = 0;
      return {
        status: 'danger_confirmed',
        reasons: ['Potential fall detected by motion sensor'],
      };
    }

    const reasons: string[] = [];
    let exerciseNote: string | null = null;

    if (reading.heartRateBpm !== null) {
      if (reading.heartRateBpm < config.restingHrMin) {
        reasons.push(`Bradycardia: HR ${reading.heartRateBpm} bpm (< ${config.restingHrMin} bpm)`);
      } else if (reading.heartRateBpm > config.restingHrMax) {
        if (reading.activityState === 'EXERCISING') {
          exerciseNote = `Elevated HR (${reading.heartRateBpm} bpm) ignored during Exercising state`;
        } else {
          reasons.push(`Resting tachycardia: HR ${reading.heartRateBpm} bpm (> ${config.restingHrMax} bpm)`);
        }
      }
    }

    if (reading.spo2Percent !== null && reading.spo2Percent < config.spo2Min) {
      reasons.push(`Low oxygen saturation: SpO2 ${reading.spo2Percent}% (< ${config.spo2Min}%)`);
    }

    if (reading.systolicMmHg !== null && reading.diastolicMmHg !== null) {
      if (
        reading.systolicMmHg >= config.bpSystolicMax ||
        reading.diastolicMmHg >= config.bpDiastolicMax
      ) {
        reasons.push(
          `Hypertensive crisis: BP ${reading.systolicMmHg}/${reading.diastolicMmHg} mmHg (>= ${config.bpSystolicMax}/${config.bpDiastolicMax})`
        );
      } else if (reading.systolicMmHg < config.bpSystolicMin) {
        reasons.push(
          `Hypotension: systolic BP ${reading.systolicMmHg} mmHg (< ${config.bpSystolicMin} mmHg)`
        );
      }
    }

    if (reasons.length === 0) {
      this.consecutiveAbnormalCount = 0;
      return {
        status: 'normal',
        note: exerciseNote ?? 'All vitals within configured safety thresholds',
      };
    }

    this.consecutiveAbnormalCount += 1;
    const required = Math.max(1, config.requiredConsecutiveAbnormal);

    if (this.consecutiveAbnormalCount >= required) {
      this.consecutiveAbnormalCount = 0;
      return {
        status: 'danger_confirmed',
        reasons,
      };
    }

    return {
      status: 'pending_recheck',
      reasons,
      consecutiveCount: this.consecutiveAbnormalCount,
      requiredCount: required,
    };
  }
}

export type SimulatorScenarioId =
  | 'normal_rest'
  | 'exercise_high_hr'
  | 'resting_tachycardia'
  | 'bradycardia'
  | 'low_spo2'
  | 'high_bp'
  | 'low_bp'
  | 'fall_event';

export interface SimulatorScenario {
  id: SimulatorScenarioId;
  label: string;
  summary: string;
  isDanger: boolean;
}

export const SIMULATOR_SCENARIOS: SimulatorScenario[] = [
  { id: 'normal_rest', label: 'Normal Resting', summary: '72 bpm · 98% SpO2 · 118/76 mmHg', isDanger: false },
  { id: 'exercise_high_hr', label: 'Exercise (HR 156 Ignored)', summary: '156 bpm while Exercising', isDanger: false },
  { id: 'resting_tachycardia', label: 'Resting High HR', summary: '148 bpm while Resting', isDanger: true },
  { id: 'bradycardia', label: 'Low HR (Bradycardia)', summary: '34 bpm while Resting', isDanger: true },
  { id: 'low_spo2', label: 'Low SpO2 (Hypoxia)', summary: '85% SpO2 via Health Connect', isDanger: true },
  { id: 'high_bp', label: 'Hypertensive Crisis', summary: '192/124 mmHg via BP cuff', isDanger: true },
  { id: 'low_bp', label: 'Low Blood Pressure', summary: '82/54 mmHg via BP cuff', isDanger: true },
  { id: 'fall_event', label: 'Sudden Fall Event', summary: 'Watch accelerometer trigger', isDanger: true },
];

export function generateSimulatedReading(
  scenarioId: SimulatorScenarioId,
  nowMs: number = Date.now()
): VitalReading {
  const id = `sim-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;
  const jitter = Math.floor(Math.random() * 5) - 2;

  switch (scenarioId) {
    case 'normal_rest':
      return {
        id,
        heartRateBpm: 72 + jitter,
        heartRateSource: 'WEAR_OS_HEALTH_SERVICES',
        heartRateTimestampMs: nowMs,
        activityState: 'RESTING',
        spo2Percent: 98,
        spo2Source: 'HEALTH_CONNECT',
        spo2TimestampMs: nowMs - 20_000,
        systolicMmHg: 118,
        diastolicMmHg: 76,
        bpSource: 'HEALTH_CONNECT',
        bpTimestampMs: nowMs - 60_000,
        fallDetected: false,
        fallSource: null,
        recordedAtMs: nowMs,
      };
    case 'exercise_high_hr':
      return {
        id,
        heartRateBpm: 156 + jitter,
        heartRateSource: 'WEAR_OS_HEALTH_SERVICES',
        heartRateTimestampMs: nowMs,
        activityState: 'EXERCISING',
        spo2Percent: 97,
        spo2Source: 'HEALTH_CONNECT',
        spo2TimestampMs: nowMs - 25_000,
        systolicMmHg: 136,
        diastolicMmHg: 82,
        bpSource: 'HEALTH_CONNECT',
        bpTimestampMs: nowMs - 90_000,
        fallDetected: false,
        fallSource: null,
        recordedAtMs: nowMs,
      };
    case 'resting_tachycardia':
      return {
        id,
        heartRateBpm: 148,
        heartRateSource: 'SIMULATOR',
        heartRateTimestampMs: nowMs,
        activityState: 'RESTING',
        spo2Percent: 96,
        spo2Source: 'HEALTH_CONNECT',
        spo2TimestampMs: nowMs - 15_000,
        systolicMmHg: 128,
        diastolicMmHg: 82,
        bpSource: 'HEALTH_CONNECT',
        bpTimestampMs: nowMs - 45_000,
        fallDetected: false,
        fallSource: null,
        recordedAtMs: nowMs,
      };
    case 'bradycardia':
      return {
        id,
        heartRateBpm: 34,
        heartRateSource: 'SIMULATOR',
        heartRateTimestampMs: nowMs,
        activityState: 'RESTING',
        spo2Percent: 95,
        spo2Source: 'HEALTH_CONNECT',
        spo2TimestampMs: nowMs - 15_000,
        systolicMmHg: 102,
        diastolicMmHg: 66,
        bpSource: 'HEALTH_CONNECT',
        bpTimestampMs: nowMs - 45_000,
        fallDetected: false,
        fallSource: null,
        recordedAtMs: nowMs,
      };
    case 'low_spo2':
      return {
        id,
        heartRateBpm: 104,
        heartRateSource: 'WEAR_OS_HEALTH_SERVICES',
        heartRateTimestampMs: nowMs,
        activityState: 'RESTING',
        spo2Percent: 85,
        spo2Source: 'SIMULATOR',
        spo2TimestampMs: nowMs,
        systolicMmHg: 122,
        diastolicMmHg: 78,
        bpSource: 'HEALTH_CONNECT',
        bpTimestampMs: nowMs - 30_000,
        fallDetected: false,
        fallSource: null,
        recordedAtMs: nowMs,
      };
    case 'high_bp':
      return {
        id,
        heartRateBpm: 94,
        heartRateSource: 'WEAR_OS_HEALTH_SERVICES',
        heartRateTimestampMs: nowMs,
        activityState: 'RESTING',
        spo2Percent: 97,
        spo2Source: 'HEALTH_CONNECT',
        spo2TimestampMs: nowMs - 15_000,
        systolicMmHg: 192,
        diastolicMmHg: 124,
        bpSource: 'SIMULATOR',
        bpTimestampMs: nowMs,
        fallDetected: false,
        fallSource: null,
        recordedAtMs: nowMs,
      };
    case 'low_bp':
      return {
        id,
        heartRateBpm: 108,
        heartRateSource: 'WEAR_OS_HEALTH_SERVICES',
        heartRateTimestampMs: nowMs,
        activityState: 'RESTING',
        spo2Percent: 96,
        spo2Source: 'HEALTH_CONNECT',
        spo2TimestampMs: nowMs - 15_000,
        systolicMmHg: 82,
        diastolicMmHg: 54,
        bpSource: 'SIMULATOR',
        bpTimestampMs: nowMs,
        fallDetected: false,
        fallSource: null,
        recordedAtMs: nowMs,
      };
    case 'fall_event':
      return {
        id,
        heartRateBpm: 112,
        heartRateSource: 'WEAR_OS_HEALTH_SERVICES',
        heartRateTimestampMs: nowMs,
        activityState: 'RESTING',
        spo2Percent: 96,
        spo2Source: 'HEALTH_CONNECT',
        spo2TimestampMs: nowMs - 20_000,
        systolicMmHg: 120,
        diastolicMmHg: 78,
        bpSource: 'HEALTH_CONNECT',
        bpTimestampMs: nowMs - 40_000,
        fallDetected: true,
        fallSource: 'SIMULATOR',
        recordedAtMs: nowMs,
      };
  }
}

export function formatVitalSummary(reading: VitalReading | null): string {
  if (!reading) return 'Manual SOS triggered';
  const parts: string[] = [];
  if (reading.heartRateBpm !== null) {
    parts.push(`HR: ${reading.heartRateBpm} bpm (${reading.activityState === 'EXERCISING' ? 'Exercising' : 'Resting'})`);
  }
  if (reading.spo2Percent !== null) {
    parts.push(`SpO2: ${reading.spo2Percent}%`);
  }
  if (reading.systolicMmHg !== null && reading.diastolicMmHg !== null) {
    parts.push(`BP: ${reading.systolicMmHg}/${reading.diastolicMmHg} mmHg`);
  }
  if (reading.fallDetected) {
    parts.push('Fall: Detected');
  }
  return parts.length > 0 ? parts.join(' · ') : 'Manual SOS triggered';
}

export function buildEmergencySmsMessage(params: {
  profile: HealthProfile;
  reason: string;
  reading: VitalReading | null;
  latitude: number;
  longitude: number;
  timestampMs: number;
}): string {
  const { profile, reason, reading, latitude, longitude, timestampMs } = params;
  const timeStr = new Date(timestampMs).toLocaleString();
  const mapsUrl = `https://maps.google.com/?q=${latitude.toFixed(5)},${longitude.toFixed(5)}`;
  return [
    'PULSEGUARD EMERGENCY ALERT (Student Prototype)',
    `Person: ${profile.fullName || 'PulseGuard Patient'}`,
    `Reason: ${reason}`,
    `Vitals: ${formatVitalSummary(reading)}`,
    `Time: ${timeStr}`,
    `Live Location: ${mapsUrl}`,
  ].join('\n');
}

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function rankNearestClinics(
  clinics: RegisteredClinic[],
  lat: number,
  lng: number
): Array<RegisteredClinic & { distanceKm: number }> {
  return [...clinics]
    .filter((c) => c.isActive)
    .map((c) => ({
      ...c,
      distanceKm: distanceKm(lat, lng, c.latitude, c.longitude),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);
}
