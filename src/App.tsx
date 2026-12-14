import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { ClinicDashboard } from './components/ClinicDashboard';
import { SimulatorWorkspace } from './components/SimulatorWorkspace';
import { VitalsHistoryView } from './components/VitalsHistoryView';
import { SetupGuideView } from './components/SetupGuideView';
import {
  ActivityState,
  ConsentState,
  DEFAULT_THRESHOLDS,
  EmergencyAlert,
  EmergencyContact,
  HealthProfile,
  RegisteredClinic,
  ThresholdConfig,
  VitalReading,
} from './types';
import {
  DangerDetector,
  formatVitalSummary,
  generateSimulatedReading,
  rankNearestClinics,
  SimulatorScenarioId,
} from './utils/dangerDetector';
import { playAlarmPulse } from './utils/alarmAudio';

type WorkspaceView = 'clinic' | 'simulator' | 'history' | 'guide';

const DEFAULT_PROFILE: HealthProfile = {
  fullName: 'Student Demo Patient',
  age: 23,
  bloodGroup: 'O+',
  medicalConditions: 'Mild Exercise-Induced Asthma',
  medications: 'Albuterol Inhaler (PRN)',
  emergencyNumber: '911',
};

function PulseGuardApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [activeView, setActiveView] = useState<WorkspaceView>('simulator');

  const [consent, setConsent] = useState<ConsentState>({
    prototypeDisclaimerAccepted: false,
    healthDataConsentGranted: false,
    locationConsentGranted: false,
  });
  const [profile, setProfile] = useState<HealthProfile>(DEFAULT_PROFILE);
  const [thresholds, setThresholds] = useState<ThresholdConfig>(DEFAULT_THRESHOLDS);
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [clinics, setClinics] = useState<RegisteredClinic[]>([]);
  const [readings, setReadings] = useState<VitalReading[]>([]);
  const [patientAlerts, setPatientAlerts] = useState<EmergencyAlert[]>([]);
  const [clinicAlerts, setClinicAlerts] = useState<EmergencyAlert[]>([]);

  const [latitude, setLatitude] = useState(37.7749);
  const [longitude, setLongitude] = useState(-122.4194);
  const [evaluationBanner, setEvaluationBanner] = useState(
    'Monitoring ready — select a scenario or enter readings'
  );
  const [pendingCount, setPendingCount] = useState(0);

  // 30-second countdown state
  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);
  const [countdownReason, setCountdownReason] = useState('');
  const [countdownReading, setCountdownReading] = useState<VitalReading | null>(null);

  const detectorRef = useRef(new DangerDetector());

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) return;

      const userRef = doc(db, 'users', nextUser.uid);
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            uid: nextUser.uid,
            email: nextUser.email || '',
            displayName: nextUser.displayName || 'PulseGuard User',
            role: 'patient',
            prototypeDisclaimerAccepted: false,
            healthDataConsentGranted: false,
            locationConsentGranted: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const data = snap.data();
          setConsent({
            prototypeDisclaimerAccepted: Boolean(data.prototypeDisclaimerAccepted),
            healthDataConsentGranted: Boolean(data.healthDataConsentGranted),
            locationConsentGranted: Boolean(data.locationConsentGranted),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${nextUser.uid}`);
      }
    });
    return unsub;
  }, []);

  // Load initial profile, contacts, readings, and clinics once authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;

    const loadUserData = async () => {
      try {
        const profSnap = await getDoc(doc(db, 'users', uid, 'profile', 'medical'));
        if (profSnap.exists()) {
          const d = profSnap.data();
          setProfile({
            fullName: String(d.fullName || nextDefaultName(user)),
            age: Number(d.age ?? 23),
            bloodGroup: String(d.bloodGroup || 'O+'),
            medicalConditions: String(d.medicalConditions || ''),
            medications: String(d.medications || ''),
            emergencyNumber: String(d.emergencyNumber || '911'),
          });
          setThresholds({
            restingHrMin: Number(d.restingHrMin ?? 40),
            restingHrMax: Number(d.restingHrMax ?? 130),
            spo2Min: Number(d.spo2Min ?? 90),
            bpSystolicMax: Number(d.bpSystolicMax ?? 180),
            bpDiastolicMax: Number(d.bpDiastolicMax ?? 120),
            bpSystolicMin: Number(d.bpSystolicMin ?? 90),
            requiredConsecutiveAbnormal: Number(d.requiredConsecutiveAbnormal ?? 2),
          });
        } else if (user.displayName) {
          setProfile((prev) => ({ ...prev, fullName: user.displayName || prev.fullName }));
        }

        const contactsSnap = await getDocs(
          query(collection(db, 'users', uid, 'contacts'), limit(20))
        );
        setContacts(
          contactsSnap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              name: String(d.name || ''),
              relationship: String(d.relationship || ''),
              phoneNumber: String(d.phoneNumber || ''),
            };
          })
        );

        const readingsSnap = await getDocs(
          query(
            collection(db, 'users', uid, 'readings'),
            orderBy('createdAt', 'desc'),
            limit(30)
          )
        );
        setReadings(
          readingsSnap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              heartRateBpm: d.heartRateBpm ?? null,
              heartRateSource: d.heartRateSource ?? null,
              heartRateTimestampMs: d.recordedAtMs ?? null,
              activityState: d.activityState === 'EXERCISING' ? 'EXERCISING' : 'RESTING',
              spo2Percent: d.spo2Percent ?? null,
              spo2Source: d.spo2Source ?? null,
              spo2TimestampMs: d.recordedAtMs ?? null,
              systolicMmHg: d.systolicMmHg ?? null,
              diastolicMmHg: d.diastolicMmHg ?? null,
              bpSource: d.bpSource ?? null,
              bpTimestampMs: d.recordedAtMs ?? null,
              fallDetected: Boolean(d.fallDetected),
              fallSource: null,
              recordedAtMs: Number(d.recordedAtMs ?? Date.now()),
            };
          })
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }
    };

    void loadUserData();

    const clinicsQuery = query(
      collection(db, 'clinics'),
      where('isActive', '==', true),
      limit(25)
    );
    const unsubClinics = onSnapshot(
      clinicsQuery,
      (snap) => {
        setClinics(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              ownerUid: String(d.ownerUid || ''),
              name: String(d.name || ''),
              address: String(d.address || ''),
              phone: String(d.phone || ''),
              latitude: Number(d.latitude ?? 0),
              longitude: Number(d.longitude ?? 0),
              isActive: Boolean(d.isActive),
              staffUids: Array.isArray(d.staffUids) ? (d.staffUids as string[]) : [],
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'clinics')
    );

    const patientAlertsQ = query(
      collection(db, 'alerts'),
      where('patientUid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const unsubPatientAlerts = onSnapshot(
      patientAlertsQ,
      (snap) => {
        setPatientAlerts(snap.docs.map(mapAlertDoc));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'alerts')
    );

    const clinicAlertsQ = query(
      collection(db, 'alerts'),
      where('assignedStaffUids', 'array-contains', uid),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const unsubClinicAlerts = onSnapshot(
      clinicAlertsQ,
      (snap) => {
        setClinicAlerts(snap.docs.map(mapAlertDoc));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'alerts')
    );

    return () => {
      unsubClinics();
      unsubPatientAlerts();
      unsubClinicAlerts();
    };
  }, [authReady, user]);

  const activePatientAlert = useMemo(
    () =>
      patientAlerts.find(
        (a) => a.status === 'active' || a.status === 'accepted' || a.status === 'escalated'
      ) || null,
    [patientAlerts]
  );

  // 30-second countdown tick + alarm sound
  useEffect(() => {
    if (countdownSeconds === null) return;
    if (countdownSeconds <= 0) {
      const reason = countdownReason;
      const reading = countdownReading;
      setCountdownSeconds(null);
      void dispatchEmergencyAlert(reason, reading);
      return;
    }
    playAlarmPulse();
    const timer = setTimeout(() => {
      setCountdownSeconds((s) => (s !== null ? s - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdownSeconds]);

  // Automatic 2-minute escalation watcher for active alerts
  useEffect(() => {
    if (!activePatientAlert || activePatientAlert.status !== 'active') return;
    const msRemaining = activePatientAlert.escalateAtMs - Date.now();
    if (msRemaining <= 0) {
      void escalateAlertToAllClinics(activePatientAlert);
      return;
    }
    const timer = setTimeout(() => {
      void escalateAlertToAllClinics(activePatientAlert);
    }, msRemaining);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePatientAlert?.id, activePatientAlert?.status, activePatientAlert?.escalateAtMs]);

  const handleSaveConsent = async (next: ConsentState) => {
    if (!user) return;
    setConsent(next);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        prototypeDisclaimerAccepted: next.prototypeDisclaimerAccepted,
        healthDataConsentGranted: next.healthDataConsentGranted,
        locationConsentGranted: next.locationConsentGranted,
        consentedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleSaveProfile = async (nextProf: HealthProfile, nextThresh: ThresholdConfig) => {
    if (!user) return;
    setProfile(nextProf);
    setThresholds(nextThresh);
    try {
      await setDoc(doc(db, 'users', user.uid, 'profile', 'medical'), {
        ownerUid: user.uid,
        fullName: nextProf.fullName.slice(0, 80),
        age: Math.max(0, Math.min(130, nextProf.age)),
        bloodGroup: nextProf.bloodGroup.slice(0, 10),
        medicalConditions: nextProf.medicalConditions.slice(0, 300),
        medications: nextProf.medications.slice(0, 300),
        emergencyNumber: nextProf.emergencyNumber.slice(0, 20),
        restingHrMin: nextThresh.restingHrMin,
        restingHrMax: nextThresh.restingHrMax,
        spo2Min: nextThresh.spo2Min,
        bpSystolicMax: nextThresh.bpSystolicMax,
        bpDiastolicMax: nextThresh.bpDiastolicMax,
        bpSystolicMin: nextThresh.bpSystolicMin,
        requiredConsecutiveAbnormal: nextThresh.requiredConsecutiveAbnormal,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/profile/medical`);
    }
  };

  const handleAddContact = async (c: Omit<EmergencyContact, 'id'>) => {
    if (!user) return;
    try {
      const ref = await addDoc(collection(db, 'users', user.uid, 'contacts'), {
        ownerUid: user.uid,
        name: c.name.slice(0, 80),
        relationship: c.relationship.slice(0, 40),
        phoneNumber: c.phoneNumber.slice(0, 30),
        updatedAt: serverTimestamp(),
      });
      setContacts((prev) => [...prev, { id: ref.id, ...c }]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/contacts`);
    }
  };

  const handleDeleteContact = async (id: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'contacts', id));
      setContacts((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/contacts/${id}`);
    }
  };

  const ingestReading = async (reading: VitalReading) => {
    setReadings((prev) => [reading, ...prev].slice(0, 50));
    const outcome = detectorRef.current.evaluate(reading, thresholds);

    if (outcome.status === 'normal') {
      setPendingCount(0);
      setEvaluationBanner(outcome.note);
    } else if (outcome.status === 'pending_recheck') {
      setPendingCount(outcome.consecutiveCount);
      setEvaluationBanner(
        `Recheck required (${outcome.consecutiveCount}/${outcome.requiredCount}) to reduce false alarms: ${outcome.reasons.join('; ')}`
      );
    } else {
      setPendingCount(0);
      const reason = outcome.reasons.join('; ');
      setEvaluationBanner(`DANGER CONFIRMED: ${reason}`);
      if (countdownSeconds === null && !activePatientAlert) {
        setCountdownReason(reason);
        setCountdownReading(reading);
        setCountdownSeconds(30);
      }
    }

    if (user) {
      try {
        await addDoc(collection(db, 'users', user.uid, 'readings'), {
          ownerUid: user.uid,
          heartRateBpm: reading.heartRateBpm,
          heartRateSource: reading.heartRateSource,
          activityState: reading.activityState,
          spo2Percent: reading.spo2Percent,
          spo2Source: reading.spo2Source,
          systolicMmHg: reading.systolicMmHg,
          diastolicMmHg: reading.diastolicMmHg,
          bpSource: reading.bpSource,
          fallDetected: reading.fallDetected,
          recordedAtMs: reading.recordedAtMs,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/readings`);
      }
    }
  };

  const handleTriggerSos = (sourceLabel: string) => {
    setCountdownReason(sourceLabel);
    setCountdownReading(readings[0] || null);
    setCountdownSeconds(30);
  };

  const handleCancelCountdown = () => {
    setCountdownSeconds(null);
    detectorRef.current.reset();
    setPendingCount(0);
    setEvaluationBanner('Alert cancelled by user ("I\'m OK")');
  };

  const dispatchEmergencyAlert = async (reason: string, reading: VitalReading | null) => {
    if (!user) return;
    const ranked = rankNearestClinics(clinics, latitude, longitude);
    const primaryClinics = ranked.slice(0, 1);
    const assignedClinicIds = primaryClinics.map((c) => c.id);
    const assignedStaffUids = Array.from(
      new Set(primaryClinics.flatMap((c) => c.staffUids))
    ).slice(0, 20);

    const escalateAt = new Date(Date.now() + 120_000);
    const mapsUrl = `https://maps.google.com/?q=${latitude.toFixed(5)},${longitude.toFixed(5)}`;

    try {
      await addDoc(collection(db, 'alerts'), {
        patientUid: user.uid,
        patientName: (profile.fullName || user.displayName || 'PulseGuard Patient').slice(0, 80),
        medicalSnapshot: {
          age: profile.age,
          bloodGroup: profile.bloodGroup.slice(0, 10),
          conditions: profile.medicalConditions.slice(0, 300),
          medications: profile.medications.slice(0, 300),
        },
        triggerReason: reason.slice(0, 240),
        summaryVitals: formatVitalSummary(reading).slice(0, 240),
        latitude,
        longitude,
        mapsUrl,
        status: 'active',
        assignedClinicIds,
        escalatedClinicIds: [],
        assignedStaffUids,
        escalateAt: Timestamp.fromDate(escalateAt),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'alerts');
    }
  };

  const escalateAlertToAllClinics = async (alert: EmergencyAlert) => {
    if (!user || alert.status !== 'active') return;
    const ranked = rankNearestClinics(clinics, alert.latitude, alert.longitude);
    const expandedClinicIds = ranked.map((c) => c.id).slice(0, 20);
    const expandedStaffUids = Array.from(
      new Set([...alert.assignedStaffUids, ...ranked.flatMap((c) => c.staffUids)])
    ).slice(0, 20);

    try {
      await updateDoc(doc(db, 'alerts', alert.id), {
        status: 'escalated',
        escalatedClinicIds: expandedClinicIds,
        assignedStaffUids: expandedStaffUids,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `alerts/${alert.id}`);
    }
  };

  const handleSeedDemoClinics = async () => {
    if (!user) return;
    const demoClinics = [
      {
        name: 'Metro Urgent Care Clinic',
        address: '420 Market St, San Francisco, CA',
        phone: '+1-555-201-0011',
        latitude: 37.779,
        longitude: -122.414,
      },
      {
        name: 'Bayview Community Health',
        address: '810 Mission St, San Francisco, CA',
        phone: '+1-555-201-0022',
        latitude: 37.7845,
        longitude: -122.4045,
      },
      {
        name: 'Westside Medical Center',
        address: '1950 Sunset Blvd, San Francisco, CA',
        phone: '+1-555-201-0033',
        latitude: 37.759,
        longitude: -122.495,
      },
    ];
    try {
      for (const c of demoClinics) {
        await addDoc(collection(db, 'clinics'), {
          ownerUid: user.uid,
          ...c,
          isActive: true,
          staffUids: [user.uid],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'clinics');
    }
  };

  const handleRegisterClinic = async (
    c: Omit<RegisteredClinic, 'id' | 'ownerUid' | 'staffUids' | 'isActive'>
  ) => {
    if (!user) return;
    try {
      await addDoc(collection(db, 'clinics'), {
        ownerUid: user.uid,
        name: c.name.slice(0, 120),
        address: c.address.slice(0, 200),
        phone: c.phone.slice(0, 30),
        latitude: c.latitude,
        longitude: c.longitude,
        isActive: true,
        staffUids: [user.uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'clinics');
    }
  };

  const handleAcceptAlert = async (alertId: string, clinic: RegisteredClinic) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'alerts', alertId), {
        status: 'accepted',
        respondingClinicId: clinic.id,
        respondingClinicName: clinic.name.slice(0, 120),
        acceptedByUid: user.uid,
        acceptedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `alerts/${alertId}`);
    }
  };

  const handleResolveAlert = async (alertId: string) => {
    try {
      await updateDoc(doc(db, 'alerts', alertId), {
        status: 'resolved',
        resolvedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `alerts/${alertId}`);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Loading PulseGuard...
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  const pendingClinicAlertsCount = clinicAlerts.filter(
    (a) => a.status === 'active' || a.status === 'escalated'
  ).length;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* 3-Zone Top Navigation Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <button
            type="button"
            onClick={() => setActiveView('simulator')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            PulseGuard
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="flex items-center gap-6 text-sm font-medium text-slate-600 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveView('simulator')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'simulator'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Phone & Watch Simulator
            </button>
            <button
              type="button"
              onClick={() => setActiveView('clinic')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'clinic'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Clinic Dispatch{pendingClinicAlertsCount > 0 ? ` (${pendingClinicAlertsCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setActiveView('history')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'history'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Vitals & History
            </button>
            <button
              type="button"
              onClick={() => setActiveView('guide')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'guide'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Setup Guide
            </button>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 border-b border-slate-200 pb-3">
          <span>
            Prototype Disclaimer: PulseGuard is a student demonstration project, not a certified medical device.
          </span>
          <span className="font-mono">{user.email}</span>
        </div>

        {activeView === 'simulator' && (
          <SimulatorWorkspace
            consent={consent}
            onSaveConsent={handleSaveConsent}
            profile={profile}
            thresholds={thresholds}
            onSaveProfile={handleSaveProfile}
            contacts={contacts}
            onAddContact={handleAddContact}
            onDeleteContact={handleDeleteContact}
            latestReading={readings[0] || null}
            evaluationBanner={evaluationBanner}
            pendingCount={pendingCount}
            countdownSeconds={countdownSeconds}
            countdownReason={countdownReason}
            activeAlert={activePatientAlert}
            latitude={latitude}
            longitude={longitude}
            onUpdateLocation={(lat, lng) => {
              setLatitude(lat);
              setLongitude(lng);
            }}
            onRunScenario={(id: SimulatorScenarioId) => {
              const sample = generateSimulatedReading(id);
              void ingestReading(sample);
            }}
            onManualSubmit={({ hr, spo2, sys, dia, activityState }) => {
              const now = Date.now();
              const manual: VitalReading = {
                id: `manual-${now}`,
                heartRateBpm: hr,
                heartRateSource: hr !== null ? 'MANUAL_ENTRY' : null,
                heartRateTimestampMs: hr !== null ? now : null,
                activityState,
                spo2Percent: spo2,
                spo2Source: spo2 !== null ? 'MANUAL_ENTRY' : null,
                spo2TimestampMs: spo2 !== null ? now : null,
                systolicMmHg: sys,
                diastolicMmHg: dia,
                bpSource: sys !== null && dia !== null ? 'MANUAL_ENTRY' : null,
                bpTimestampMs: sys !== null && dia !== null ? now : null,
                fallDetected: false,
                fallSource: null,
                recordedAtMs: now,
              };
              void ingestReading(manual);
            }}
            onTriggerSos={handleTriggerSos}
            onCancelCountdown={handleCancelCountdown}
            onEscalateNow={async () => {
              if (activePatientAlert) {
                await escalateAlertToAllClinics(activePatientAlert);
              }
            }}
            onResolveAlert={handleResolveAlert}
          />
        )}

        {activeView === 'clinic' && (
          <ClinicDashboard
            currentUid={user.uid}
            clinics={clinics}
            assignedAlerts={clinicAlerts}
            onSeedDemoClinics={handleSeedDemoClinics}
            onRegisterClinic={handleRegisterClinic}
            onAcceptAlert={handleAcceptAlert}
            onResolveAlert={handleResolveAlert}
          />
        )}

        {activeView === 'history' && (
          <VitalsHistoryView readings={readings} alerts={patientAlerts} />
        )}

        {activeView === 'guide' && <SetupGuideView />}
      </main>
    </div>
  );
}

function nextDefaultName(user: User): string {
  return user.displayName || user.email?.split('@')[0] || 'PulseGuard Patient';
}

function mapAlertDoc(docSnap: { id: string; data: () => Record<string, unknown> }): EmergencyAlert {
  const d = docSnap.data();
  const med = (d.medicalSnapshot as Record<string, unknown>) || {};
  const createdAtTs = d.createdAt as Timestamp | undefined;
  const escalateAtTs = d.escalateAt as Timestamp | undefined;
  const acceptedAtTs = d.acceptedAt as Timestamp | undefined;
  const resolvedAtTs = d.resolvedAt as Timestamp | undefined;

  return {
    id: docSnap.id,
    patientUid: String(d.patientUid || ''),
    patientName: String(d.patientName || ''),
    medicalSnapshot: {
      age: Number(med.age ?? 0),
      bloodGroup: String(med.bloodGroup || ''),
      conditions: String(med.conditions || ''),
      medications: String(med.medications || ''),
    },
    triggerReason: String(d.triggerReason || ''),
    summaryVitals: String(d.summaryVitals || ''),
    latitude: Number(d.latitude ?? 0),
    longitude: Number(d.longitude ?? 0),
    mapsUrl: String(d.mapsUrl || ''),
    status: (d.status as EmergencyAlert['status']) || 'active',
    assignedClinicIds: Array.isArray(d.assignedClinicIds) ? (d.assignedClinicIds as string[]) : [],
    escalatedClinicIds: Array.isArray(d.escalatedClinicIds) ? (d.escalatedClinicIds as string[]) : [],
    assignedStaffUids: Array.isArray(d.assignedStaffUids) ? (d.assignedStaffUids as string[]) : [],
    respondingClinicId: (d.respondingClinicId as string) || null,
    respondingClinicName: (d.respondingClinicName as string) || null,
    acceptedByUid: (d.acceptedByUid as string) || null,
    acceptedAtMs: acceptedAtTs?.toMillis() ?? null,
    escalateAtMs: escalateAtTs?.toMillis() ?? Date.now() + 120_000,
    createdAtMs: createdAtTs?.toMillis() ?? Date.now(),
    resolvedAtMs: resolvedAtTs?.toMillis() ?? null,
  };
}

export default function App() {
  return (
    <ErrorBoundary>
      <PulseGuardApp />
    </ErrorBoundary>
  );
}
