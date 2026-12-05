import { ArrowRight, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardSummaryResponse } from '../types/railway.ts';
import { formatDelayMinutes, formatRelativeTime, formatTimeClock, getSeverityMeta } from '../utils/formatters.ts';

interface DashboardViewProps {
  dashboard: DashboardSummaryResponse | null;
  loading: boolean;
  selectedTrainNumber: string;
  onSelectTrain: (trainNumber: string, targetTab?: string) => void;
  onRefresh: () => void;
  onNavigate: (tab: string) => void;
}

export default function DashboardView({
  dashboard,
  loading,
  selectedTrainNumber,
  onSelectTrain,
  onRefresh,
  onNavigate,
}: DashboardViewProps) {
  const [fleetFilter, setFleetFilter] = useState<'all' | 'on_time' | 'delayed' | 'cancelled'>('all');

  const filteredTrains = useMemo(() => {
    if (!dashboard) return [];
    return dashboard.trains.filter((t) => {
      if (fleetFilter === 'all') return true;
      if (fleetFilter === 'on_time') return t.severity === 'on_time';
      if (fleetFilter === 'cancelled') return t.severity === 'cancelled';
      return t.severity === 'minor' || t.severity === 'moderate' || t.severity === 'major';
    });
  }, [dashboard, fleetFilter]);

  if (loading && !dashboard) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-[#0F172A] border border-slate-800/80" />
          ))}
        </div>
        <div className="h-96 rounded-xl bg-[#0F172A] border border-slate-800/80" />
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div className="rounded-xl bg-[#0F172A] border border-slate-800 p-8 text-center">
        <p className="text-slate-300 text-sm mb-4">Unable to load railway control summary.</p>
        <button
          onClick={onRefresh}
          className="px-4 py-2 text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white rounded-lg transition-colors"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  const kpiCards = [
    {
      label: 'Total Monitored',
      value: dashboard.kpis.totalMonitored,
      unit: 'trains',
      accent: 'text-white',
      note: 'Coaching fleet',
    },
    {
      label: 'Currently Running',
      value: dashboard.kpis.currentlyRunning,
      unit: 'active',
      accent: 'text-sky-400',
      note: 'In transit now',
    },
    {
      label: 'On-Time Trains',
      value: dashboard.kpis.onTime,
      unit: 'nominal',
      accent: 'text-emerald-400',
      note: 'Within 2 min',
    },
    {
      label: 'Delayed Trains',
      value: dashboard.kpis.delayed,
      unit: 'flagged',
      accent: 'text-orange-400',
      note: 'Re-forecasted',
    },
    {
      label: 'Cancelled Trains',
      value: dashboard.kpis.cancelled,
      unit: 'suspended',
      accent: 'text-red-400',
      note: 'Control bulletin',
    },
    {
      label: 'Average Delay',
      value: `${dashboard.kpis.averageDelayMin}`,
      unit: 'min',
      accent: dashboard.kpis.averageDelayMin > 25 ? 'text-orange-400' : 'text-slate-100',
      note: 'Active fleet mean',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header & Source Notice */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Coaching Fleet Operations Overview
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>{dashboard.dataSourceLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Updated {formatTimeClock(dashboard.lastUpdated)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onRefresh}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#0F172A] hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Telemetry
          </button>
          <button
            onClick={() => onNavigate('map')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap"
          >
            Open Live Map
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 6-Column High-Contrast KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((item) => (
          <div
            key={item.label}
            className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4 flex flex-col justify-between"
          >
            <span className="text-xs font-medium text-slate-400">{item.label}</span>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className={`text-2xl font-semibold font-mono tabular-nums tracking-tight ${item.accent}`}>
                {item.value}
              </span>
              <span className="text-xs text-slate-500">{item.unit}</span>
            </div>
            <span className="mt-2 text-[11px] text-slate-500">{item.note}</span>
          </div>
        ))}
      </div>

      {/* Main Workspace Grid: Focal Fleet Table + Right Analytics/Alerts Stack */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Focal Anchor: Live Coaching Fleet Table (8 cols) */}
        <section className="xl:col-span-8 rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Active Monitored Trains</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Select any service to inspect dynamic ML ETA breakdown, live route map, and delay factors.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#080D18] rounded-lg border border-slate-800/80 self-start">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'on_time', label: 'On Time' },
                  { id: 'delayed', label: 'Delayed' },
                  { id: 'cancelled', label: 'Cancelled' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setFleetFilter(tab.id)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    fleetFilter === tab.id
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/80 text-[11px] font-medium text-slate-400 bg-[#0B1221]">
                  <th className="py-3 px-4">Train</th>
                  <th className="py-3 px-3">Next Station</th>
                  <th className="py-3 px-3 text-right">Sched / Pred ETA</th>
                  <th className="py-3 px-3 text-right">Delay Status</th>
                  <th className="py-3 px-3 text-right">Speed</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs">
                {filteredTrains.map((train) => {
                  const sev = getSeverityMeta(train.severity);
                  const isSelected = train.trainNumber === selectedTrainNumber;
                  return (
                    <tr
                      key={train.trainNumber}
                      onClick={() => onSelectTrain(train.trainNumber, 'eta')}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-sky-500/10' : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-sky-400 tabular-nums">
                            {train.trainNumber}
                          </span>
                          <span className="font-medium text-slate-100 truncate max-w-[190px]">
                            {train.trainName}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                          <span className="font-mono">{train.sourceCode} → {train.destinationCode}</span>
                          <span aria-hidden="true">·</span>
                          <span>{train.category}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="text-slate-200 font-medium">{train.nextStationName}</div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {train.nextStationCode} · {train.remainingDistanceKm} km left
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                        <div className="text-slate-400">{train.scheduledNextEta}</div>
                        <div className="text-white font-semibold mt-0.5">{train.predictedNextEta}</div>
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        <div className={`font-mono font-semibold tabular-nums ${sev.textClass}`}>
                          {formatDelayMinutes(train.expectedDelayMin, train.severity === 'cancelled')}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{sev.label}</div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                        <div className="text-slate-100">{train.currentSpeedKmh} km/h</div>
                        <div className="w-16 h-1 bg-slate-800 rounded-full overflow-hidden ml-auto mt-1.5">
                          <div
                            className="h-full bg-sky-400 rounded-full"
                            style={{ width: `${train.progressPercent}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTrain(train.trainNumber, 'eta');
                          }}
                          className="text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap"
                        >
                          Forecast →
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredTrains.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No trains match the selected filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right Side Column (4 cols): Delay Distribution + Upcoming Arrivals */}
        <div className="xl:col-span-4 space-y-6">
          {/* High-Contrast Fleet Delay Distribution Widget */}
          <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-white">Delay Severity Distribution</h2>
                <p className="text-xs text-slate-400 mt-0.5">Active running fleet snapshot</p>
              </div>
              <button
                onClick={() => onNavigate('analytics')}
                className="text-xs text-sky-400 hover:text-sky-300 transition-colors"
              >
                Full Analytics
              </button>
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={dashboard.delayBuckets}
                  layout="vertical"
                  margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    axisLine={{ stroke: '#1E293B' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={106}
                    tick={{ fill: '#CBD5E1', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(148,163,184,0.06)' }}
                    contentStyle={{
                      backgroundColor: '#080D18',
                      border: '1px solid #1E293B',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#F8FAFC',
                    }}
                  />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={18}>
                    {dashboard.delayBuckets.map((entry) => (
                      <Cell key={entry.label} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Upcoming Arrivals */}
          <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Upcoming Station Arrivals</h2>
              <span className="text-[11px] text-slate-500">By proximity</span>
            </div>
            <div className="divide-y divide-slate-800/70">
              {dashboard.upcomingArrivals.map((arr) => {
                const sev = getSeverityMeta(arr.severity);
                return (
                  <button
                    key={`${arr.trainNumber}-${arr.stationCode}`}
                    onClick={() => onSelectTrain(arr.trainNumber, 'schedule')}
                    className="w-full text-left px-5 py-3 hover:bg-slate-800/40 transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-sky-400">{arr.trainNumber}</span>
                        <span className="text-slate-200 font-medium truncate">{arr.stationName}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 font-mono tabular-nums">
                        <span>{arr.distanceKm} km away</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {arr.platform} ({arr.platformVerified ? 'Verified' : 'Tentative'})
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <div className="text-xs font-semibold text-white">{arr.predictedArrival}</div>
                      <div className={`text-[11px] ${sev.textClass}`}>
                        {formatDelayMinutes(arr.expectedDelayMin)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Critical Delay Notifications Row */}
      <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Critical Delay & Service Notifications</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Active operational advisories and passenger ETA alerts
            </p>
          </div>
          <button
            onClick={() => onNavigate('notifications')}
            className="text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap"
          >
            Manage All Alerts →
          </button>
        </div>
        <div className="divide-y divide-slate-800/70">
          {dashboard.criticalAlerts.map((alert) => (
            <div
              key={alert.id}
              className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-800/30 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`font-semibold ${
                      alert.severity === 'critical'
                        ? 'text-red-400'
                        : alert.severity === 'warning'
                          ? 'text-orange-400'
                          : 'text-sky-400'
                    }`}
                  >
                    {alert.type}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="font-mono text-slate-300">{alert.trainNumber}</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="text-slate-500">
                    {alert.verifiedOperational ? 'Verified Control Notice' : 'Forecast Alert'}
                  </span>
                </div>
                <p className="text-sm font-medium text-slate-100 mt-1">{alert.title}</p>
                <p className="text-xs text-slate-400 mt-0.5">{alert.message}</p>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                  {formatRelativeTime(alert.createdAt)}
                </span>
                <button
                  onClick={() => onSelectTrain(alert.trainNumber, 'delay')}
                  className="text-xs font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap"
                >
                  Inspect
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
