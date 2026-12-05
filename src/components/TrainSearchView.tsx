import { ArrowRight, Calendar, MapPin, Search, X } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Station, TrainRecord } from '../types/railway.ts';
import { formatDelayMinutes } from '../utils/formatters.ts';

interface TrainSearchViewProps {
  selectedTrainNumber: string;
  onSelectTrain: (trainNumber: string, targetTab?: string) => void;
}

export default function TrainSearchView({
  selectedTrainNumber,
  onSelectTrain,
}: TrainSearchViewProps) {
  const [allTrains, setAllTrains] = useState<TrainRecord[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [results, setResults] = useState<TrainRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState('');
  const [source, setSource] = useState('');
  const [destination, setDestination] = useState('');
  const [journeyDate, setJourneyDate] = useState(new Date().toISOString().slice(0, 10));
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [inspectedTrain, setInspectedTrain] = useState<TrainRecord | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/trains').then((r) => r.json()),
      fetch('/api/admin/stations').then((r) => r.json()),
    ])
      .then(([trainRes, stRes]) => {
        const list = (trainRes.trains ?? []) as TrainRecord[];
        setAllTrains(list);
        setResults(list);
        setStations((stRes.stations ?? []) as Station[]);
        const current = list.find((t) => t.trainNumber === selectedTrainNumber) ?? list[0] ?? null;
        setInspectedTrain(current);
      })
      .finally(() => setLoading(false));
  }, [selectedTrainNumber]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return allTrains
      .filter(
        (t) =>
          t.trainNumber.toLowerCase().includes(q) ||
          t.trainName.toLowerCase().includes(q) ||
          t.sourceCode.toLowerCase().includes(q) ||
          t.destinationCode.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [allTrains, query]);

  const runSearch = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    setValidationError(null);

    if (
      source.trim() &&
      destination.trim() &&
      source.trim().toLowerCase() === destination.trim().toLowerCase()
    ) {
      setValidationError('Source station and destination station cannot be the same.');
      return;
    }

    if (!journeyDate) {
      setValidationError('Please select a valid journey date.');
      return;
    }

    setLoading(true);
    setShowSuggestions(false);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (source.trim()) params.set('source', source.trim());
      if (destination.trim()) params.set('destination', destination.trim());
      const res = await fetch(`/api/trains?${params.toString()}`);
      const data = await res.json();
      const found = (data.trains ?? []) as TrainRecord[];
      setResults(found);
      if (found.length > 0) {
        setInspectedTrain(found[0]);
      } else {
        setInspectedTrain(null);
      }
    } finally {
      setLoading(false);
    }
  };

  const resetSearch = () => {
    setQuery('');
    setSource('');
    setDestination('');
    setValidationError(null);
    setResults(allTrains);
    setInspectedTrain(allTrains[0] ?? null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Train Search & Service Lookup</h1>
        <p className="text-xs text-slate-400 mt-1">
          Search monitored coaching trains by train number, name, origin, destination, or journey date.
        </p>
      </div>

      {/* Multi-field Search Form */}
      <form
        onSubmit={runSearch}
        className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4">
          {/* Train Number or Name with Autocomplete */}
          <div className="xl:col-span-4 relative">
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Train Number or Name
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder="e.g. 12952, Rajdhani, Vande Bharat"
                className="w-full pl-9 pr-8 py-2.5 text-sm bg-[#080D18] border border-slate-800 focus:border-sky-500 rounded-lg text-white placeholder:text-slate-500 outline-none transition-colors"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  aria-label="Clear search text"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute z-20 mt-1.5 w-full rounded-lg bg-[#0B1221] border border-slate-700 shadow-xl overflow-hidden">
                {suggestions.map((s) => (
                  <button
                    key={s.trainNumber}
                    type="button"
                    onMouseDown={() => {
                      setQuery(s.trainNumber);
                      setInspectedTrain(s);
                      setResults([s]);
                      setShowSuggestions(false);
                    }}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-slate-800 transition-colors flex items-center justify-between text-xs border-b border-slate-800/70 last:border-b-0"
                  >
                    <div>
                      <span className="font-mono font-semibold text-sky-400 mr-2">{s.trainNumber}</span>
                      <span className="text-slate-100">{s.trainName}</span>
                    </div>
                    <span className="font-mono text-slate-500">{s.sourceCode}→{s.destinationCode}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Source Station */}
          <div className="xl:col-span-3">
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Source Station
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                list="station-options"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="NDLS, MAS, HWH..."
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#080D18] border border-slate-800 focus:border-sky-500 rounded-lg text-white placeholder:text-slate-500 outline-none transition-colors"
              />
            </div>
          </div>

          {/* Destination Station */}
          <div className="xl:col-span-3">
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Destination Station
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                list="station-options"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="MMCT, HWH, BSB..."
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#080D18] border border-slate-800 focus:border-sky-500 rounded-lg text-white placeholder:text-slate-500 outline-none transition-colors"
              />
            </div>
          </div>

          {/* Journey Date */}
          <div className="xl:col-span-2">
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Journey Date
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={journeyDate}
                onChange={(e) => setJourneyDate(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-[#080D18] border border-slate-800 focus:border-sky-500 rounded-lg text-white outline-none transition-colors"
              />
            </div>
          </div>
        </div>

        <datalist id="station-options">
          {stations.map((st) => (
            <option key={st.code} value={st.code}>
              {st.name} ({st.code})
            </option>
          ))}
        </datalist>

        {validationError && (
          <p className="text-xs text-red-400 font-medium">{validationError}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>Quick lookup:</span>
            {['12952', '12302', '22436', '12007', '12810'].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => {
                  const found = allTrains.find((t) => t.trainNumber === num);
                  setQuery(num);
                  if (found) {
                    setResults([found]);
                    setInspectedTrain(found);
                  }
                }}
                className="font-mono text-sky-400 hover:text-sky-300 underline underline-offset-4 transition-colors"
              >
                {num}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetSearch}
              className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800/70 hover:bg-slate-800 rounded-lg transition-colors"
            >
              Reset
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors"
            >
              Search Trains
            </button>
          </div>
        </div>
      </form>

      {/* Split Layout: Matching Results List + Detailed Train Profile */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Matching Services */}
        <div className="xl:col-span-5 rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Matching Coaching Services</h2>
            <span className="text-xs font-mono text-slate-400 tabular-nums">{results.length} found</span>
          </div>

          {loading ? (
            <div className="p-6 text-xs text-slate-400">Searching railway schedules...</div>
          ) : results.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-300">No coaching trains matched your query.</p>
              <p className="text-xs text-slate-500 mt-1">Try searching by station code (NDLS, MMCT, HWH, MAS) or reset filters.</p>
              <button
                onClick={resetSearch}
                className="mt-4 px-4 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white rounded-lg"
              >
                Show All Monitored Trains
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {results.map((t) => {
                const active = inspectedTrain?.trainNumber === t.trainNumber;
                const isCancelled = t.operationalStatus === 'Cancelled';
                return (
                  <button
                    key={t.trainNumber}
                    onClick={() => setInspectedTrain(t)}
                    className={`w-full text-left px-5 py-3.5 transition-colors flex items-center justify-between gap-3 ${
                      active ? 'bg-sky-500/12' : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-sky-400">{t.trainNumber}</span>
                        <span className="font-medium text-white truncate">{t.trainName}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1.5">
                        <span className="font-mono">{t.sourceCode} → {t.destinationCode}</span>
                        <span aria-hidden="true">·</span>
                        <span>{t.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{t.totalDistanceKm} km</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-xs font-mono font-semibold tabular-nums ${
                          isCancelled
                            ? 'text-red-400'
                            : t.currentDelayMin <= 2
                              ? 'text-emerald-400'
                              : t.currentDelayMin <= 15
                                ? 'text-yellow-400'
                                : t.currentDelayMin <= 45
                                  ? 'text-orange-400'
                                  : 'text-red-400'
                        }`}
                      >
                        {formatDelayMinutes(t.currentDelayMin, isCancelled)}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                        {t.scheduledDeparture}–{t.scheduledArrival}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Train Specification Sheet */}
        <div className="xl:col-span-7 rounded-xl bg-[#0F172A] border border-slate-800/90 p-6">
          {inspectedTrain ? (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-800/80">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="font-mono text-sky-400 font-semibold">{inspectedTrain.trainNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span>{inspectedTrain.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{inspectedTrain.dataSource}</span>
                  </div>
                  <h2 className="text-xl font-semibold text-white mt-1.5">
                    {inspectedTrain.trainName}
                  </h2>
                </div>
                <div className="text-left sm:text-right">
                  <div className="text-xs text-slate-400">Current Running Status</div>
                  <div
                    className={`text-sm font-semibold mt-0.5 ${
                      inspectedTrain.operationalStatus === 'Cancelled'
                        ? 'text-red-400'
                        : inspectedTrain.currentDelayMin <= 2
                          ? 'text-emerald-400'
                          : 'text-orange-400'
                    }`}
                  >
                    {inspectedTrain.operationalStatus} ({formatDelayMinutes(inspectedTrain.currentDelayMin, inspectedTrain.operationalStatus === 'Cancelled')})
                  </div>
                </div>
              </div>

              {/* Specification Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-5 gap-x-6 text-xs">
                <div>
                  <div className="text-slate-500">Starting Station</div>
                  <div className="text-slate-100 font-medium mt-1">
                    {inspectedTrain.sourceName} ({inspectedTrain.sourceCode})
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Destination Station</div>
                  <div className="text-slate-100 font-medium mt-1">
                    {inspectedTrain.destinationName} ({inspectedTrain.destinationCode})
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Total Route Distance</div>
                  <div className="text-slate-100 font-mono font-semibold tabular-nums mt-1">
                    {inspectedTrain.totalDistanceKm} km
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Scheduled Departure</div>
                  <div className="text-slate-100 font-mono tabular-nums mt-1">
                    {inspectedTrain.scheduledDeparture} · {journeyDate}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Scheduled Arrival</div>
                  <div className="text-slate-100 font-mono tabular-nums mt-1">
                    {inspectedTrain.scheduledArrival}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Current / Avg Speed</div>
                  <div className="text-slate-100 font-mono tabular-nums mt-1">
                    {inspectedTrain.currentSpeedKmh} / {inspectedTrain.averageSpeedKmh} km/h
                  </div>
                </div>
              </div>

              {/* Corridor Stops Summary */}
              <div className="pt-4 border-t border-slate-800/80">
                <div className="text-xs font-medium text-slate-400 mb-3">
                  Scheduled Corridor Stops ({inspectedTrain.stops.length} stations)
                </div>
                <div className="flex flex-wrap items-center gap-y-2 gap-x-2 text-xs font-mono">
                  {inspectedTrain.stops.map((st, idx) => (
                    <span key={st.stationCode} className="inline-flex items-center gap-2">
                      <span
                        className={
                          idx <= inspectedTrain.currentStopIndex
                            ? 'text-sky-400 font-semibold'
                            : 'text-slate-300'
                        }
                      >
                        {st.stationCode}
                      </span>
                      {idx < inspectedTrain.stops.length - 1 && (
                        <span className="text-slate-600">→</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>

              {/* Direct Workflow Actions */}
              <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => onSelectTrain(inspectedTrain.trainNumber, 'eta')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white rounded-lg transition-colors"
                >
                  Open Dynamic ETA Engine
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onSelectTrain(inspectedTrain.trainNumber, 'map')}
                  className="px-4 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg transition-colors"
                >
                  Track on Live Map
                </button>
                <button
                  onClick={() => onSelectTrain(inspectedTrain.trainNumber, 'schedule')}
                  className="px-4 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg transition-colors"
                >
                  Station-Wise ETA Table
                </button>
                <button
                  onClick={() => onSelectTrain(inspectedTrain.trainNumber, 'delay')}
                  className="px-4 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg transition-colors"
                >
                  Delay & Weather Analysis
                </button>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-sm text-slate-400">
              Select a train from the search results to view full specifications.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
