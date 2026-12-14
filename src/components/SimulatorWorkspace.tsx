import React, { useEffect, useState } from 'react';
import {
  ActivityState,
  ConsentState,
  DATA_SOURCE_LABELS,
  EmergencyAlert,
  EmergencyContact,
  HealthProfile,
  ThresholdConfig,
  VitalReading,
} from '../types';
import {
  SIMULATOR_SCENARIOS,
  SimulatorScenarioId,
  buildEmergencySmsMessage,
} from '../utils/dangerDetector';
import {
  AlertTriangle,
  Check,
  Heart,
  MapPin,
  MessageSquare,
  PhoneCall,
  Plus,
  ShieldCheck,
  Trash2,
  Watch,
} from 'lucide-react';

interface SimulatorWorkspaceProps {
  consent: ConsentState;
  onSaveConsent: (next: ConsentState) => Promise<void>;
  profile: HealthProfile;
  thresholds: ThresholdConfig;
  onSaveProfile: (profile: HealthProfile, thresholds: ThresholdConfig) => Promise<void>;
  contacts: EmergencyContact[];
  onAddContact: (c: Omit<EmergencyContact, 'id'>) => Promise<void>;
  onDeleteContact: (id: string) => Promise<void>;
  latestReading: VitalReading | null;
  evaluationBanner: string;
  pendingCount: number;
  countdownSeconds: number | null;
  countdownReason: string;
  activeAlert: EmergencyAlert | null;
  latitude: number;
  longitude: number;
  onUpdateLocation: (lat: number, lng: number) => void;
  onRunScenario: (scenarioId: SimulatorScenarioId) => void;
  onManualSubmit: (params: {
    hr: number | null;
    spo2: number | null;
    sys: number | null;
    dia: number | null;
    activityState: ActivityState;
  }) => void;
  onTriggerSos: (sourceLabel: string) => void;
  onCancelCountdown: () => void;
  onEscalateNow: () => Promise<void>;
  onResolveAlert: (alertId: string) => Promise<void>;
}

export const SimulatorWorkspace: React.FC<SimulatorWorkspaceProps> = ({
  consent,
  onSaveConsent,
  profile,
  thresholds,
  onSaveProfile,
  contacts,
  onAddContact,
  onDeleteContact,
  latestReading,
  evaluationBanner,
  pendingCount,
  countdownSeconds,
  countdownReason,
  activeAlert,
  latitude,
  longitude,
  onUpdateLocation,
  onRunScenario,
  onManualSubmit,
  onTriggerSos,
  onCancelCountdown,
  onEscalateNow,
  onResolveAlert,
}) => {
  const [phoneTab, setPhoneTab] = useState<'monitor' | 'contacts' | 'profile'>('monitor');
  const [cDisclaimer, setCDisclaimer] = useState(consent.prototypeDisclaimerAccepted);
  const [cHealth, setCHealth] = useState(consent.healthDataConsentGranted);
  const [cLoc, setCLoc] = useState(consent.locationConsentGranted);

  // Manual entry fields
  const [manualHr, setManualHr] = useState('74');
  const [manualSpo2, setManualSpo2] = useState('98');
  const [manualSys, setManualSys] = useState('118');
  const [manualDia, setManualDia] = useState('76');
  const [manualExercising, setManualExercising] = useState(false);

  // Contact form fields
  const [contactName, setContactName] = useState('');
  const [contactRel, setContactRel] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  // Profile & threshold draft
  const [draftProfile, setDraftProfile] = useState<HealthProfile>(profile);
  const [draftThresholds, setDraftThresholds] = useState<ThresholdConfig>(thresholds);
  const [profileSavedNote, setProfileSavedNote] = useState<string | null>(null);
  const [smsCopied, setSmsCopied] = useState(false);

  useEffect(() => {
    setDraftProfile(profile);
  }, [profile]);

  useEffect(() => {
    setDraftThresholds(thresholds);
  }, [thresholds]);

  const consentReady =
    consent.prototypeDisclaimerAccepted &&
    consent.healthDataConsentGranted &&
    consent.locationConsentGranted;

  const smsBody = activeAlert
    ? buildEmergencySmsMessage({
        profile,
        reason: activeAlert.triggerReason,
        reading: latestReading,
        latitude: activeAlert.latitude,
        longitude: activeAlert.longitude,
        timestampMs: activeAlert.createdAtMs,
      })
    : '';

  const smsHref = `sms:${contacts.map((c) => c.phoneNumber).join(',')}?body=${encodeURIComponent(
    smsBody
  )}`;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Android Phone Simulator */}
      <div className="xl:col-span-5 flex justify-center">
        <div className="w-full max-w-[400px] bg-slate-900 rounded-[36px] p-3 shadow-sm border border-slate-800">
          <div className="bg-slate-50 rounded-[28px] overflow-hidden flex flex-col min-h-[680px] relative">
            {/* Phone Status & Top Bar */}
            <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-900">PulseGuard Phone</div>
                <div className="text-[11px] text-amber-700">Student Prototype · Not a medical device</div>
              </div>
              <span className="text-[11px] font-mono text-slate-500">
                {consentReady ? 'Monitoring' : 'Consent Needed'}
              </span>
            </div>

            {/* Phone Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {!consentReady ? (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                    <div className="font-semibold">Safety & Privacy Consent Required</div>
                    <p>
                      PulseGuard is a student project prototype, not a medical device. Confirm all
                      three permissions before monitoring begins.
                    </p>
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-slate-700 bg-white border border-slate-200 rounded-xl p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cDisclaimer}
                      onChange={(e) => setCDisclaimer(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>I understand PulseGuard is a prototype, not a certified medical device.</span>
                  </label>

                  <label className="flex items-start gap-2.5 text-xs text-slate-700 bg-white border border-slate-200 rounded-xl p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cHealth}
                      onChange={(e) => setCHealth(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      I consent to collecting Heart Rate, Activity, SpO2, and Blood Pressure readings.
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 text-xs text-slate-700 bg-white border border-slate-200 rounded-xl p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cLoc}
                      onChange={(e) => setCLoc(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      I consent to sharing live GPS coordinates with contacts & assigned clinics during an emergency.
                    </span>
                  </label>

                  <button
                    type="button"
                    disabled={!cDisclaimer || !cHealth || !cLoc}
                    onClick={() =>
                      onSaveConsent({
                        prototypeDisclaimerAccepted: cDisclaimer,
                        healthDataConsentGranted: cHealth,
                        locationConsentGranted: cLoc,
                      })
                    }
                    className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-40 transition-colors"
                  >
                    Accept & Enable Monitoring
                  </button>
                </div>
              ) : (
                <>
                  {phoneTab === 'monitor' && (
                    <div className="space-y-3.5">
                      <button
                        type="button"
                        onClick={() => onTriggerSos('Manual Phone SOS pressed')}
                        className="w-full h-12 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold tracking-wide flex items-center justify-center gap-2 transition-colors"
                      >
                        <AlertTriangle className="w-4 h-4" />
                        <span>MANUAL SOS EMERGENCY</span>
                      </button>

                      {/* Detection Status Banner */}
                      <div
                        className={`p-3 rounded-xl border text-xs ${
                          pendingCount > 0
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <div className="font-semibold text-[11px] uppercase tracking-wide text-slate-500 mb-0.5">
                          Danger Detector
                        </div>
                        <div>{evaluationBanner}</div>
                      </div>

                      {/* Live Vitals with Source & Time */}
                      <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
                        <VitalLine
                          label="Heart Rate"
                          value={
                            latestReading?.heartRateBpm !== null && latestReading?.heartRateBpm !== undefined
                              ? `${latestReading.heartRateBpm} bpm (${
                                  latestReading.activityState === 'EXERCISING' ? 'Exercising' : 'Resting'
                                })`
                              : '--'
                          }
                          source={
                            latestReading?.heartRateSource
                              ? DATA_SOURCE_LABELS[latestReading.heartRateSource]
                              : 'Wear OS Health Services'
                          }
                          ts={latestReading?.heartRateTimestampMs ?? null}
                        />
                        <div className="h-px bg-slate-100" />
                        <VitalLine
                          label="Oxygen (SpO2)"
                          value={
                            latestReading?.spo2Percent !== null && latestReading?.spo2Percent !== undefined
                              ? `${latestReading.spo2Percent}%`
                              : '--'
                          }
                          source={
                            latestReading?.spo2Source
                              ? DATA_SOURCE_LABELS[latestReading.spo2Source]
                              : 'Health Connect / Manual'
                          }
                          ts={latestReading?.spo2TimestampMs ?? null}
                        />
                        <div className="h-px bg-slate-100" />
                        <VitalLine
                          label="Blood Pressure"
                          value={
                            latestReading?.systolicMmHg != null && latestReading?.diastolicMmHg != null
                              ? `${latestReading.systolicMmHg}/${latestReading.diastolicMmHg} mmHg`
                              : '--'
                          }
                          source={
                            latestReading?.bpSource
                              ? DATA_SOURCE_LABELS[latestReading.bpSource]
                              : 'Health Connect / Manual'
                          }
                          ts={latestReading?.bpTimestampMs ?? null}
                        />
                      </div>

                      {/* Active Alert & Dispatch Card */}
                      {activeAlert && (
                        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 space-y-2.5 text-xs">
                          <div className="flex items-center justify-between font-semibold text-rose-900">
                            <span>Alert Status: {activeAlert.status.toUpperCase()}</span>
                            <span className="font-mono">
                              {new Date(activeAlert.createdAtMs).toLocaleTimeString()}
                            </span>
                          </div>
                          <p className="text-rose-800">{activeAlert.triggerReason}</p>

                          {activeAlert.respondingClinicName ? (
                            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-medium">
                              Responding: {activeAlert.respondingClinicName}
                            </div>
                          ) : (
                            <div className="text-rose-700">
                              Assigned to {activeAlert.assignedClinicIds.length || 0} nearby clinic(s).
                              {activeAlert.status === 'active' &&
                                ' Auto-escalates in 2 minutes if unaccepted.'}
                            </div>
                          )}

                          {/* Pre-filled SMS Preview */}
                          <div className="bg-white border border-rose-200 rounded-lg p-2.5 space-y-2">
                            <div className="flex items-center justify-between text-[11px] font-medium text-slate-600">
                              <span className="inline-flex items-center gap-1">
                                <MessageSquare className="w-3 h-3" />
                                Pre-filled Emergency SMS ({contacts.length} contact{contacts.length === 1 ? '' : 's'})
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  void navigator.clipboard?.writeText(smsBody);
                                  setSmsCopied(true);
                                  setTimeout(() => setSmsCopied(false), 1800);
                                }}
                                className="text-blue-600 hover:underline"
                              >
                                {smsCopied ? 'Copied' : 'Copy'}
                              </button>
                            </div>
                            <pre className="text-[11px] font-mono text-slate-700 whitespace-pre-wrap leading-snug">
                              {smsBody}
                            </pre>
                            <a
                              href={smsHref}
                              className="block w-full text-center py-1.5 rounded-md bg-slate-900 text-white text-[11px] font-medium hover:bg-slate-800"
                            >
                              Open SMS Composer
                            </a>
                          </div>

                          {activeAlert.status === 'active' && (
                            <button
                              type="button"
                              onClick={() => void onEscalateNow()}
                              className="w-full py-1.5 rounded-lg border border-rose-300 text-rose-800 hover:bg-rose-100 text-[11px] font-medium"
                            >
                              Simulate 2-Min Timeout Escalation Now
                            </button>
                          )}

                          {activeAlert.status === 'escalated' && (
                            <a
                              href={`tel:${profile.emergencyNumber || '911'}`}
                              className="w-full py-2 rounded-lg bg-rose-600 text-white font-semibold text-center flex items-center justify-center gap-1.5 hover:bg-rose-700"
                            >
                              <PhoneCall className="w-3.5 h-3.5" />
                              <span>
                                No clinic accepted — Prompt Call {profile.emergencyNumber || '911'}
                              </span>
                            </a>
                          )}

                          <button
                            type="button"
                            onClick={() => void onResolveAlert(activeAlert.id)}
                            className="w-full py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-medium hover:bg-slate-50"
                          >
                            Resolve Alert
                          </button>
                        </div>
                      )}

                      {/* Manual SpO2 & BP Entry */}
                      <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                        <div className="text-xs font-semibold text-slate-900">
                          Manual Entry (SpO2 / BP / HR)
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-[11px] text-slate-600">
                            HR (bpm)
                            <input
                              type="number"
                              value={manualHr}
                              onChange={(e) => setManualHr(e.target.value)}
                              className="mt-1 w-full h-8 px-2 rounded border border-slate-300 text-xs font-mono"
                            />
                          </label>
                          <label className="text-[11px] text-slate-600">
                            SpO2 (%)
                            <input
                              type="number"
                              value={manualSpo2}
                              onChange={(e) => setManualSpo2(e.target.value)}
                              className="mt-1 w-full h-8 px-2 rounded border border-slate-300 text-xs font-mono"
                            />
                          </label>
                          <label className="text-[11px] text-slate-600">
                            Sys BP
                            <input
                              type="number"
                              value={manualSys}
                              onChange={(e) => setManualSys(e.target.value)}
                              className="mt-1 w-full h-8 px-2 rounded border border-slate-300 text-xs font-mono"
                            />
                          </label>
                          <label className="text-[11px] text-slate-600">
                            Dia BP
                            <input
                              type="number"
                              value={manualDia}
                              onChange={(e) => setManualDia(e.target.value)}
                              className="mt-1 w-full h-8 px-2 rounded border border-slate-300 text-xs font-mono"
                            />
                          </label>
                        </div>
                        <label className="flex items-center justify-between text-xs text-slate-700">
                          <span>Activity: Exercising</span>
                          <input
                            type="checkbox"
                            checked={manualExercising}
                            onChange={(e) => setManualExercising(e.target.checked)}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            onManualSubmit({
                              hr: manualHr ? Number(manualHr) : null,
                              spo2: manualSpo2 ? Number(manualSpo2) : null,
                              sys: manualSys ? Number(manualSys) : null,
                              dia: manualDia ? Number(manualDia) : null,
                              activityState: manualExercising ? 'EXERCISING' : 'RESTING',
                            })
                          }
                          className="w-full h-9 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium"
                        >
                          Submit Manual Reading
                        </button>
                      </div>
                    </div>
                  )}

                  {phoneTab === 'contacts' && (
                    <div className="space-y-3">
                      <div className="text-sm font-semibold text-slate-900">Emergency Contacts</div>
                      {contacts.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          Add at least one family member or friend to receive emergency SMS details.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {contacts.map((c) => (
                            <div
                              key={c.id}
                              className="bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-between text-xs"
                            >
                              <div>
                                <div className="font-semibold text-slate-900">{c.name}</div>
                                <div className="text-slate-500 font-mono">
                                  {c.relationship} · {c.phoneNumber}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => void onDeleteContact(c.id)}
                                className="p-1.5 text-slate-400 hover:text-rose-600"
                                aria-label="Remove contact"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                        <input
                          type="text"
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="Contact Name"
                          className="w-full h-8 px-2.5 rounded border border-slate-300 text-xs"
                        />
                        <input
                          type="text"
                          value={contactRel}
                          onChange={(e) => setContactRel(e.target.value)}
                          placeholder="Relationship (e.g. Parent)"
                          className="w-full h-8 px-2.5 rounded border border-slate-300 text-xs"
                        />
                        <input
                          type="text"
                          value={contactPhone}
                          onChange={(e) => setContactPhone(e.target.value)}
                          placeholder="Phone Number (+1555...)"
                          className="w-full h-8 px-2.5 rounded border border-slate-300 text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (!contactName.trim() || !contactPhone.trim()) return;
                            await onAddContact({
                              name: contactName.trim(),
                              relationship: contactRel.trim() || 'Family',
                              phoneNumber: contactPhone.trim(),
                            });
                            setContactName('');
                            setContactRel('');
                            setContactPhone('');
                          }}
                          className="w-full h-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center justify-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Contact</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {phoneTab === 'profile' && (
                    <div className="space-y-3 text-xs">
                      <div className="text-sm font-semibold text-slate-900">
                        Health Profile & Thresholds
                      </div>
                      <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                        <input
                          type="text"
                          value={draftProfile.fullName}
                          onChange={(e) =>
                            setDraftProfile({ ...draftProfile, fullName: e.target.value })
                          }
                          placeholder="Full Name"
                          className="w-full h-8 px-2.5 rounded border border-slate-300"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            value={draftProfile.age}
                            onChange={(e) =>
                              setDraftProfile({ ...draftProfile, age: Number(e.target.value) || 0 })
                            }
                            placeholder="Age"
                            className="w-full h-8 px-2.5 rounded border border-slate-300 font-mono"
                          />
                          <input
                            type="text"
                            value={draftProfile.bloodGroup}
                            onChange={(e) =>
                              setDraftProfile({ ...draftProfile, bloodGroup: e.target.value })
                            }
                            placeholder="Blood Group"
                            className="w-full h-8 px-2.5 rounded border border-slate-300 font-mono"
                          />
                        </div>
                        <input
                          type="text"
                          value={draftProfile.medicalConditions}
                          onChange={(e) =>
                            setDraftProfile({ ...draftProfile, medicalConditions: e.target.value })
                          }
                          placeholder="Conditions (e.g. Asthma)"
                          className="w-full h-8 px-2.5 rounded border border-slate-300"
                        />
                        <input
                          type="text"
                          value={draftProfile.medications}
                          onChange={(e) =>
                            setDraftProfile({ ...draftProfile, medications: e.target.value })
                          }
                          placeholder="Medications"
                          className="w-full h-8 px-2.5 rounded border border-slate-300"
                        />
                        <input
                          type="text"
                          value={draftProfile.emergencyNumber}
                          onChange={(e) =>
                            setDraftProfile({ ...draftProfile, emergencyNumber: e.target.value })
                          }
                          placeholder="Local Emergency Number (e.g. 911)"
                          className="w-full h-8 px-2.5 rounded border border-slate-300 font-mono"
                        />
                      </div>

                      <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                        <div className="font-semibold text-slate-800">Adjustable Danger Thresholds</div>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-[11px] text-slate-600">
                            Min Rest HR
                            <input
                              type="number"
                              value={draftThresholds.restingHrMin}
                              onChange={(e) =>
                                setDraftThresholds({
                                  ...draftThresholds,
                                  restingHrMin: Number(e.target.value) || 40,
                                })
                              }
                              className="mt-1 w-full h-8 px-2 rounded border border-slate-300 font-mono"
                            />
                          </label>
                          <label className="text-[11px] text-slate-600">
                            Max Rest HR
                            <input
                              type="number"
                              value={draftThresholds.restingHrMax}
                              onChange={(e) =>
                                setDraftThresholds({
                                  ...draftThresholds,
                                  restingHrMax: Number(e.target.value) || 130,
                                })
                              }
                              className="mt-1 w-full h-8 px-2 rounded border border-slate-300 font-mono"
                            />
                          </label>
                          <label className="text-[11px] text-slate-600">
                            Min SpO2 %
                            <input
                              type="number"
                              value={draftThresholds.spo2Min}
                              onChange={(e) =>
                                setDraftThresholds({
                                  ...draftThresholds,
                                  spo2Min: Number(e.target.value) || 90,
                                })
                              }
                              className="mt-1 w-full h-8 px-2 rounded border border-slate-300 font-mono"
                            />
                          </label>
                          <label className="text-[11px] text-slate-600">
                            Recheck Count
                            <input
                              type="number"
                              min={1}
                              max={5}
                              value={draftThresholds.requiredConsecutiveAbnormal}
                              onChange={(e) =>
                                setDraftThresholds({
                                  ...draftThresholds,
                                  requiredConsecutiveAbnormal: Math.max(1, Number(e.target.value) || 2),
                                })
                              }
                              className="mt-1 w-full h-8 px-2 rounded border border-slate-300 font-mono"
                            />
                          </label>
                          <label className="text-[11px] text-slate-600">
                            Max Sys BP
                            <input
                              type="number"
                              value={draftThresholds.bpSystolicMax}
                              onChange={(e) =>
                                setDraftThresholds({
                                  ...draftThresholds,
                                  bpSystolicMax: Number(e.target.value) || 180,
                                })
                              }
                              className="mt-1 w-full h-8 px-2 rounded border border-slate-300 font-mono"
                            />
                          </label>
                          <label className="text-[11px] text-slate-600">
                            Min Sys BP
                            <input
                              type="number"
                              value={draftThresholds.bpSystolicMin}
                              onChange={(e) =>
                                setDraftThresholds({
                                  ...draftThresholds,
                                  bpSystolicMin: Number(e.target.value) || 90,
                                })
                              }
                              className="mt-1 w-full h-8 px-2 rounded border border-slate-300 font-mono"
                            />
                          </label>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          await onSaveProfile(draftProfile, draftThresholds);
                          setProfileSavedNote('Saved to Firebase profile');
                          setTimeout(() => setProfileSavedNote(null), 2000);
                        }}
                        className="w-full h-9 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium flex items-center justify-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{profileSavedNote || 'Save Profile & Thresholds'}</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Phone Bottom Navigation */}
            {consentReady && (
              <div className="bg-white border-t border-slate-200 grid grid-cols-3 h-14 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setPhoneTab('monitor')}
                  className={phoneTab === 'monitor' ? 'text-blue-600 font-semibold' : 'text-slate-500'}
                >
                  Monitor
                </button>
                <button
                  type="button"
                  onClick={() => setPhoneTab('contacts')}
                  className={phoneTab === 'contacts' ? 'text-blue-600 font-semibold' : 'text-slate-500'}
                >
                  Contacts ({contacts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPhoneTab('profile')}
                  className={phoneTab === 'profile' ? 'text-blue-600 font-semibold' : 'text-slate-500'}
                >
                  Profile
                </button>
              </div>
            )}

            {/* Phone 30s "I'm OK" Emergency Alarm Overlay */}
            {countdownSeconds !== null && (
              <div className="absolute inset-0 bg-rose-800 text-white p-6 flex flex-col items-center justify-center text-center z-20">
                <div className="text-xs font-semibold tracking-wider uppercase text-rose-200">
                  Alarm Sounding · Danger Confirmed
                </div>
                <div className="mt-3 text-6xl font-bold font-mono">{countdownSeconds}s</div>
                <p className="mt-3 text-xs text-rose-100 max-w-xs">{countdownReason}</p>
                <button
                  type="button"
                  onClick={onCancelCountdown}
                  className="mt-8 w-full h-14 rounded-2xl bg-white text-rose-800 font-bold text-sm hover:bg-rose-50 transition-colors"
                >
                  I'M OK — CANCEL ALERT
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right: Wear OS Smartwatch Simulator + Scenario Console */}
      <div className="xl:col-span-7 space-y-6">
        {/* Wear OS Watch Simulator Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row items-center gap-8">
          <div className="shrink-0">
            <div className="w-60 h-60 rounded-full bg-slate-950 border-[10px] border-slate-800 flex flex-col items-center justify-center p-5 text-center text-white relative">
              {countdownSeconds !== null ? (
                <>
                  <div className="text-[10px] uppercase tracking-wider text-rose-400 font-semibold">
                    Watch Alert
                  </div>
                  <div className="text-4xl font-bold font-mono text-rose-400 mt-1">
                    {countdownSeconds}s
                  </div>
                  <button
                    type="button"
                    onClick={onCancelCountdown}
                    className="mt-3 px-4 py-2 rounded-full bg-white text-rose-900 text-xs font-bold"
                  >
                    I'M OK
                  </button>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-1 text-[10px] text-slate-400">
                    <Watch className="w-3 h-3" />
                    <span>Wear OS Watch</span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-1">
                    <Heart className="w-4 h-4 text-rose-500 self-center" />
                    <span className="text-4xl font-bold font-mono">
                      {latestReading?.heartRateBpm ?? '--'}
                    </span>
                    <span className="text-xs text-slate-400">bpm</span>
                  </div>
                  <div className="mt-1 text-[11px] text-emerald-400">
                    {latestReading?.activityState === 'EXERCISING' ? 'Exercising' : 'Resting'}
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    {latestReading?.heartRateTimestampMs
                      ? new Date(latestReading.heartRateTimestampMs).toLocaleTimeString()
                      : 'Health Services Ready'}
                  </div>
                  <button
                    type="button"
                    disabled={!consentReady}
                    onClick={() => onTriggerSos('Wear OS Watch SOS pressed')}
                    className="mt-3 px-5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-40"
                  >
                    WATCH SOS
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex-1 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">
              Wear OS Smartwatch Companion
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              The Wear OS app streams only Heart Rate, Activity State (Resting vs. Exercising), and
              Fall events via Health Services. SpO2 and Blood Pressure are explicitly sourced from
              Android Health Connect or manual entry—never assumed continuous from the watch.
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 pt-1">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                <span>Recheck threshold: {thresholds.requiredConsecutiveAbnormal} abnormal readings</span>
              </span>
              <span className="inline-flex items-center gap-1 font-mono">
                <MapPin className="w-4 h-4 text-slate-400" />
                <span>
                  {latitude.toFixed(4)}, {longitude.toFixed(4)}
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Simulator Scenario Matrix */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Simulator Mode Scenarios</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Inject normal, exercise, or dangerous readings. Abnormal vitals require{' '}
                {thresholds.requiredConsecutiveAbnormal} consecutive checks before triggering the 30s alarm (falls trigger immediately).
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateLocation(37.7749, -122.4194)}
              className="text-xs text-blue-600 hover:underline font-mono"
            >
              Use SF Demo GPS
            </button>
          </div>

          {!consentReady && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
              Accept the safety & privacy consent checkboxes inside the Phone Simulator first to enable scenario triggers.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SIMULATOR_SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                disabled={!consentReady}
                onClick={() => onRunScenario(sc.id)}
                className={`text-left p-3.5 rounded-xl border transition-colors disabled:opacity-40 ${
                  sc.isDanger
                    ? 'border-rose-200 bg-rose-50/50 hover:bg-rose-50'
                    : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100'
                }`}
              >
                <div className="text-xs font-semibold text-slate-900">{sc.label}</div>
                <div className="text-[11px] font-mono text-slate-600 mt-1">{sc.summary}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const VitalLine: React.FC<{
  label: string;
  value: string;
  source: string;
  ts: number | null;
}> = ({ label, value, source, ts }) => (
  <div>
    <div className="flex items-center justify-between text-xs">
      <span className="font-medium text-slate-700">{label}</span>
      <span className="font-mono font-semibold text-slate-900">{value}</span>
    </div>
    <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
      {source} · {ts ? new Date(ts).toLocaleTimeString() : 'No timestamp'}
    </div>
  </div>
);
