export type DataSource =
  | 'WEAR_OS_HEALTH_SERVICES'
  | 'HEALTH_CONNECT'
  | 'MANUAL_ENTRY'
  | 'SIMULATOR';

export const DATA_SOURCE_LABELS: Record<DataSource, string> = {
  WEAR_OS_HEALTH_SERVICES: 'Wear OS Health Services',
  HEALTH_CONNECT: 'Health Connect',
  MANUAL_ENTRY: 'Manual Entry',
  SIMULATOR: 'Simulator Mode',
};

export type ActivityState = 'RESTING' | 'EXERCISING';

export interface VitalReading {
  id: string;
  heartRateBpm: number | null;
  heartRateSource: DataSource | null;
  heartRateTimestampMs: number | null;
  activityState: ActivityState;
  spo2Percent: number | null;
  spo2Source: DataSource | null;
  spo2TimestampMs: number | null;
  systolicMmHg: number | null;
  diastolicMmHg: number | null;
  bpSource: DataSource | null;
  bpTimestampMs: number | null;
  fallDetected: boolean;
  fallSource: DataSource | null;
  recordedAtMs: number;
}

export interface ThresholdConfig {
  restingHrMin: number;
  restingHrMax: number;
  spo2Min: number;
  bpSystolicMax: number;
  bpDiastolicMax: number;
  bpSystolicMin: number;
  requiredConsecutiveAbnormal: number;
}

export const DEFAULT_THRESHOLDS: ThresholdConfig = {
  restingHrMin: 40,
  restingHrMax: 130,
  spo2Min: 90,
  bpSystolicMax: 180,
  bpDiastolicMax: 120,
  bpSystolicMin: 90,
  requiredConsecutiveAbnormal: 2,
};

export interface HealthProfile {
  fullName: string;
  age: number;
  bloodGroup: string;
  medicalConditions: string;
  medications: string;
  emergencyNumber: string;
}

export interface EmergencyContact {
  id: string;
  name: string;
  relationship: string;
  phoneNumber: string;
}

export interface RegisteredClinic {
  id: string;
  ownerUid: string;
  name: string;
  address: string;
  phone: string;
  latitude: number;
  longitude: number;
  isActive: boolean;
  staffUids: string[];
}

export type AlertStatus = 'active' | 'accepted' | 'escalated' | 'resolved' | 'cancelled';

export interface EmergencyAlert {
  id: string;
  patientUid: string;
  patientName: string;
  medicalSnapshot: {
    age: number;
    bloodGroup: string;
    conditions: string;
    medications: string;
  };
  triggerReason: string;
  summaryVitals: string;
  latitude: number;
  longitude: number;
  mapsUrl: string;
  status: AlertStatus;
  assignedClinicIds: string[];
  escalatedClinicIds: string[];
  assignedStaffUids: string[];
  respondingClinicId?: string | null;
  respondingClinicName?: string | null;
  acceptedByUid?: string | null;
  acceptedAtMs?: number | null;
  escalateAtMs: number;
  createdAtMs: number;
  resolvedAtMs?: number | null;
}

export interface ConsentState {
  prototypeDisclaimerAccepted: boolean;
  healthDataConsentGranted: boolean;
  locationConsentGranted: boolean;
}
