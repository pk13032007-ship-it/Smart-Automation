import L from 'leaflet';
import { Compass, Layers, Navigation, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { TrainEtaForecastResponse } from '../types/railway.ts';
import { formatDelayMinutes, formatTimeClock, getSeverityMeta } from '../utils/formatters.ts';

interface LiveMapViewProps {
  forecast: TrainEtaForecastResponse | null;
  loading: boolean;
  onSimulateStep: () => Promise<void>;
  onNavigate: (tab: string) => void;
}

function buildSafePopupElement(lines: Array<{ label: string; value: string; accent?: string }>): HTMLElement {
  const container = document.createElement('div');
  container.style.minWidth = '175px';
  container.style.fontFamily = '"Public Sans", sans-serif';
  container.style.fontSize = '12px';

  lines.forEach((line, idx) => {
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.justifyContent = 'space-between';
    row.style.gap = '12px';
    row.style.marginTop = idx === 0 ? '0' : '4px';

    if (idx === 0) {
      const title = document.createElement('strong');
      title.textContent = line.value;
      title.style.color = '#F8FAFC';
      title.style.fontSize = '13px';
      row.appendChild(title);
    } else {
      const k = document.createElement('span');
      k.textContent = line.label;
      k.style.color = '#94A3B8';

      const v = document.createElement('span');
      v.textContent = line.value;
      v.style.fontFamily = '"JetBrains Mono", monospace';
      v.style.color = line.accent ?? '#F8FAFC';
      v.style.fontWeight = '600';

      row.appendChild(k);
      row.appendChild(v);
    }
    container.appendChild(row);
  });

  return container;
}

export default function LiveMapView({
  forecast,
  loading,
  onSimulateStep,
  onNavigate,
}: LiveMapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const lastFittedTrainRef = useRef<string | null>(null);

  const [tileStyle, setTileStyle] = useState<'dark' | 'osm'>('dark');
  const [stepping, setStepping] = useState(false);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [23.5, 78.5],
      zoom: 5,
      zoomControl: true,
    });

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  // Switch tile layers cleanly between Carto Dark Matter & Standard OpenStreetMap
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const url =
      tileStyle === 'dark'
        ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    const attribution =
      tileStyle === 'dark'
        ? '&copy; OpenStreetMap contributors &copy; CARTO'
        : '&copy; OpenStreetMap contributors';

    tileLayerRef.current = L.tileLayer(url, {
      attribution,
      maxZoom: 18,
    }).addTo(map);
  }, [tileStyle]);

  // Render route polylines, station markers, and live simulated train marker
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group || !forecast) return;

    group.clearLayers();
    const { train, stationForecasts } = forecast;
    const isCancelled = train.operationalStatus === 'Cancelled';

    const completedCoords: L.LatLngExpression[] = [];
    const remainingCoords: L.LatLngExpression[] = [];

    train.stops.forEach((s, idx) => {
      if (idx <= train.currentStopIndex) {
        completedCoords.push([s.lat, s.lng]);
      }
    });

    if (!isCancelled) {
      completedCoords.push([train.currentLat, train.currentLng]);
      remainingCoords.push([train.currentLat, train.currentLng]);
    }

    train.stops.forEach((s, idx) => {
      if (idx > train.currentStopIndex || isCancelled) {
        remainingCoords.push([s.lat, s.lng]);
      }
    });

    // Completed corridor route (solid high-contrast sky blue)
    if (completedCoords.length >= 2) {
      L.polyline(completedCoords, {
        color: '#38BDF8',
        weight: 4,
        opacity: 0.95,
      }).addTo(group);
    }

    // Remaining corridor route (dashed crisp slate)
    if (remainingCoords.length >= 2) {
      L.polyline(remainingCoords, {
        color: '#94A3B8',
        weight: 3,
        dashArray: '7, 7',
        opacity: 0.78,
      }).addTo(group);
    }

    // Station markers
    stationForecasts.forEach((st) => {
      const sev = getSeverityMeta(st.severity);
      const isDeparted = st.status === 'Departed';
      const isApproaching = st.status === 'Approaching';

      const marker = L.circleMarker([st.lat, st.lng], {
        radius: isApproaching ? 8 : 6,
        fillColor: isDeparted ? '#38BDF8' : isApproaching ? sev.barColor : '#1E293B',
        color: isApproaching ? '#FFFFFF' : '#CBD5E1',
        weight: isApproaching ? 2.5 : 1.5,
        fillOpacity: 1,
      }).addTo(group);

      marker.bindPopup(
        buildSafePopupElement([
          { label: '', value: `${st.stationCode} — ${st.stationName}` },
          { label: 'Status', value: st.status, accent: sev.barColor },
          { label: 'Sched Arr', value: st.scheduledArrival },
          { label: 'Pred ETA', value: st.predictedArrival, accent: '#38BDF8' },
          { label: 'Delay', value: formatDelayMinutes(st.expectedDelayMin, st.status === 'Cancelled'), accent: sev.barColor },
          { label: 'Seg Dist', value: `${st.distanceFromPrevKm} km` },
        ])
      );
    });

    // Current Train Marker
    if (!isCancelled) {
      const trainIcon = L.divIcon({
        className: 'raileta-train-marker',
        html: `<div style="width:28px;height:28px;border-radius:50%;background:#0284C7;border:2.5px solid #F8FAFC;display:flex;align-items:center;justify-content:center;box-shadow:0 0 16px rgba(56,189,248,0.65);color:#FFFFFF;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:700;">T</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const trainMarker = L.marker([train.currentLat, train.currentLng], {
        icon: trainIcon,
        zIndexOffset: 1000,
      }).addTo(group);

      trainMarker.bindPopup(
        buildSafePopupElement([
          { label: '', value: `${train.trainNumber} ${train.trainName}` },
          { label: 'Feed Mode', value: 'Simulated GPS', accent: '#EAB308' },
          { label: 'Speed', value: `${train.currentSpeedKmh} km/h`, accent: '#38BDF8' },
          { label: 'Next Stop', value: forecast.nextStation?.stationCode ?? train.destinationCode },
          { label: 'Pred ETA', value: forecast.predictedNextEta, accent: '#38BDF8' },
          { label: 'Remaining', value: `${forecast.remainingDistanceKm} km` },
        ])
      );
    }

    // Fit map bounds when train changes
    if (lastFittedTrainRef.current !== train.trainNumber && train.stops.length >= 2) {
      const bounds = L.latLngBounds(train.stops.map((s) => [s.lat, s.lng] as [number, number]));
      map.fitBounds(bounds, { padding: [44, 44] });
      lastFittedTrainRef.current = train.trainNumber;
    }
  }, [forecast]);

  const handleManualStep = async () => {
    setStepping(true);
    try {
      await onSimulateStep();
    } finally {
      setStepping(false);
    }
  };

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map || !forecast) return;
    const bounds = L.latLngBounds(
      forecast.train.stops.map((s) => [s.lat, s.lng] as [number, number])
    );
    map.fitBounds(bounds, { padding: [44, 44] });
  };

  if (loading && !forecast) {
    return <div className="h-[540px] rounded-xl bg-[#0F172A] border border-slate-800 animate-pulse" />;
  }

  if (!forecast) {
    return (
      <div className="rounded-xl bg-[#0F172A] border border-slate-800 p-8 text-center text-sm text-slate-400">
        Select a train to track its route on OpenStreetMap.
      </div>
    );
  }

  const { train, nextStation, stationForecasts } = forecast;
  const sev = getSeverityMeta(forecast.severity);
  const isCancelled = train.operationalStatus === 'Cancelled';

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-mono font-semibold text-sky-400">{train.trainNumber}</span>
            <span aria-hidden="true">·</span>
            <span>Simulated GPS Tracking (No Live Railway Feed Connected)</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {train.currentLat.toFixed(3)}°N, {train.currentLng.toFixed(3)}°E
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white mt-1">
            Live Route Tracking Map — {train.trainName}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={() => setTileStyle((prev) => (prev === 'dark' ? 'osm' : 'dark'))}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#0F172A] hover:bg-slate-800 border border-slate-800 text-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5" />
            {tileStyle === 'dark' ? 'OpenStreetMap Light' : 'Dark Control Tiles'}
          </button>
          <button
            onClick={handleRecenter}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#0F172A] hover:bg-slate-800 border border-slate-800 text-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <Compass className="w-3.5 h-3.5" />
            Fit Corridor
          </button>
          <button
            onClick={handleManualStep}
            disabled={stepping || isCancelled}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white rounded-lg transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            {stepping ? 'Advancing...' : 'Advance Train'}
          </button>
        </div>
      </div>

      {/* Main Split: Leaflet Map (8 cols) + Corridor Progress Inspector (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-8 rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden flex flex-col">
          {/* Map Legend Strip */}
          <div className="px-4 py-2.5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-400">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-0.5 bg-sky-400 inline-block" />
                Completed Route
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-0.5 border-t border-dashed border-slate-400 inline-block" />
                Remaining Route
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-500 border border-white inline-block" />
                Simulated Train Position
              </span>
            </div>
            <span className="font-mono tabular-nums text-slate-500">
              Updated {formatTimeClock(forecast.lastUpdated)}
            </span>
          </div>

          <div ref={mapContainerRef} className="w-full h-[500px] xl:h-[560px] z-0" />
        </div>

        {/* Right Side Corridor Telemetry & Upcoming Stations */}
        <div className="xl:col-span-4 rounded-xl bg-[#0F172A] border border-slate-800/90 flex flex-col overflow-hidden">
          <div className="p-5 border-b border-slate-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Live Corridor Telemetry</span>
              <span className={`text-xs font-mono font-semibold ${sev.textClass}`}>
                {formatDelayMinutes(forecast.expectedDelayMin, isCancelled)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-4 text-xs pt-1">
              <div>
                <div className="text-slate-500">Next Station</div>
                <div className="text-white font-semibold mt-0.5 truncate">
                  {nextStation?.stationName ?? train.destinationName}
                </div>
                <div className="text-[11px] font-mono text-sky-400 mt-0.5">
                  ETA {forecast.predictedNextEta}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Next Stop Distance</div>
                <div className="text-white font-mono font-semibold tabular-nums mt-0.5">
                  {forecast.distanceToNextStationKm} km
                </div>
                <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                  Speed {train.currentSpeedKmh} km/h
                </div>
              </div>
            </div>
          </div>

          {/* Station Timeline List */}
          <div className="px-5 py-3 border-b border-slate-800/80 flex items-center justify-between text-xs">
            <span className="font-semibold text-white">Route Stations & ETAs</span>
            <button
              onClick={() => onNavigate('schedule')}
              className="text-sky-400 hover:text-sky-300 transition-colors"
            >
              Full Table →
            </button>
          </div>
          <div className="divide-y divide-slate-800/70 overflow-y-auto max-h-[420px]">
            {stationForecasts.map((st) => {
              const stSev = getSeverityMeta(st.severity);
              return (
                <div
                  key={st.stationCode}
                  className={`px-5 py-3 flex items-center justify-between gap-3 text-xs ${
                    st.status === 'Approaching' ? 'bg-sky-500/10' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-slate-200">{st.stationCode}</span>
                      <span className="text-slate-300 truncate">{st.stationName}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5 flex items-center gap-1.5">
                      <span>{st.status}</span>
                      <span aria-hidden="true">·</span>
                      <span>+{st.distanceFromPrevKm} km</span>
                      <span aria-hidden="true">·</span>
                      <span>{st.cumulativeDistanceKm} km</span>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <div className="text-white font-medium">{st.predictedArrival}</div>
                    <div className={`text-[11px] ${stSev.textClass}`}>
                      {formatDelayMinutes(st.expectedDelayMin, st.status === 'Cancelled')}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-auto p-4 border-t border-slate-800/80 bg-[#0B1221] text-[11px] text-slate-400 flex items-center gap-2">
            <Navigation className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>Click any station marker or train icon on the map to inspect inter-station distance and ETA.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
