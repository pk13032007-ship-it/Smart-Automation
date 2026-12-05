import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnalyticsResponse } from '../types/railway.ts';

export default function AnalyticsView() {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/analytics')
      .then((r) => r.json())
      .then((res) => setData(res as AnalyticsResponse))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 rounded-xl bg-[#0F172A] border border-slate-800" />
          <div className="h-72 rounded-xl bg-[#0F172A] border border-slate-800" />
        </div>
        <div className="h-72 rounded-xl bg-[#0F172A] border border-slate-800" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-xl bg-[#0F172A] border border-slate-800 p-8 text-center text-sm text-slate-400">
        Historical railway analytics could not be loaded.
      </div>
    );
  }

  const ensembleMetrics = data.modelValidation.find((m) => m.model === 'Ensemble');

  const tooltipStyle = {
    backgroundColor: '#080D18',
    border: '1px solid #1E293B',
    borderRadius: '8px',
    fontSize: '12px',
    color: '#F8FAFC',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Historical Railway Data & ML Analytics
          </h1>
          <p className="text-xs text-slate-400 mt-1">{data.dataSourceLabel}</p>
        </div>
        {ensembleMetrics && (
          <div className="text-xs font-mono tabular-nums text-slate-300 flex flex-wrap items-center gap-3">
            <span>Ensemble MAE <strong className="text-sky-400">{ensembleMetrics.mae}m</strong></span>
            <span aria-hidden="true">·</span>
            <span>RMSE <strong className="text-white">{ensembleMetrics.rmse}m</strong></span>
            <span aria-hidden="true">·</span>
            <span>R² <strong className="text-emerald-400">{ensembleMetrics.r2}</strong></span>
          </div>
        )}
      </div>

      {/* Row 1: Historical Punctuality Pie + Monthly Delay Trends */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-4 rounded-xl bg-[#0F172A] border border-slate-800/90 p-5">
          <h2 className="text-sm font-semibold text-white">Historical Train Punctuality</h2>
          <p className="text-xs text-slate-400 mt-0.5 mb-4">
            Distribution of station-level delay outcomes
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.punctualityDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={86}
                  paddingAngle={3}
                  stroke="#0F172A"
                  strokeWidth={2}
                >
                  {data.punctualityDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-800/80 text-xs">
            {data.punctualityDistribution.map((item) => (
              <div key={item.name} className="flex items-center justify-between gap-2">
                <span className="text-slate-300 truncate flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-sm shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.name.split(' ')[0]}
                </span>
                <span className="font-mono text-white tabular-nums">{item.value}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="xl:col-span-8 rounded-xl bg-[#0F172A] border border-slate-800/90 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-white">Monthly Delay Trends & On-Time Performance</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Seasonal monsoon & winter fog impact on average delay vs punctuality rate
              </p>
            </div>
            <span className="text-[11px] font-mono text-slate-500">May – Dec 2026</span>
          </div>
          <div className="h-68 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data.monthlyDelayTrends} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#CBD5E1', fontSize: 11 }} axisLine={{ stroke: '#1E293B' }} tickLine={false} />
                <YAxis yAxisId="left" unit="m" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="right" orientation="right" unit="%" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Bar yAxisId="left" dataKey="avgDelayMin" name="Avg Delay (min)" fill="#38BDF8" radius={[4, 4, 0, 0]} barSize={26} />
                <Line yAxisId="right" type="monotone" dataKey="onTimePercent" name="Punctuality (%)" stroke="#22C55E" strokeWidth={2.5} dot={{ r: 3.5 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Row 2: Predicted vs Actual ETA + Average Station Delays */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 rounded-xl bg-[#0F172A] border border-slate-800/90 p-5">
          <h2 className="text-sm font-semibold text-white">Predicted vs Actual Delay Validation</h2>
          <p className="text-xs text-slate-400 mt-0.5 mb-4">
            Recent holdout runs comparing Ensemble AI forecast against observed station arrival lag
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.predictedVsActual} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 10 }} interval={3} axisLine={{ stroke: '#1E293B' }} tickLine={false} />
                <YAxis unit="m" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Line type="monotone" dataKey="actualDelay" name="Actual Delay (min)" stroke="#F97316" strokeWidth={2} dot={{ r: 2.5 }} />
                <Line type="monotone" dataKey="predictedDelay" name="AI Predicted (min)" stroke="#38BDF8" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="xl:col-span-5 rounded-xl bg-[#0F172A] border border-slate-800/90 p-5">
          <h2 className="text-sm font-semibold text-white">Average Station Delays</h2>
          <p className="text-xs text-slate-400 mt-0.5 mb-4">
            Highest historical average delay hubs (minutes)
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.averageStationDelays} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" horizontal={false} />
                <XAxis type="number" unit="m" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={{ stroke: '#1E293B' }} tickLine={false} />
                <YAxis type="category" dataKey="stationCode" width={54} tick={{ fill: '#E2E8F0', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="avgDelayMin" name="Avg Delay (min)" fill="#F97316" radius={[0, 4, 4, 0]} barSize={15} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Row 3: Train Speed Variations + Route Performance & Model Accuracy */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-6 rounded-xl bg-[#0F172A] border border-slate-800/90 p-5">
          <h2 className="text-sm font-semibold text-white">Train Speed Variations Across Distance Segments</h2>
          <p className="text-xs text-slate-400 mt-0.5 mb-4">
            Average running speed (km/h) by coaching train class
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.speedVariations} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                <XAxis dataKey="segment" tick={{ fill: '#CBD5E1', fontSize: 11 }} axisLine={{ stroke: '#1E293B' }} tickLine={false} />
                <YAxis unit=" km/h" domain={[50, 140]} tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Line type="monotone" dataKey="vandeBharat" name="Vande Bharat" stroke="#38BDF8" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="shatabdi" name="Shatabdi" stroke="#22C55E" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="rajdhani" name="Rajdhani" stroke="#EAB308" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="mailExpress" name="Mail Express" stroke="#F97316" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="xl:col-span-6 rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-white">Route-Wise Performance & Prediction Accuracy</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Corridor punctuality, average speed, and ML validation benchmarks
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[11px] text-slate-400 border-b border-slate-800/80">
                  <th className="pb-2 font-medium">Corridor</th>
                  <th className="pb-2 text-right font-medium">On-Time Rate</th>
                  <th className="pb-2 text-right font-medium">Avg Delay</th>
                  <th className="pb-2 text-right font-medium">Avg Speed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                {data.routePerformance.map((rt) => (
                  <tr key={rt.route} className="text-slate-200">
                    <td className="py-2 font-semibold text-sky-400">{rt.route}</td>
                    <td className="py-2 text-right text-emerald-400">{rt.onTimeRate}%</td>
                    <td className="py-2 text-right text-orange-400">{rt.avgDelayMin} min</td>
                    <td className="py-2 text-right">{rt.avgSpeedKmh} km/h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pt-4 border-t border-slate-800/80 overflow-x-auto">
            <div className="text-xs font-medium text-slate-300 mb-2">Model Validation Benchmark</div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[11px] text-slate-400 border-b border-slate-800/80">
                  <th className="pb-2 font-medium">Model</th>
                  <th className="pb-2 text-right font-medium">MAE</th>
                  <th className="pb-2 text-right font-medium">RMSE</th>
                  <th className="pb-2 text-right font-medium">R²</th>
                  <th className="pb-2 text-right font-medium">Within ±5m</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                {data.modelValidation.map((m) => (
                  <tr key={m.model} className={m.model === 'Ensemble' ? 'text-white font-semibold' : 'text-slate-300'}>
                    <td className="py-2 font-sans">{m.model}</td>
                    <td className="py-2 text-right">{m.mae}m</td>
                    <td className="py-2 text-right">{m.rmse}m</td>
                    <td className="py-2 text-right text-emerald-400">{m.r2}</td>
                    <td className="py-2 text-right text-sky-400">{m.within5MinAccuracy}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
