import { CloudRain, Eye, FileText, Thermometer, Wind } from 'lucide-react';
import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrainEtaForecastResponse } from '../types/railway.ts';
import { formatDelayMinutes, formatTimeClock, getSeverityMeta } from '../utils/formatters.ts';

interface DelayWeatherViewProps {
  forecast: TrainEtaForecastResponse | null;
  loading: boolean;
}

export default function DelayWeatherView({ forecast, loading }: DelayWeatherViewProps) {
  const [aiBrief, setAiBrief] = useState<string | null>(null);
  const [aiBriefTrain, setAiBriefTrain] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const handleGenerateBrief = async () => {
    if (!forecast) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/explain-delay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trainNumber: forecast.train.trainNumber }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate Gemini delay analysis.');
      }
      setAiBrief(data.explanation);
      setAiBriefTrain(forecast.train.trainNumber);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach AI delay analysis service.');
    } finally {
      setAiLoading(false);
    }
  };

  if (loading && !forecast) {
    return <div className="h-96 rounded-xl bg-[#0F172A] border border-slate-800 animate-pulse" />;
  }

  if (!forecast) {
    return (
      <div className="rounded-xl bg-[#0F172A] border border-slate-800 p-8 text-center text-sm text-slate-400">
        Select a train to inspect delay analysis and corridor weather conditions.
      </div>
    );
  }

  const { train, weather, delayTrend, stationForecasts } = forecast;
  const sev = getSeverityMeta(forecast.severity);
  const isCancelled = train.operationalStatus === 'Cancelled';

  const verifiedCauses = train.delayFactors.filter((f) => f.verified);
  const possibleFactors = train.delayFactors.filter((f) => !f.verified);
  const upcomingImpacts = stationForecasts.filter((s) => s.status !== 'Departed');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-mono font-semibold text-sky-400">{train.trainNumber}</span>
            <span aria-hidden="true">·</span>
            <span>{train.sourceCode} → {train.destinationCode}</span>
            <span aria-hidden="true">·</span>
            <span>{weather.source}</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white mt-1">
            Delay Root-Cause Analysis & Weather Impact
          </h1>
        </div>

        <button
          onClick={handleGenerateBrief}
          disabled={aiLoading}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white rounded-lg transition-colors self-start sm:self-auto whitespace-nowrap"
        >
          <FileText className="w-3.5 h-3.5" />
          {aiLoading ? 'Synthesizing Brief...' : 'Generate Gemini Delay Brief'}
        </button>
      </div>

      {/* Gemini Natural-Language Delay Briefing (when generated) */}
      {(aiBrief && aiBriefTrain === train.trainNumber) || aiError ? (
        <section className="rounded-xl bg-[#0F172A] border border-sky-500/35 p-5">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold text-white">Gemini Operational Delay Briefing</h2>
            <span className="text-[11px] text-slate-400">Grounded in verified vs possible factors</span>
          </div>
          {aiError ? (
            <p className="text-xs text-red-400">{aiError}</p>
          ) : (
            <div className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">{aiBrief}</div>
          )}
        </section>
      ) : null}

      {/* Top 4 Delay Analysis Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4">
          <div className="text-xs text-slate-400">Predicted Delay Duration</div>
          <div className={`text-2xl font-semibold font-mono tabular-nums mt-2 ${sev.textClass}`}>
            {formatDelayMinutes(forecast.expectedDelayMin, isCancelled)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">{sev.label}</div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4">
          <div className="text-xs text-slate-400">Expected Recovery Time</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-emerald-400 mt-2">
            {forecast.expectedRecoveryMin} <span className="text-xs font-normal text-slate-500">min</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Across remaining {forecast.remainingDistanceKm} km</div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4">
          <div className="text-xs text-slate-400">Verified Operational Causes</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-white mt-2">
            {verifiedCauses.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Control & engineering logs</div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4">
          <div className="text-xs text-slate-400">Possible Contributing Factors</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-orange-400 mt-2">
            {possibleFactors.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Inferred traffic / environmental</div>
        </div>
      </div>

      {/* Strict Separation: Verified Causes vs Possible Contributing Factors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Verified Operational Causes */}
        <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Verified Operational Delay Causes</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Confirmed from control bulletins, signal blocks, or station departure logs
              </p>
            </div>
            <span className="text-xs font-mono text-emerald-400">Verified</span>
          </div>
          <div className="divide-y divide-slate-800/70">
            {verifiedCauses.length === 0 ? (
              <div className="p-5 text-xs text-slate-400">
                No verified operational delay causes recorded for this service.
              </div>
            ) : (
              verifiedCauses.map((item) => (
                <div key={item.id} className="p-5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-sky-400">{item.category}</span>
                    <span className="font-mono font-semibold text-slate-100 tabular-nums">
                      ~{item.estimatedImpactMin} min impact
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{item.description}</p>
                  <div className="text-[11px] text-slate-500 pt-1">{item.sourceLabel}</div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Possible Contributing Factors */}
        <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Possible Contributing Factors</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Model-inferred traffic, congestion, or environmental correlations (not confirmed causes)
              </p>
            </div>
            <span className="text-xs font-mono text-yellow-400">Unverified</span>
          </div>
          <div className="divide-y divide-slate-800/70">
            {possibleFactors.length === 0 ? (
              <div className="p-5 text-xs text-slate-400">
                No unverified external contributing factors flagged along the current corridor.
              </div>
            ) : (
              possibleFactors.map((item) => (
                <div key={item.id} className="p-5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-orange-400">{item.category}</span>
                    <span className="font-mono font-semibold text-slate-200 tabular-nums">
                      ~{item.estimatedImpactMin} min est.
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{item.description}</p>
                  <div className="text-[11px] text-slate-500 pt-1">{item.sourceLabel}</div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Delay Trend Chart & Live Weather Integration */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Delay Trajectory Chart (7 cols) */}
        <section className="xl:col-span-7 rounded-xl bg-[#0F172A] border border-slate-800/90 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-white">Corridor Delay Trend & Recovery Trajectory</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Observed station delays transitioning into AI-forecasted arrival impact at upcoming stops
              </p>
            </div>
            <span className="text-[11px] font-mono text-slate-400">Minutes behind schedule</span>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={delayTrend} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="delayAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                <XAxis
                  dataKey="stationCode"
                  tick={{ fill: '#CBD5E1', fontSize: 11 }}
                  axisLine={{ stroke: '#1E293B' }}
                  tickLine={false}
                />
                <YAxis
                  unit="m"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#080D18',
                    border: '1px solid #1E293B',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="observedOrPredictedDelay"
                  name="Delay (min)"
                  stroke="#38BDF8"
                  strokeWidth={2.5}
                  fill="url(#delayAreaGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Upcoming Station Arrival Impact Summary */}
          <div className="mt-5 pt-4 border-t border-slate-800/80">
            <div className="text-xs font-medium text-slate-400 mb-3">
              Predicted Arrival Impact at Upcoming Stations
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {upcomingImpacts.slice(0, 4).map((st) => {
                const stSev = getSeverityMeta(st.severity);
                return (
                  <div
                    key={st.stationCode}
                    className="flex items-center justify-between text-xs py-2 px-3 rounded-lg bg-[#080D18] border border-slate-800/70"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-slate-200 mr-1.5">{st.stationCode}</span>
                      <span className="text-slate-400 truncate">{st.stationName}</span>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0 ml-2">
                      <span className="text-white mr-2">{st.predictedArrival}</span>
                      <span className={stSev.textClass}>
                        {formatDelayMinutes(st.expectedDelayMin, st.status === 'Cancelled')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Live Weather Integration Panel (5 cols) */}
        <section className="xl:col-span-5 rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Corridor Weather Telemetry</h2>
              <p className="text-xs text-slate-400 mt-0.5">{weather.locationLabel}</p>
            </div>
            <span
              className={`text-[11px] font-mono shrink-0 ${
                weather.isLive ? 'text-emerald-400' : 'text-yellow-400'
              }`}
            >
              {weather.isLive ? 'Live · Open-Meteo' : 'Fallback Estimate'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-1">
            <div className="p-3.5 rounded-lg bg-[#080D18] border border-slate-800/80">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Thermometer className="w-3.5 h-3.5 text-sky-400" />
                Temperature
              </div>
              <div className="text-xl font-semibold font-mono tabular-nums text-white mt-2">
                {weather.temperatureC}°C
              </div>
              <div className="text-[11px] text-slate-500 mt-1 truncate">{weather.weatherDescription}</div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#080D18] border border-slate-800/80">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <CloudRain className="w-3.5 h-3.5 text-sky-400" />
                Rainfall
              </div>
              <div className="text-xl font-semibold font-mono tabular-nums text-white mt-2">
                {weather.rainfallMm} <span className="text-xs font-normal text-slate-500">mm</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Current precipitation</div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#080D18] border border-slate-800/80">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Wind className="w-3.5 h-3.5 text-sky-400" />
                Wind Speed
              </div>
              <div className="text-xl font-semibold font-mono tabular-nums text-white mt-2">
                {weather.windSpeedKmh} <span className="text-xs font-normal text-slate-500">km/h</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1">10m surface wind</div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#080D18] border border-slate-800/80">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Eye className="w-3.5 h-3.5 text-sky-400" />
                Visibility & Fog
              </div>
              <div className="text-xl font-semibold font-mono tabular-nums text-white mt-2">
                {weather.visibilityKm} <span className="text-xs font-normal text-slate-500">km</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1">{weather.fogCondition}</div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800/80 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Estimated Travel-Time Sensitivity</span>
              <span className="font-mono font-semibold text-orange-400 tabular-nums">
                ±{weather.estimatedTravelTimeImpactMin} min potential effect
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {weather.advisoryNote}
            </p>
            <div className="text-[11px] font-mono text-slate-500">
              Observed {formatTimeClock(weather.observedAt)} · {weather.lat.toFixed(2)}°N, {weather.lng.toFixed(2)}°E
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
