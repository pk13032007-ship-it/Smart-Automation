import {
  AlertTriangle,
  BarChart3,
  Bell,
  CloudSun,
  Gauge,
  LayoutDashboard,
  Map,
  Menu,
  Pause,
  Play,
  Search,
  Settings,
  Table2,
  TrainFront,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import AdminPanelView from './components/AdminPanelView.tsx';
import AnalyticsView from './components/AnalyticsView.tsx';
import DashboardView from './components/DashboardView.tsx';
import DelayWeatherView from './components/DelayWeatherView.tsx';
import DynamicEtaView from './components/DynamicEtaView.tsx';
import LiveMapView from './components/LiveMapView.tsx';
import NotificationsView from './components/NotificationsView.tsx';
import StationEtaTableView from './components/StationEtaTableView.tsx';
import TrainSearchView from './components/TrainSearchView.tsx';
import { DashboardSummaryResponse, TrainEtaForecastResponse } from './types/railway.ts';

type NavTab =
  | 'dashboard'
  | 'search'
  | 'eta'
  | 'map'
  | 'schedule'
  | 'delay'
  | 'notifications'
  | 'analytics'
  | 'admin';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'search', label: 'Train Search', icon: Search },
  { id: 'eta', label: 'Dynamic ETA', icon: Gauge },
  { id: 'map', label: 'Live Route Map', icon: Map },
  { id: 'schedule', label: 'Station ETA Table', icon: Table2 },
  { id: 'delay', label: 'Delay & Weather', icon: CloudSun },
  { id: 'notifications', label: 'Passenger Alerts', icon: Bell },
  { id: 'analytics', label: 'Historical Analytics', icon: BarChart3 },
  { id: 'admin', label: 'Admin Console', icon: Settings },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardSummaryResponse | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);

  const [selectedTrainNumber, setSelectedTrainNumber] = useState<string>('12952');
  const [forecast, setForecast] = useState<TrainEtaForecastResponse | null>(null);
  const [forecastLoading, setForecastLoading] = useState(false);

  const [simAutoRunning, setSimAutoRunning] = useState(true);

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard');
      if (!res.ok) return;
      const data = (await res.json()) as DashboardSummaryResponse;
      setDashboard(data);
    } finally {
      setDashboardLoading(false);
    }
  }, []);

  const fetchTrainForecast = useCallback(async (trainNumber: string) => {
    setForecastLoading(true);
    try {
      const res = await fetch(`/api/trains/${encodeURIComponent(trainNumber)}`);
      if (!res.ok) return;
      const data = (await res.json()) as TrainEtaForecastResponse;
      setForecast(data);
    } finally {
      setForecastLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchDashboard();
    fetchTrainForecast(selectedTrainNumber);
    fetch('/api/simulation/status')
      .then((r) => r.json())
      .then((s) => {
        if (typeof s.simulationAutoRunning === 'boolean') {
          setSimAutoRunning(s.simulationAutoRunning);
        }
      })
      .catch(() => {});
  }, [fetchDashboard, fetchTrainForecast, selectedTrainNumber]);

  // Real-time refresh polling synchronized with backend simulation heartbeat
  useEffect(() => {
    if (!simAutoRunning) return;
    const timer = setInterval(() => {
      fetchDashboard();
      if (['eta', 'map', 'schedule', 'delay'].includes(activeTab)) {
        fetchTrainForecast(selectedTrainNumber);
      }
    }, 6500);
    return () => clearInterval(timer);
  }, [simAutoRunning, activeTab, selectedTrainNumber, fetchDashboard, fetchTrainForecast]);

  const handleSelectTrain = (trainNumber: string, targetTab?: string) => {
    setSelectedTrainNumber(trainNumber);
    if (targetTab) {
      setActiveTab(targetTab as NavTab);
    }
    setMobileNavOpen(false);
  };

  const handleSimulateUpdate = async (payload: {
    currentSpeedKmh?: number;
    congestionIndex?: number;
    currentDelayMin?: number;
    weatherOverrideSeverity?: number | null;
    advanceStep?: boolean;
  }) => {
    const res = await fetch(`/api/trains/${encodeURIComponent(selectedTrainNumber)}/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const updated = (await res.json()) as TrainEtaForecastResponse;
      setForecast(updated);
      fetchDashboard();
    }
  };

  const handleToggleSimulation = async () => {
    const next = !simAutoRunning;
    setSimAutoRunning(next);
    await fetch('/api/simulation/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: next }),
    });
  };

  const currentNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Overview';
  const unreadAlertsCount = dashboard?.criticalAlerts.filter((a) => !a.read).length ?? 0;

  return (
    <div className="min-h-screen bg-[#080D18] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-[#0B1120] border-r border-slate-800/80">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-800/80">
          <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
            <TrainFront className="w-4 h-4" />
          </div>
          <span className="font-display font-bold text-base tracking-tight text-white whitespace-nowrap">
            RailETA AI
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-500/15 text-white'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 ${active ? 'text-sky-400' : 'text-slate-500'}`} />
                  {item.label}
                </span>
                {item.id === 'notifications' && unreadAlertsCount > 0 && (
                  <span className="font-mono text-[11px] text-red-400 tabular-nums">
                    {unreadAlertsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Honest Data Transparency Footnote */}
        <div className="p-4 border-t border-slate-800/80 text-[11px] text-slate-400 space-y-1.5">
          <div className="flex items-center gap-1.5 text-slate-300 font-medium">
            <AlertTriangle className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
            Demonstration Telemetry
          </div>
          <p className="leading-relaxed text-slate-500">
            Train GPS positions use a simulated coaching dataset. Corridor weather is fetched live via Open-Meteo when available.
          </p>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-[#0B1120] border-r border-slate-800 flex flex-col">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
              <span className="font-display font-bold text-base text-white">RailETA AI</span>
              <button
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors ${
                      active
                        ? 'bg-sky-500/15 text-white'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-sky-400' : 'text-slate-500'}`} />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean 3-Zone Top Bar */}
        <header className="h-16 px-4 sm:px-6 border-b border-slate-800/80 bg-[#080D18]/95 backdrop-blur sticky top-0 z-30 flex items-center justify-between gap-4">
          {/* Left: Mobile Menu + Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-400 hover:text-white"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-400 truncate">
              <span className="hidden sm:inline text-slate-500">RailETA AI</span>
              <span className="hidden sm:inline text-slate-600">/</span>
              <span className="text-slate-100 font-medium truncate">{currentNavLabel}</span>
            </div>
          </div>

          {/* Right: Active Train Selector + Simulation Feed Toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <label htmlFor="global-train-select" className="hidden md:inline text-xs text-slate-400">
                Active Train
              </label>
              <select
                id="global-train-select"
                value={selectedTrainNumber}
                onChange={(e) => setSelectedTrainNumber(e.target.value)}
                className="px-3 py-1.5 text-xs font-mono bg-[#0F172A] border border-slate-800 focus:border-sky-500 rounded-lg text-slate-100 outline-none max-w-[200px] sm:max-w-[260px] truncate"
              >
                {(dashboard?.trains ?? []).map((t) => (
                  <option key={t.trainNumber} value={t.trainNumber}>
                    {t.trainNumber} · {t.trainName}
                  </option>
                ))}
                {(!dashboard || dashboard.trains.length === 0) && (
                  <option value="12952">12952 · Mumbai Tejas Rajdhani</option>
                )}
              </select>
            </div>

            <button
              onClick={handleToggleSimulation}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                simAutoRunning
                  ? 'bg-[#0F172A] border-slate-800 text-sky-400 hover:bg-slate-800'
                  : 'bg-[#0F172A] border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
              title="Toggle automated simulated train movement"
            >
              {simAutoRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{simAutoRunning ? 'Sim Running' : 'Sim Paused'}</span>
            </button>
          </div>
        </header>

        {/* Active View Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1520px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              dashboard={dashboard}
              loading={dashboardLoading}
              selectedTrainNumber={selectedTrainNumber}
              onSelectTrain={handleSelectTrain}
              onRefresh={fetchDashboard}
              onNavigate={(tab) => setActiveTab(tab as NavTab)}
            />
          )}

          {activeTab === 'search' && (
            <TrainSearchView
              selectedTrainNumber={selectedTrainNumber}
              onSelectTrain={handleSelectTrain}
            />
          )}

          {activeTab === 'eta' && (
            <DynamicEtaView
              forecast={forecast}
              loading={forecastLoading}
              onSimulateUpdate={handleSimulateUpdate}
              onNavigate={(tab) => setActiveTab(tab as NavTab)}
            />
          )}

          {activeTab === 'map' && (
            <LiveMapView
              forecast={forecast}
              loading={forecastLoading}
              onSimulateStep={() => handleSimulateUpdate({ advanceStep: true })}
              onNavigate={(tab) => setActiveTab(tab as NavTab)}
            />
          )}

          {activeTab === 'schedule' && (
            <StationEtaTableView forecast={forecast} loading={forecastLoading} />
          )}

          {activeTab === 'delay' && (
            <DelayWeatherView forecast={forecast} loading={forecastLoading} />
          )}

          {activeTab === 'notifications' && (
            <NotificationsView
              selectedTrainNumber={selectedTrainNumber}
              onAlertsChanged={fetchDashboard}
            />
          )}

          {activeTab === 'analytics' && <AnalyticsView />}

          {activeTab === 'admin' && (
            <AdminPanelView
              onDataMutated={() => {
                fetchDashboard();
                fetchTrainForecast(selectedTrainNumber);
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}
