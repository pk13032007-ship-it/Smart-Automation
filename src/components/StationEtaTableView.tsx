import { Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { TrainEtaForecastResponse } from '../types/railway.ts';
import { downloadTextFile, formatDelayMinutes, getSeverityMeta } from '../utils/formatters.ts';

interface StationEtaTableViewProps {
  forecast: TrainEtaForecastResponse | null;
  loading: boolean;
}

export default function StationEtaTableView({ forecast, loading }: StationEtaTableViewProps) {
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'departed'>('all');

  const rows = useMemo(() => {
    if (!forecast) return [];
    return forecast.stationForecasts.filter((st) => {
      if (filter === 'all') return true;
      if (filter === 'departed') return st.status === 'Departed';
      return st.status !== 'Departed';
    });
  }, [forecast, filter]);

  const handleExportCsv = () => {
    if (!forecast) return;
    const headers = [
      'Station Code',
      'Station Name',
      'Scheduled Arrival',
      'Predicted Arrival',
      'Scheduled Departure',
      'Predicted Departure',
      'Expected Delay (min)',
      'Distance From Previous (km)',
      'Current Status',
    ];
    const lines = [
      headers.join(','),
      ...forecast.stationForecasts.map((s) =>
        [
          s.stationCode,
          `"${s.stationName}"`,
          s.scheduledArrival,
          s.predictedArrival,
          s.scheduledDeparture,
          s.predictedDeparture,
          s.expectedDelayMin,
          s.distanceFromPrevKm,
          s.status,
        ].join(',')
      ),
    ];
    downloadTextFile(
      `raileta-${forecast.train.trainNumber}-station-eta.csv`,
      lines.join('\n'),
      'text/csv;charset=utf-8'
    );
  };

  if (loading && !forecast) {
    return <div className="h-96 rounded-xl bg-[#0F172A] border border-slate-800 animate-pulse" />;
  }

  if (!forecast) {
    return (
      <div className="rounded-xl bg-[#0F172A] border border-slate-800 p-8 text-center text-sm text-slate-400">
        Select a train to view its station-wise ETA forecast table.
      </div>
    );
  }

  const { train } = forecast;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-mono font-semibold text-sky-400">{train.trainNumber}</span>
            <span aria-hidden="true">·</span>
            <span>{train.sourceName} → {train.destinationName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{train.totalDistanceKm} km total</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white mt-1">
            Station-Wise ETA Schedule — {train.trainName}
          </h1>
        </div>

        <button
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#0F172A] hover:bg-slate-800 border border-slate-800 text-slate-200 rounded-lg transition-colors self-start sm:self-auto whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          Export Schedule CSV
        </button>
      </div>

      {/* Color-Coding Legend & Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-xl bg-[#0F172A] border border-slate-800/90 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="text-slate-400 font-medium">Delay Scale:</span>
          <span className="text-emerald-400 font-medium">Green · On Time (0–2m)</span>
          <span className="text-yellow-400 font-medium">Yellow · Minor (3–15m)</span>
          <span className="text-orange-400 font-medium">Orange · Moderate (16–45m)</span>
          <span className="text-red-400 font-medium">Red · Major (&gt;45m / Cancelled)</span>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#080D18] rounded-lg border border-slate-800/80 self-start md:self-auto">
          {(
            [
              { id: 'all', label: 'All Stops' },
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'departed', label: 'Departed' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setFilter(item.id)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filter === item.id ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Detailed 9-Column Station-Wise ETA Table */}
      <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/80 text-[11px] font-medium text-slate-400 bg-[#0B1221]">
                <th className="py-3.5 px-4">Station Code</th>
                <th className="py-3.5 px-3">Station Name</th>
                <th className="py-3.5 px-3 text-right">Sched Arrival</th>
                <th className="py-3.5 px-3 text-right">Pred Arrival</th>
                <th className="py-3.5 px-3 text-right">Sched Departure</th>
                <th className="py-3.5 px-3 text-right">Pred Departure</th>
                <th className="py-3.5 px-3 text-right">Expected Delay</th>
                <th className="py-3.5 px-3 text-right">Dist from Prev</th>
                <th className="py-3.5 px-4 text-right">Current Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {rows.map((st) => {
                const sev = getSeverityMeta(st.severity);
                const isApproaching = st.status === 'Approaching';
                return (
                  <tr
                    key={st.stationCode}
                    className={`transition-colors ${
                      isApproaching ? 'bg-sky-500/10' : 'hover:bg-slate-800/35'
                    }`}
                  >
                    <td className="py-3.5 px-4 font-mono font-semibold text-sky-400">
                      {st.stationCode}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-medium text-slate-100">{st.stationName}</div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                        {st.platform} ({st.platformVerified ? 'Verified' : 'Tentative'}) · {st.cumulativeDistanceKm} km
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-400">
                      {st.scheduledArrival}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-white">
                      {st.predictedArrival}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-400">
                      {st.scheduledDeparture}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-200">
                      {st.predictedDeparture}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <div className={`font-mono font-semibold tabular-nums ${sev.textClass}`}>
                        {formatDelayMinutes(st.expectedDelayMin, st.status === 'Cancelled')}
                      </div>
                      <div className="text-[11px] text-slate-500">{sev.label}</div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-300">
                      {st.distanceFromPrevKm === 0 ? 'Origin' : `${st.distanceFromPrevKm} km`}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <span
                        className={`font-medium ${
                          st.status === 'Approaching'
                            ? 'text-sky-400'
                            : st.status === 'Departed'
                              ? 'text-slate-400'
                              : st.status === 'Cancelled'
                                ? 'text-red-400'
                                : 'text-slate-200'
                        }`}
                      >
                        {st.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    No station stops in this filter view.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
