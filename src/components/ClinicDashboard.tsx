import React, { useMemo, useState } from 'react';
import { EmergencyAlert, RegisteredClinic } from '../types';
import { distanceKm } from '../utils/dangerDetector';
import { Building2, CheckCircle2, Clock, ExternalLink, MapPin, PhoneCall, Plus } from 'lucide-react';

interface ClinicDashboardProps {
  currentUid: string;
  clinics: RegisteredClinic[];
  assignedAlerts: EmergencyAlert[];
  onSeedDemoClinics: () => Promise<void>;
  onRegisterClinic: (clinic: Omit<RegisteredClinic, 'id' | 'ownerUid' | 'staffUids' | 'isActive'>) => Promise<void>;
  onAcceptAlert: (alertId: string, clinic: RegisteredClinic) => Promise<void>;
  onResolveAlert: (alertId: string) => Promise<void>;
}

export const ClinicDashboard: React.FC<ClinicDashboardProps> = ({
  currentUid,
  clinics,
  assignedAlerts,
  onSeedDemoClinics,
  onRegisterClinic,
  onAcceptAlert,
  onResolveAlert,
}) => {
  const myClinics = useMemo(
    () => clinics.filter((c) => c.staffUids.includes(currentUid)),
    [clinics, currentUid]
  );

  const [selectedClinicId, setSelectedClinicId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'accepted' | 'resolved'>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [clinicName, setClinicName] = useState('');
  const [clinicAddress, setClinicAddress] = useState('');
  const [clinicPhone, setClinicPhone] = useState('');
  const [clinicLat, setClinicLat] = useState('37.7785');
  const [clinicLng, setClinicLng] = useState('-122.4150');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const visibleAlerts = useMemo(() => {
    return assignedAlerts.filter((alert) => {
      const clinicScopeOk =
        selectedClinicId === 'all' ||
        alert.assignedClinicIds.includes(selectedClinicId) ||
        alert.escalatedClinicIds.includes(selectedClinicId);

      if (!clinicScopeOk) return false;
      if (statusFilter === 'pending') return alert.status === 'active' || alert.status === 'escalated';
      if (statusFilter === 'accepted') return alert.status === 'accepted';
      if (statusFilter === 'resolved') return alert.status === 'resolved';
      return true;
    });
  }, [assignedAlerts, selectedClinicId, statusFilter]);

  const activeClinicForAccept =
    myClinics.find((c) => c.id === selectedClinicId) || myClinics[0] || null;

  const pendingCount = assignedAlerts.filter(
    (a) => a.status === 'active' || a.status === 'escalated'
  ).length;
  const acceptedCount = assignedAlerts.filter((a) => a.status === 'accepted').length;

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedDemoClinics();
    } finally {
      setSeeding(false);
    }
  };

  const handleAddClinic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicName.trim()) return;
    await onRegisterClinic({
      name: clinicName.trim(),
      address: clinicAddress.trim() || '100 Clinic Way',
      phone: clinicPhone.trim() || '+1-555-0100',
      latitude: Number(clinicLat) || 37.7785,
      longitude: Number(clinicLng) || -122.415,
    });
    setClinicName('');
    setClinicAddress('');
    setClinicPhone('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Registered Staffed Clinics</div>
          <div className="mt-2 text-2xl font-semibold font-mono text-slate-900">
            {myClinics.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Scoped strictly to clinics you manage
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Incoming Alerts Awaiting Accept</div>
          <div className="mt-2 text-2xl font-semibold font-mono text-rose-600">
            {pendingCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            2-minute escalation window active
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Accepted / Responding</div>
          <div className="mt-2 text-2xl font-semibold font-mono text-emerald-600">
            {acceptedCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Patient & contacts notified of responder
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Clinic Directory Rail */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Registered Clinics</h2>
            <button
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Clinic</span>
            </button>
          </div>

          {myClinics.length === 0 && (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed">
                No clinics are linked to your account yet. Seed 3 demo clinics near San Francisco so
                alerts triggered in the Simulator route to your dispatch queue.
              </p>
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeed}
                className="w-full h-9 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors disabled:opacity-50"
              >
                {seeding ? 'Registering Demo Clinics...' : 'Register 3 Demo Clinics'}
              </button>
            </div>
          )}

          {showAddForm && (
            <form onSubmit={handleAddClinic} className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
              <input
                type="text"
                required
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                placeholder="Clinic Name"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs"
              />
              <input
                type="text"
                value={clinicAddress}
                onChange={(e) => setClinicAddress(e.target.value)}
                placeholder="Street Address"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs"
              />
              <input
                type="text"
                value={clinicPhone}
                onChange={(e) => setClinicPhone(e.target.value)}
                placeholder="Dispatch Phone"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={clinicLat}
                  onChange={(e) => setClinicLat(e.target.value)}
                  placeholder="Latitude"
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                />
                <input
                  type="text"
                  value={clinicLng}
                  onChange={(e) => setClinicLng(e.target.value)}
                  placeholder="Longitude"
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                />
              </div>
              <button
                type="submit"
                className="w-full h-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
              >
                Save Clinic
              </button>
            </form>
          )}

          {myClinics.length > 0 && (
            <div className="divide-y divide-slate-100">
              <button
                type="button"
                onClick={() => setSelectedClinicId('all')}
                className={`w-full text-left py-2.5 px-2 rounded-lg text-xs font-medium transition-colors ${
                  selectedClinicId === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                All Staffed Clinics ({myClinics.length})
              </button>
              {myClinics.map((clinic) => (
                <button
                  key={clinic.id}
                  type="button"
                  onClick={() => setSelectedClinicId(clinic.id)}
                  className={`w-full text-left py-3 px-2 rounded-lg transition-colors ${
                    selectedClinicId === clinic.id ? 'bg-blue-50 text-blue-900' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <Building2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{clinic.name}</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {clinic.address} · {clinic.phone}
                  </div>
                  <div className="mt-0.5 text-[11px] font-mono text-slate-400">
                    {clinic.latitude.toFixed(4)}, {clinic.longitude.toFixed(4)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </aside>

        {/* Main Dispatch Queue */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Assigned Emergency Queue</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Privacy enforced: clinics only see alerts routed to them by proximity or 2-minute escalation.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'pending', 'accepted', 'resolved'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize whitespace-nowrap transition-colors ${
                    statusFilter === tab
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {visibleAlerts.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700">No assigned emergency alerts</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Open the Phone & Watch Simulator tab to trigger a dangerous vital reading or press
                the SOS button. Uncancelled alerts appear here immediately.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {visibleAlerts.map((alert) => {
                const targetClinic =
                  myClinics.find((c) => alert.assignedClinicIds.includes(c.id)) ||
                  activeClinicForAccept;
                const dist =
                  targetClinic && alert.latitude !== 0
                    ? distanceKm(
                        alert.latitude,
                        alert.longitude,
                        targetClinic.latitude,
                        targetClinic.longitude
                      ).toFixed(2)
                    : null;

                return (
                  <div key={alert.id} className="py-5 first:pt-0 last:pb-0 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-mono">
                          <span
                            className={
                              alert.status === 'escalated'
                                ? 'text-rose-700 font-semibold'
                                : alert.status === 'active'
                                ? 'text-amber-700 font-semibold'
                                : alert.status === 'accepted'
                                ? 'text-emerald-700 font-semibold'
                                : 'text-slate-500 font-semibold'
                            }
                          >
                            {alert.status === 'escalated'
                              ? '▲ ESCALATED (>2m)'
                              : alert.status === 'active'
                              ? '● ACTIVE DISPATCH'
                              : alert.status === 'accepted'
                              ? '✓ ACCEPTED'
                              : 'RESOLVED'}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-500">
                            {new Date(alert.createdAtMs).toLocaleTimeString()}
                          </span>
                          {dist && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span className="text-slate-600">{dist} km away</span>
                            </>
                          )}
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 mt-1">
                          {alert.patientName} — {alert.triggerReason}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {(alert.status === 'active' || alert.status === 'escalated') &&
                          targetClinic && (
                            <button
                              type="button"
                              disabled={busyId === alert.id}
                              onClick={async () => {
                                setBusyId(alert.id);
                                try {
                                  await onAcceptAlert(alert.id, targetClinic);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Accept ({targetClinic.name.split(' ')[0]})</span>
                            </button>
                          )}

                        {alert.status === 'accepted' && (
                          <button
                            type="button"
                            disabled={busyId === alert.id}
                            onClick={async () => {
                              setBusyId(alert.id);
                              try {
                                await onResolveAlert(alert.id);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="h-9 px-4 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors"
                          >
                            Mark Resolved
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                      <div>
                        <div className="text-slate-500">Vitals Snapshot</div>
                        <div className="font-mono text-slate-900 mt-0.5">{alert.summaryVitals}</div>
                      </div>
                      <div>
                        <div className="text-slate-500">Medical Profile</div>
                        <div className="text-slate-900 mt-0.5">
                          Age {alert.medicalSnapshot.age} · Blood {alert.medicalSnapshot.bloodGroup}
                        </div>
                        <div className="text-slate-600 mt-0.5">
                          {alert.medicalSnapshot.conditions || 'No listed conditions'} · Meds:{' '}
                          {alert.medicalSnapshot.medications || 'None'}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Live Location</div>
                        <div className="flex items-center gap-1 font-mono text-slate-900 mt-0.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {alert.latitude.toFixed(4)}, {alert.longitude.toFixed(4)}
                          </span>
                        </div>
                        {alert.mapsUrl && (
                          <a
                            href={alert.mapsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-blue-600 hover:underline mt-0.5"
                          >
                            <span>Open map coordinates</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    {alert.respondingClinicName && (
                      <div className="flex items-center gap-2 text-xs text-emerald-700 font-medium">
                        <PhoneCall className="w-3.5 h-3.5" />
                        <span>
                          Responding clinic: {alert.respondingClinicName} — patient & emergency contacts notified.
                        </span>
                      </div>
                    )}

                    {alert.status === 'active' && (
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 font-mono">
                        <Clock className="w-3.5 h-3.5" />
                        <span>
                          Auto-escalates at {new Date(alert.escalateAtMs).toLocaleTimeString()} if unaccepted
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
