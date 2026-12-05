import { Play, Send, SlidersHorizontal } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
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
import { TrainEtaForecastResponse } from '../types/railway.ts';
import { formatDelayMinutes, formatTimeClock, getSeverityMeta } from '../utils/formatters.ts';

interface DynamicEtaViewProps {
  forecast: TrainEtaForecastResponse | null;
  loading: boolean;
  onSimulateUpdate: (payload: {
    currentSpeedKmh?: number;
    congestionIndex?: number;
    currentDelayMin?: number;
    weatherOverrideSeverity?: number | null;
    advanceStep?: boolean;
  }) => Promise<void>;
  onNavigate: (tab: string) => void;
}

export default function DynamicEtaView({
  forecast,
  loading,
  onSimulateUpdate,
  onNavigate,
}: DynamicEtaViewProps) {
  const [speedInput, setSpeedInput] = useState(95);
  const [congestionInput, setCongestionInput] = useState(40);
  const [delayInput, setDelayInput] = useState(15);
  const [simulating, setSimulating] = useState(false);

  const [question, setQuestion] = useState('');
  const [assistantHistory, setAssistantHistory] = useState<
    Array<{ role: 'user' | 'assistant' | 'error'; text: string; time: string }>
  >([]);
  const [askingAi, setAskingAi] = useState(false);

  useEffect(() => {
    if (forecast) {
      setSpeedInput(forecast.train.currentSpeedKmh);
      setCongestionInput(Math.round(forecast.train.congestionIndex * 100));
      setDelayInput(forecast.train.currentDelayMin);
    }
  }, [forecast?.train.trainNumber, forecast?.train.lastUpdated]);

  const handleApplySimulation = async () => {
    setSimulating(true);
    try {
      await onSimulateUpdate({
        currentSpeedKmh: speedInput,
        congestionIndex: congestionInput / 100,
        currentDelayMin: delayInput,
      });
    } finally {
      setSimulating(false);
    }
  };

  const handleStepForward = async () => {
    setSimulating(true);
    try {
      await onSimulateUpdate({ advanceStep: true });
    } finally {
      setSimulating(false);
    }
  };

  const handleAskPassengerAi = async (e: FormEvent, presetQuestion?: string) => {
    e.preventDefault();
    if (!forecast) return;
    const q = (presetQuestion ?? question).trim();
    if (!q) return;

    setAskingAi(true);
    setQuestion('');
    setAssistantHistory((prev) => [
      ...prev,
      { role: 'user', text: q, time: formatTimeClock(new Date().toISOString()) },
    ]);

    try {
      const res = await fetch('/api/ai/passenger-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trainNumber: forecast.train.trainNumber, question: q }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Passenger assistant unavailable.');
      }
      setAssistantHistory((prev) => [
        ...prev,
        { role: 'assistant', text: data.answer, time: formatTimeClock(data.generatedAt) },
      ]);
    } catch (err) {
      setAssistantHistory((prev) => [
        ...prev,
        {
          role: 'error',
          text: err instanceof Error ? err.message : 'Unable to reach Gemini Passenger Assistant.',
          time: formatTimeClock(new Date().toISOString()),
        },
      ]);
    } finally {
      setAskingAi(false);
    }
  };

  if (loading && !forecast) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-32 rounded-xl bg-[#0F172A] border border-slate-800" />
        <div className="h-80 rounded-xl bg-[#0F172A] border border-slate-800" />
      </div>
    );
  }

  if (!forecast) {
    return (
      <div className="rounded-xl bg-[#0F172A] border border-slate-800 p-8 text-center text-sm text-slate-400">
        Select a train from the top switcher or Train Search to compute its dynamic ETA forecast.
      </div>
    );
  }

  const { train, nextStation, algorithms, featureContributions } = forecast;
  const sev = getSeverityMeta(forecast.severity);
  const isCancelled = train.operationalStatus === 'Cancelled';

  const algoChartData = algorithms.map((a) => ({
    name: a.model,
    delay: a.predictedDelayMin,
    isEnsemble: a.model === 'Ensemble',
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-mono font-semibold text-sky-400">{train.trainNumber}</span>
            <span aria-hidden="true">·</span>
            <span>{train.category}</span>
            <span aria-hidden="true">·</span>
            <span>{train.dataSource}</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white mt-1">
            Dynamic ETA Prediction — {train.trainName}
          </h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleStepForward}
            disabled={simulating || isCancelled}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white rounded-lg transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            {simulating ? 'Updating...' : 'Simulate Movement Step'}
          </button>
          <button
            onClick={() => onNavigate('schedule')}
            className="px-3.5 py-2 text-xs font-medium bg-[#0F172A] hover:bg-slate-800 border border-slate-800 text-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            Station ETA Table
          </button>
        </div>
      </div>

      {/* Primary ETA Forecast Telemetry Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4">
          <div className="text-xs text-slate-400">Scheduled ETA</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-200 mt-2">
            {forecast.scheduledNextEta}
          </div>
          <div className="text-[11px] text-slate-500 mt-1.5 truncate">
            Next: {nextStation?.stationCode ?? train.destinationCode} ({nextStation?.stationName ?? train.destinationName})
          </div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-sky-500/40 p-4">
          <div className="text-xs text-sky-400 font-medium">AI-Predicted ETA</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-white mt-2">
            {forecast.predictedNextEta}
          </div>
          <div className="text-[11px] text-slate-400 mt-1.5">Ensemble ML forecast</div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4">
          <div className="text-xs text-slate-400">Expected Delay</div>
          <div className={`text-2xl font-semibold font-mono tabular-nums mt-2 ${sev.textClass}`}>
            {formatDelayMinutes(forecast.expectedDelayMin, isCancelled)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1.5">{sev.label}</div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4">
          <div className="text-xs text-slate-400">Current Speed</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-white mt-2">
            {train.currentSpeedKmh} <span className="text-xs font-normal text-slate-500">km/h</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1.5 font-mono tabular-nums">
            Avg {train.averageSpeedKmh} · Max {train.maxPermissibleSpeedKmh}
          </div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4">
          <div className="text-xs text-slate-400">Distance Remaining</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-white mt-2">
            {forecast.remainingDistanceKm} <span className="text-xs font-normal text-slate-500">km</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1.5 font-mono tabular-nums">
            {forecast.distanceToNextStationKm} km to {nextStation?.stationCode ?? 'Terminus'}
          </div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4">
          <div className="text-xs text-slate-400">Validated Confidence</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-white mt-2">
            {forecast.confidencePercent !== null ? `${forecast.confidencePercent}%` : 'N/A'}
          </div>
          <div className="text-[11px] text-slate-500 mt-1.5 font-mono tabular-nums">
            Updated {formatTimeClock(forecast.lastUpdated)}
          </div>
        </div>
      </div>

      {/* Validation Basis Line */}
      <div className="text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2 px-1">
        <span>Validation Basis: {forecast.confidenceBasis}</span>
        <span>Expected recovery across remaining corridor: <strong className="text-emerald-400 font-mono">{forecast.expectedRecoveryMin} min</strong></span>
      </div>

      {/* Two-Column Main Workspace: ML Ensemble & Feature Attribution | Interactive Simulator + Gemini Assistant */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 7 Columns: ML Algorithm Breakdown + Feature Contributions */}
        <div className="xl:col-span-7 space-y-6">
          <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-white">Multi-Algorithm ETA Regression Comparison</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Predicted delay at {nextStation?.stationName ?? train.destinationName} (minutes)
                </p>
              </div>
              <span className="text-[11px] font-mono text-slate-400">Weighted Ensemble</span>
            </div>

            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={algoChartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis
                    dataKey="name"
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
                    cursor={{ fill: 'rgba(148,163,184,0.07)' }}
                    contentStyle={{
                      backgroundColor: '#080D18',
                      border: '1px solid #1E293B',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#F8FAFC',
                    }}
                  />
                  <Bar dataKey="delay" name="Predicted Delay (min)" radius={[4, 4, 0, 0]} barSize={36}>
                    {algoChartData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={entry.isEnsemble ? '#38BDF8' : '#334155'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-5 overflow-x-auto border-t border-slate-800/80 pt-4">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-[11px] text-slate-400 border-b border-slate-800/70">
                    <th className="pb-2 font-medium">Algorithm</th>
                    <th className="pb-2 text-right font-medium">Weight</th>
                    <th className="pb-2 text-right font-medium">Predicted Delay</th>
                    <th className="pb-2 text-right font-medium">Val MAE</th>
                    <th className="pb-2 text-right font-medium">Val RMSE</th>
                    <th className="pb-2 text-right font-medium">R²</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                  {algorithms.map((alg) => (
                    <tr
                      key={alg.model}
                      className={alg.model === 'Ensemble' ? 'text-white font-semibold' : 'text-slate-300'}
                    >
                      <td className="py-2.5 font-sans">{alg.model}</td>
                      <td className="py-2.5 text-right text-slate-400">
                        {Math.round(alg.weight * 100)}%
                      </td>
                      <td className="py-2.5 text-right text-sky-400">+{alg.predictedDelayMin} min</td>
                      <td className="py-2.5 text-right">{alg.validationMae}m</td>
                      <td className="py-2.5 text-right">{alg.validationRmse}m</td>
                      <td className="py-2.5 text-right text-emerald-400">{alg.validationR2}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Feature Contribution Breakdown */}
          <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5">
            <h2 className="text-sm font-semibold text-white">Model Input Factor Attribution</h2>
            <p className="text-xs text-slate-400 mt-0.5 mb-4">
              Contribution of live speed, previous station delay, corridor congestion, and atmospheric sensitivity
            </p>
            <div className="divide-y divide-slate-800/70">
              {featureContributions.map((fc) => (
                <div key={fc.feature} className="py-3 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <div className="font-medium text-slate-100">{fc.feature}</div>
                    <div className="text-slate-500 mt-0.5">{fc.detail}</div>
                  </div>
                  <div
                    className={`font-mono font-semibold tabular-nums shrink-0 ${
                      fc.direction === 'delay'
                        ? 'text-orange-400'
                        : fc.direction === 'recovery'
                          ? 'text-emerald-400'
                          : 'text-slate-400'
                    }`}
                  >
                    {fc.impactMin > 0 ? `+${fc.impactMin}` : fc.impactMin} min
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right 5 Columns: Live Telemetry Simulator + Gemini Passenger Assistant */}
        <div className="xl:col-span-5 space-y-6">
          {/* Interactive Dynamic Recalculation Simulator */}
          <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-sky-400" />
                  Dynamic Scenario Simulator
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Modify live telemetry inputs to recompute ML ETA predictions immediately
                </p>
              </div>
            </div>

            <div className="space-y-4 pt-1">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">Current Train Speed</span>
                  <span className="font-mono text-sky-400 tabular-nums">{speedInput} km/h</span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={train.maxPermissibleSpeedKmh}
                  value={speedInput}
                  disabled={isCancelled}
                  onChange={(e) => setSpeedInput(Number(e.target.value))}
                  className="w-full accent-sky-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">Corridor Traffic Congestion</span>
                  <span className="font-mono text-orange-400 tabular-nums">{congestionInput}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={98}
                  value={congestionInput}
                  disabled={isCancelled}
                  onChange={(e) => setCongestionInput(Number(e.target.value))}
                  className="w-full accent-sky-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">Previous Station Carryover Delay</span>
                  <span className="font-mono text-slate-100 tabular-nums">{delayInput} min</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={180}
                  value={delayInput}
                  disabled={isCancelled}
                  onChange={(e) => setDelayInput(Number(e.target.value))}
                  className="w-full accent-sky-500 cursor-pointer"
                />
              </div>
            </div>

            <button
              onClick={handleApplySimulation}
              disabled={simulating || isCancelled}
              className="w-full py-2.5 px-4 text-xs font-medium bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white rounded-lg transition-colors"
            >
              {simulating ? 'Recalculating ML Models...' : 'Recalculate Dynamic ETA'}
            </button>
          </section>

          {/* Gemini Natural-Language Passenger Assistant */}
          <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 flex flex-col">
            <div>
              <h2 className="text-sm font-semibold text-white">Gemini Passenger ETA Assistant</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Ask about predicted arrival times, delay recovery, or verified platform allocations for {train.trainNumber}
              </p>
            </div>

            <div className="flex flex-wrap gap-2 mt-3">
              {[
                'Will this train recover time before its destination?',
                'What is the verified platform and ETA at the next stop?',
                'Summarize the main delay outlook in plain language.',
              ].map((promptText) => (
                <button
                  key={promptText}
                  type="button"
                  disabled={askingAi}
                  onClick={(e) => handleAskPassengerAi(e, promptText)}
                  className="text-left text-[11px] text-slate-300 hover:text-white bg-[#080D18] hover:bg-slate-800 border border-slate-800 px-2.5 py-1.5 rounded-md transition-colors"
                >
                  {promptText}
                </button>
              ))}
            </div>

            <div className="mt-4 space-y-3 max-h-64 overflow-y-auto pr-1">
              {assistantHistory.length === 0 ? (
                <div className="text-xs text-slate-500 py-4 border-t border-slate-800/70">
                  Submit a question below or pick a quick prompt to query live train forecasts via Gemini.
                </div>
              ) : (
                assistantHistory.map((item, idx) => (
                  <div
                    key={idx}
                    className={`text-xs p-3 rounded-lg border ${
                      item.role === 'user'
                        ? 'bg-slate-800/60 border-slate-700 text-slate-100'
                        : item.role === 'error'
                          ? 'bg-red-950/40 border-red-900/70 text-red-300'
                          : 'bg-[#080D18] border-slate-800 text-slate-200 leading-relaxed'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1">
                      <span>{item.role === 'user' ? 'Passenger Query' : item.role === 'error' ? 'Service Notice' : 'RailETA AI Assistant'}</span>
                      <span className="font-mono tabular-nums">{item.time}</span>
                    </div>
                    <p className="whitespace-pre-line">{item.text}</p>
                  </div>
                ))
              )}
              {askingAi && (
                <div className="text-xs text-sky-400 animate-pulse py-2">
                  Analyzing train schedule and ML forecast...
                </div>
              )}
            </div>

            <form onSubmit={handleAskPassengerAi} className="mt-4 flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={`Ask about ${train.trainNumber} arrival or delay...`}
                className="flex-1 px-3 py-2 text-xs bg-[#080D18] border border-slate-800 focus:border-sky-500 rounded-lg text-white placeholder:text-slate-500 outline-none"
              />
              <button
                type="submit"
                disabled={askingAi || !question.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white rounded-lg transition-colors shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                Ask
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
