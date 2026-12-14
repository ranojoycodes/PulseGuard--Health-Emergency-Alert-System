import React from 'react';
import { DATA_SOURCE_LABELS, EmergencyAlert, VitalReading } from '../types';

interface VitalsHistoryViewProps {
  readings: VitalReading[];
  alerts: EmergencyAlert[];
}

export const VitalsHistoryView: React.FC<VitalsHistoryViewProps> = ({ readings, alerts }) => {
  const ordered = [...readings].reverse();
  const hrSeries = ordered.filter((r) => r.heartRateBpm !== null);
  const spo2Series = ordered.filter((r) => r.spo2Percent !== null);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TrendChart
          title="Heart Rate Trend (bpm)"
          subtitle="Includes Wear OS Health Services & Simulator samples"
          points={hrSeries.map((r) => ({
            value: r.heartRateBpm ?? 0,
            label: new Date(r.recordedAtMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            tag: r.activityState === 'EXERCISING' ? 'Exercising' : 'Resting',
          }))}
          minBound={30}
          maxBound={180}
          thresholdLines={[
            { value: 40, label: 'Min Rest 40', color: '#D97706' },
            { value: 130, label: 'Max Rest 130', color: '#DC2626' },
          ]}
          strokeColor="#2563EB"
        />

        <TrendChart
          title="Blood Oxygen SpO2 Trend (%)"
          subtitle="Sourced from Health Connect, external oximeter, or manual entry"
          points={spo2Series.map((r) => ({
            value: r.spo2Percent ?? 98,
            label: new Date(r.recordedAtMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            tag: r.spo2Source ? DATA_SOURCE_LABELS[r.spo2Source] : 'Unknown',
          }))}
          minBound={80}
          maxBound={100}
          thresholdLines={[{ value: 90, label: 'Danger < 90%', color: '#DC2626' }]}
          strokeColor="#059669"
        />
      </div>

      {/* Recent Vital Samples Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Recorded Vital Samples & Provenance</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Every measurement records its hardware or manual source and exact capture time.
          </p>
        </div>

        {readings.length === 0 ? (
          <p className="text-sm text-slate-500 py-6">
            No vital readings logged yet. Use the Phone & Watch Simulator to generate readings.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-medium">Time</th>
                  <th className="py-2.5 pr-4 font-medium">Heart Rate</th>
                  <th className="py-2.5 pr-4 font-medium">Activity</th>
                  <th className="py-2.5 pr-4 font-medium">SpO2</th>
                  <th className="py-2.5 pr-4 font-medium">Blood Pressure</th>
                  <th className="py-2.5 font-medium">Sources</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {readings.slice(0, 15).map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-4 text-slate-600">
                      {new Date(r.recordedAtMs).toLocaleTimeString()}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-900 font-medium">
                      {r.heartRateBpm !== null ? `${r.heartRateBpm} bpm` : '--'}
                    </td>
                    <td className="py-2.5 pr-4 font-sans text-slate-700">
                      {r.activityState === 'EXERCISING' ? 'Exercising' : 'Resting'}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-900">
                      {r.spo2Percent !== null ? `${r.spo2Percent}%` : '--'}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-900">
                      {r.systolicMmHg !== null && r.diastolicMmHg !== null
                        ? `${r.systolicMmHg}/${r.diastolicMmHg} mmHg`
                        : '--'}
                    </td>
                    <td className="py-2.5 font-sans text-slate-500">
                      {[
                        r.heartRateSource ? `HR: ${DATA_SOURCE_LABELS[r.heartRateSource]}` : null,
                        r.spo2Source ? `SpO2: ${DATA_SOURCE_LABELS[r.spo2Source]}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Patient Alert History */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Emergency Alert History</h2>
        {alerts.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">No emergency alerts have been triggered.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {alerts.map((a) => (
              <div key={a.id} className="py-3 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">{a.triggerReason}</div>
                  <div className="text-slate-500 font-mono mt-0.5">
                    {new Date(a.createdAtMs).toLocaleString()} · {a.summaryVitals}
                  </div>
                </div>
                <div className="text-right font-mono">
                  <div className="uppercase font-semibold text-slate-800">{a.status}</div>
                  {a.respondingClinicName && (
                    <div className="font-sans text-emerald-700">{a.respondingClinicName}</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

interface TrendChartProps {
  title: string;
  subtitle: string;
  points: { value: number; label: string; tag: string }[];
  minBound: number;
  maxBound: number;
  thresholdLines: { value: number; label: string; color: string }[];
  strokeColor: string;
}

const TrendChart: React.FC<TrendChartProps> = ({
  title,
  subtitle,
  points,
  minBound,
  maxBound,
  thresholdLines,
  strokeColor,
}) => {
  const width = 520;
  const height = 180;
  const pad = 24;

  const span = Math.max(1, maxBound - minBound);
  const toY = (v: number) =>
    height - pad - ((Math.min(maxBound, Math.max(minBound, v)) - minBound) / span) * (height - pad * 2);

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : pad + (idx / (points.length - 1)) * (width - pad * 2);
    const y = toY(p.value);
    return { x, y, ...p };
  });

  const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
      <div>
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>

      {points.length === 0 ? (
        <div className="h-[180px] flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
          Trigger readings in the Simulator to plot this chart.
        </div>
      ) : (
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 overflow-visible">
          {thresholdLines.map((t) => {
            const y = toY(t.value);
            return (
              <g key={t.label}>
                <line
                  x1={pad}
                  y1={y}
                  x2={width - pad}
                  y2={y}
                  stroke={t.color}
                  strokeDasharray="4 4"
                  strokeWidth="1"
                  opacity="0.7"
                />
                <text x={width - pad} y={y - 4} textAnchor="end" fontSize="10" fill={t.color}>
                  {t.label}
                </text>
              </g>
            );
          })}

          {coords.length > 1 && (
            <polyline
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.2"
              points={polyline}
            />
          )}

          {coords.map((c, idx) => (
            <g key={`${c.label}-${idx}`}>
              <circle cx={c.x} cy={c.y} r="3.5" fill={strokeColor} />
              <title>{`${c.value} (${c.tag}) at ${c.label}`}</title>
            </g>
          ))}
        </svg>
      )}
    </div>
  );
};
