import { Download, Plus, Trash2, Upload } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import {
  ModelValidationSummary,
  PredictionHistoryEntry,
  Station,
  TrainCategory,
  TrainOperationalStatus,
  TrainRecord,
} from '../types/railway.ts';
import { formatTimeClock } from '../utils/formatters.ts';

interface AdminPanelViewProps {
  onDataMutated: () => void;
}

const SAMPLE_CSV = `trainNumber,date,month,routeName,stationCode,prevDelayMin,speedRatio,distanceRemainingKm,stoppageMin,congestionIndex,weatherSeverity,hourOfDay,actualDelayMin
12952,2026-12-01,Dec,NDLS-MMCT,KOTA,18,0.96,260,10,0.45,0.22,21,21
12302,2026-12-02,Dec,NDLS-HWH,PRYJ,42,0.84,194,5,0.72,0.55,23,54
22436,2026-12-02,Dec,NDLS-BSB,CNB,2,1.08,194,2,0.20,0.15,10,1
12810,2026-12-03,Dec,HWH-CSMT,BSP,60,0.82,412,15,0.78,0.35,7,71
12007,2026-12-03,Dec,MAS-MYS,KPD,6,1.01,232,2,0.32,0.12,8,7`;

export default function AdminPanelView({ onDataMutated }: AdminPanelViewProps) {
  const [activeTab, setActiveTab] = useState<'trains' | 'stations' | 'upload' | 'models' | 'reports'>('trains');

  const [trains, setTrains] = useState<TrainRecord[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [models, setModels] = useState<ModelValidationSummary[]>([]);
  const [history, setHistory] = useState<PredictionHistoryEntry[]>([]);
  const [totalSamples, setTotalSamples] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Add Train Form
  const [newTrainNum, setNewTrainNum] = useState('');
  const [newTrainName, setNewTrainName] = useState('');
  const [newCategory, setNewCategory] = useState<TrainCategory>('Superfast Express');
  const [newSource, setNewSource] = useState('NDLS');
  const [newDest, setNewDest] = useState('MMCT');
  const [newDep, setNewDep] = useState('08:15');
  const [newArr, setNewArr] = useState('22:45');
  const [newAvgSpeed, setNewAvgSpeed] = useState(92);
  const [newDelay, setNewDelay] = useState(10);

  // Add Station Form
  const [stCode, setStCode] = useState('');
  const [stName, setStName] = useState('');
  const [stState, setStState] = useState('');
  const [stZone, setStZone] = useState('WR');
  const [stLat, setStLat] = useState('23.0225');
  const [stLng, setStLng] = useState('72.5714');
  const [stPlatforms, setStPlatforms] = useState(6);

  // Historical Upload Form
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [uploading, setUploading] = useState(false);

  const loadAdminData = async () => {
    const [tRes, sRes, mRes] = await Promise.all([
      fetch('/api/trains').then((r) => r.json()),
      fetch('/api/admin/stations').then((r) => r.json()),
      fetch('/api/admin/model-metrics').then((r) => r.json()),
    ]);
    setTrains((tRes.trains ?? []) as TrainRecord[]);
    setStations((sRes.stations ?? []) as Station[]);
    setModels((mRes.models ?? []) as ModelValidationSummary[]);
    setHistory((mRes.predictionHistory ?? []) as PredictionHistoryEntry[]);
    setTotalSamples(Number(mRes.totalHistoricalSamples ?? 0));
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const flashSuccess = (msg: string) => {
    setErrorMessage(null);
    setStatusMessage(msg);
  };

  const flashError = (msg: string) => {
    setStatusMessage(null);
    setErrorMessage(msg);
  };

  const handleAddTrain = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/trains', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        trainNumber: newTrainNum.trim(),
        trainName: newTrainName.trim(),
        category: newCategory,
        sourceCode: newSource,
        destinationCode: newDest,
        scheduledDeparture: newDep,
        scheduledArrival: newArr,
        averageSpeedKmh: Number(newAvgSpeed),
        currentDelayMin: Number(newDelay),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      flashError(data.error || 'Could not create train.');
      return;
    }
    setNewTrainNum('');
    setNewTrainName('');
    flashSuccess(`Added train ${data.trainNumber} ${data.trainName} to monitored fleet.`);
    await loadAdminData();
    onDataMutated();
  };

  const handleUpdateStatus = async (trainNumber: string, operationalStatus: TrainOperationalStatus) => {
    const res = await fetch(`/api/admin/trains/${encodeURIComponent(trainNumber)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operationalStatus }),
    });
    if (res.ok) {
      flashSuccess(`Updated train ${trainNumber} operational status to ${operationalStatus}.`);
      await loadAdminData();
      onDataMutated();
    }
  };

  const handleDeleteTrain = async (trainNumber: string) => {
    const res = await fetch(`/api/admin/trains/${encodeURIComponent(trainNumber)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      flashSuccess(`Removed train ${trainNumber} from fleet monitoring.`);
      await loadAdminData();
      onDataMutated();
    }
  };

  const handleAddStation = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/stations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: stCode.trim(),
        name: stName.trim(),
        state: stState.trim() || 'India',
        zone: stZone.trim() || 'IR',
        lat: Number(stLat),
        lng: Number(stLng),
        platforms: Number(stPlatforms),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      flashError(data.error || 'Could not add station.');
      return;
    }
    setStCode('');
    setStName('');
    setStState('');
    flashSuccess(`Added station ${data.code} (${data.name}) to railway master directory.`);
    await loadAdminData();
  };

  const handleUploadHistory = async (e: FormEvent) => {
    e.preventDefault();
    setUploading(true);
    setErrorMessage(null);
    try {
      const trimmed = csvText.trim();
      let records: Array<Record<string, unknown>> = [];

      if (trimmed.startsWith('[')) {
        records = JSON.parse(trimmed);
      } else {
        const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
        if (lines.length < 2) {
          throw new Error('Provide CSV with header row plus at least one data row, or a JSON array.');
        }
        const headers = lines[0].split(',').map((h) => h.trim());
        records = lines.slice(1).map((line) => {
          const vals = line.split(',').map((v) => v.trim());
          const obj: Record<string, unknown> = {};
          headers.forEach((h, idx) => {
            const raw = vals[idx];
            const num = Number(raw);
            obj[h] = raw !== '' && !Number.isNaN(num) && !['trainNumber', 'date', 'month', 'routeName', 'stationCode'].includes(h)
              ? num
              : raw;
          });
          return obj;
        });
      }

      const res = await fetch('/api/admin/upload-history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');

      flashSuccess(
        `Ingested ${data.ingestedCount} historical runs (total dataset: ${data.totalDatasetSize}) and retrained all 4 ML models.`
      );
      await loadAdminData();
      onDataMutated();
    } catch (err) {
      flashError(err instanceof Error ? err.message : 'Failed to parse historical dataset.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Railway Operations Admin Console
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Manage coaching trains, stations, historical dataset ingestion, ML model validation, and operational reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0F172A] border border-slate-800 rounded-lg self-start">
          {(
            [
              { id: 'trains', label: 'Trains & Routes' },
              { id: 'stations', label: 'Stations' },
              { id: 'upload', label: 'Data Upload' },
              { id: 'models', label: 'Models & History' },
              { id: 'reports', label: 'Reports' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === t.id ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {statusMessage && (
        <div className="px-4 py-3 rounded-lg bg-emerald-950/50 border border-emerald-800/70 text-xs text-emerald-300">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="px-4 py-3 rounded-lg bg-red-950/50 border border-red-800/70 text-xs text-red-300">
          {errorMessage}
        </div>
      )}

      {/* TAB 1: Trains & Route Management */}
      {activeTab === 'trains' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <section className="xl:col-span-7 rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Monitored Coaching Fleet ({trains.length})</h2>
              <span className="text-xs text-slate-400">Live status override</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800/80 text-[11px] text-slate-400 bg-[#0B1221]">
                    <th className="py-3 px-4">Train</th>
                    <th className="py-3 px-3">Route</th>
                    <th className="py-3 px-3">Operational Status</th>
                    <th className="py-3 px-4 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {trains.map((t) => (
                    <tr key={t.trainNumber} className="hover:bg-slate-800/35">
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-sky-400">{t.trainNumber}</div>
                        <div className="text-slate-200 truncate max-w-[180px]">{t.trainName}</div>
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-300">
                        {t.sourceCode} → {t.destinationCode}
                        <div className="text-[11px] text-slate-500">{t.totalDistanceKm} km</div>
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={t.operationalStatus}
                          onChange={(e) =>
                            handleUpdateStatus(t.trainNumber, e.target.value as TrainOperationalStatus)
                          }
                          className="px-2.5 py-1 text-xs bg-[#080D18] border border-slate-800 rounded-md text-slate-100 outline-none"
                        >
                          {(['On Time', 'Running', 'Delayed', 'Rescheduled', 'Cancelled', 'Arrived'] as const).map(
                            (st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            )
                          )}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleDeleteTrain(t.trainNumber)}
                          className="p-1.5 text-slate-500 hover:text-red-400 transition-colors"
                          aria-label={`Delete train ${t.trainNumber}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="xl:col-span-5 rounded-xl bg-[#0F172A] border border-slate-800/90 p-5">
            <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
              <Plus className="w-4 h-4 text-sky-400" />
              Register New Coaching Train
            </h2>
            <form onSubmit={handleAddTrain} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Train Number</label>
                  <input
                    required
                    value={newTrainNum}
                    onChange={(e) => setNewTrainNum(e.target.value)}
                    placeholder="e.g. 22691"
                    className="w-full px-3 py-2 font-mono bg-[#080D18] border border-slate-800 rounded-lg text-white outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as TrainCategory)}
                    className="w-full px-3 py-2 bg-[#080D18] border border-slate-800 rounded-lg text-white outline-none"
                  >
                    {(['Rajdhani Express', 'Shatabdi Express', 'Vande Bharat Express', 'Duronto Express', 'Superfast Express', 'Mail Express'] as const).map(
                      (c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Train Name</label>
                <input
                  required
                  value={newTrainName}
                  onChange={(e) => setNewTrainName(e.target.value)}
                  placeholder="e.g. Bengaluru Rajdhani Express"
                  className="w-full px-3 py-2 bg-[#080D18] border border-slate-800 rounded-lg text-white outline-none focus:border-sky-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Origin Station</label>
                  <select
                    value={newSource}
                    onChange={(e) => setNewSource(e.target.value)}
                    className="w-full px-3 py-2 bg-[#080D18] border border-slate-800 rounded-lg text-white outline-none"
                  >
                    {stations.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.code} — {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Destination Station</label>
                  <select
                    value={newDest}
                    onChange={(e) => setNewDest(e.target.value)}
                    className="w-full px-3 py-2 bg-[#080D18] border border-slate-800 rounded-lg text-white outline-none"
                  >
                    {stations.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.code} — {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Scheduled Departure</label>
                  <input
                    value={newDep}
                    onChange={(e) => setNewDep(e.target.value)}
                    className="w-full px-3 py-2 font-mono bg-[#080D18] border border-slate-800 rounded-lg text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Scheduled Arrival</label>
                  <input
                    value={newArr}
                    onChange={(e) => setNewArr(e.target.value)}
                    className="w-full px-3 py-2 font-mono bg-[#080D18] border border-slate-800 rounded-lg text-white outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Avg Speed (km/h)</label>
                  <input
                    type="number"
                    min={50}
                    max={150}
                    value={newAvgSpeed}
                    onChange={(e) => setNewAvgSpeed(Number(e.target.value))}
                    className="w-full px-3 py-2 font-mono bg-[#080D18] border border-slate-800 rounded-lg text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Initial Delay (min)</label>
                  <input
                    type="number"
                    min={0}
                    max={240}
                    value={newDelay}
                    onChange={(e) => setNewDelay(Number(e.target.value))}
                    className="w-full px-3 py-2 font-mono bg-[#080D18] border border-slate-800 rounded-lg text-white outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 font-medium bg-sky-600 hover:bg-sky-500 text-white rounded-lg transition-colors"
              >
                Add Coaching Train
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB 2: Station Management */}
      {activeTab === 'stations' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <section className="xl:col-span-8 rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Railway Stations Directory ({stations.length})</h2>
              <span className="text-xs text-slate-400">Geospatial reference nodes</span>
            </div>
            <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#0B1221]">
                  <tr className="border-b border-slate-800/80 text-[11px] text-slate-400">
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-3">Station Name</th>
                    <th className="py-3 px-3">Zone / State</th>
                    <th className="py-3 px-3 text-right">Coordinates</th>
                    <th className="py-3 px-4 text-right">Platforms</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {stations.map((s) => (
                    <tr key={s.code} className="hover:bg-slate-800/35">
                      <td className="py-2.5 px-4 font-mono font-semibold text-sky-400">{s.code}</td>
                      <td className="py-2.5 px-3 text-slate-100">{s.name}</td>
                      <td className="py-2.5 px-3 text-slate-400">{s.zone} · {s.state}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-400 tabular-nums">
                        {s.lat.toFixed(3)}, {s.lng.toFixed(3)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-200 tabular-nums">
                        {s.platforms}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="xl:col-span-4 rounded-xl bg-[#0F172A] border border-slate-800/90 p-5">
            <h2 className="text-sm font-semibold text-white mb-4">Add Railway Station</h2>
            <form onSubmit={handleAddStation} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Station Code</label>
                  <input
                    required
                    value={stCode}
                    onChange={(e) => setStCode(e.target.value)}
                    placeholder="e.g. JBP"
                    className="w-full px-3 py-2 font-mono uppercase bg-[#080D18] border border-slate-800 rounded-lg text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Zone</label>
                  <input
                    value={stZone}
                    onChange={(e) => setStZone(e.target.value)}
                    placeholder="WCR"
                    className="w-full px-3 py-2 font-mono uppercase bg-[#080D18] border border-slate-800 rounded-lg text-white outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Station Name</label>
                <input
                  required
                  value={stName}
                  onChange={(e) => setStName(e.target.value)}
                  placeholder="e.g. Jabalpur Junction"
                  className="w-full px-3 py-2 bg-[#080D18] border border-slate-800 rounded-lg text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">State</label>
                <input
                  value={stState}
                  onChange={(e) => setStState(e.target.value)}
                  placeholder="Madhya Pradesh"
                  className="w-full px-3 py-2 bg-[#080D18] border border-slate-800 rounded-lg text-white outline-none"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-slate-400 mb-1">Lat</label>
                  <input
                    required
                    value={stLat}
                    onChange={(e) => setStLat(e.target.value)}
                    className="w-full px-2.5 py-2 font-mono bg-[#080D18] border border-slate-800 rounded-lg text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Lng</label>
                  <input
                    required
                    value={stLng}
                    onChange={(e) => setStLng(e.target.value)}
                    className="w-full px-2.5 py-2 font-mono bg-[#080D18] border border-slate-800 rounded-lg text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">PFs</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={stPlatforms}
                    onChange={(e) => setStPlatforms(Number(e.target.value))}
                    className="w-full px-2.5 py-2 font-mono bg-[#080D18] border border-slate-800 rounded-lg text-white outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 px-4 font-medium bg-sky-600 hover:bg-sky-500 text-white rounded-lg transition-colors"
              >
                Save Station
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB 3: Historical Data Upload & Live ML Retraining */}
      {activeTab === 'upload' && (
        <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Historical Dataset Ingestion & Model Retraining</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Paste CSV or JSON historical station-running records to immediately retrain Random Forest, XGBoost, Gradient Boosting, and Time-Series AR(1) models.
              </p>
            </div>
            <span className="text-xs font-mono text-sky-400 tabular-nums shrink-0">
              Current Dataset: {totalSamples} runs
            </span>
          </div>

          <form onSubmit={handleUploadHistory} className="space-y-4">
            <textarea
              rows={9}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full p-4 text-xs font-mono bg-[#080D18] border border-slate-800 focus:border-sky-500 rounded-lg text-slate-200 outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setCsvText(SAMPLE_CSV)}
                className="text-xs text-sky-400 hover:text-sky-300"
              >
                Load Sample Coaching Train Batch
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white rounded-lg transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                {uploading ? 'Ingesting & Retraining...' : 'Upload Batch & Retrain ML Models'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* TAB 4: Model Performance & Prediction Audit History */}
      {activeTab === 'models' && (
        <div className="space-y-6">
          <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">ML Model Performance Monitoring</h2>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {totalSamples} historical training/validation samples
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800/80 text-[11px] text-slate-400 bg-[#0B1221]">
                    <th className="py-3 px-4">Algorithm</th>
                    <th className="py-3 px-3 text-right">MAE (min)</th>
                    <th className="py-3 px-3 text-right">RMSE (min)</th>
                    <th className="py-3 px-3 text-right">R² Score</th>
                    <th className="py-3 px-3 text-right">Within ±5 min</th>
                    <th className="py-3 px-3 text-right">Train / Val Split</th>
                    <th className="py-3 px-4 text-right">Last Trained</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                  {models.map((m) => (
                    <tr key={m.model} className={m.model === 'Ensemble' ? 'text-white font-semibold bg-sky-500/5' : 'text-slate-300'}>
                      <td className="py-3 px-4 font-sans">{m.model}</td>
                      <td className="py-3 px-3 text-right">{m.mae}</td>
                      <td className="py-3 px-3 text-right">{m.rmse}</td>
                      <td className="py-3 px-3 text-right text-emerald-400">{m.r2}</td>
                      <td className="py-3 px-3 text-right text-sky-400">{m.within5MinAccuracy}%</td>
                      <td className="py-3 px-3 text-right text-slate-400">
                        {m.trainingSamples} / {m.validationSamples}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-400">{formatTimeClock(m.lastTrainedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800/80">
              <h2 className="text-sm font-semibold text-white">Recent Dynamic ETA Prediction History</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800/80 text-[11px] text-slate-400 bg-[#0B1221]">
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-3">Train</th>
                    <th className="py-3 px-3">Next Stop</th>
                    <th className="py-3 px-3 text-right">Sched / Pred ETA</th>
                    <th className="py-3 px-3 text-right">Expected Delay</th>
                    <th className="py-3 px-4 text-right">Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                  {history.slice(0, 15).map((h) => (
                    <tr key={h.id} className="hover:bg-slate-800/35">
                      <td className="py-2.5 px-4 text-slate-400">{formatTimeClock(h.timestamp)}</td>
                      <td className="py-2.5 px-3">
                        <span className="text-sky-400 font-semibold mr-2">{h.trainNumber}</span>
                        <span className="font-sans text-slate-200">{h.trainName}</span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{h.nextStationCode}</td>
                      <td className="py-2.5 px-3 text-right text-slate-200">
                        {h.scheduledEta} → <strong className="text-white">{h.predictedEta}</strong>
                      </td>
                      <td className="py-2.5 px-3 text-right text-orange-400">+{h.expectedDelayMin}m</td>
                      <td className="py-2.5 px-4 text-right text-emerald-400">
                        {h.confidencePercent > 0 ? `${h.confidencePercent}%` : 'N/A'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: Report Generation */}
      {activeTab === 'reports' && (
        <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-6 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-white">Operational ETA & Punctuality Reports</h2>
            <p className="text-xs text-slate-400 mt-1">
              Export current coaching train forecasts, validation metrics, and route status snapshots directly from the server.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 rounded-xl bg-[#080D18] border border-slate-800 flex flex-col justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-white">Fleet Forecast Spreadsheet (CSV)</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Tabular export of all monitored trains, next station ETAs, expected delays, speeds, and validation confidence.
                </p>
              </div>
              <a
                href="/api/admin/report?format=csv"
                download="raileta-operational-report.csv"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white rounded-lg transition-colors self-start"
              >
                <Download className="w-3.5 h-3.5" />
                Download CSV Report
              </a>
            </div>

            <div className="p-5 rounded-xl bg-[#080D18] border border-slate-800 flex flex-col justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-white">Full Telemetry & Model Audit (JSON)</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Structured export combining live simulated fleet forecasts with current ML model MAE, RMSE, and R² validation scores.
                </p>
              </div>
              <a
                href="/api/admin/report?format=json"
                download="raileta-operational-report.json"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-colors self-start"
              >
                <Download className="w-3.5 h-3.5" />
                Download JSON Audit
              </a>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
