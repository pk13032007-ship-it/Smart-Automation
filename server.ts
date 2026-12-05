import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  createInitialNotifications,
  createInitialPredictionHistory,
  createInitialTrains,
  generateHistoricalDataset,
  INITIAL_STATIONS,
} from './server/data/railwayDataset.ts';
import { classifyDelaySeverity, DynamicEtaEngine } from './server/ml/etaEngine.ts';
import { answerPassengerQuestion, generateDelayExplanation } from './server/services/geminiService.ts';
import { getWeatherForLocation } from './server/services/weatherService.ts';
import {
  AnalyticsResponse,
  DashboardSummaryResponse,
  HistoricalRunRecord,
  PassengerNotification,
  PredictionHistoryEntry,
  Station,
  TrainCategory,
  TrainOperationalStatus,
  TrainRecord,
} from './src/types/railway.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// In-memory application state initialized with realistic railway demonstration datasets
let trains: TrainRecord[] = createInitialTrains();
const stations: Station[] = [...INITIAL_STATIONS];
let historicalRuns: HistoricalRunRecord[] = generateHistoricalDataset();
let notifications: PassengerNotification[] = createInitialNotifications();
let predictionHistory: PredictionHistoryEntry[] = createInitialPredictionHistory();

const etaEngine = new DynamicEtaEngine();
etaEngine.train(historicalRuns);

let simulationAutoRunning = true;

function interpolateTrainPosition(train: TrainRecord): void {
  if (train.operationalStatus === 'Cancelled' || train.stops.length < 2) return;
  const idx = Math.min(train.stops.length - 2, Math.max(0, train.currentStopIndex));
  const from = train.stops[idx];
  const to = train.stops[idx + 1];
  const p = Math.min(1, Math.max(0, train.segmentProgress));
  train.currentLat = Number((from.lat + (to.lat - from.lat) * p).toFixed(4));
  train.currentLng = Number((from.lng + (to.lng - from.lng) * p).toFixed(4));
}

function advanceTrainStep(train: TrainRecord, stepFactor = 1): void {
  if (train.operationalStatus === 'Cancelled' || train.operationalStatus === 'Arrived') return;
  if (train.stops.length < 2) return;

  const nextIdx = train.currentStopIndex + 1;
  if (nextIdx >= train.stops.length) {
    train.currentStopIndex = 0;
    train.segmentProgress = 0.15;
  }

  const nextStop = train.stops[Math.min(train.stops.length - 1, train.currentStopIndex + 1)];
  const segDist = Math.max(40, nextStop.distanceFromPrevKm);
  // Advance realistic distance slice proportional to current speed
  const kmAdvance = (train.currentSpeedKmh / 3600) * 18 * stepFactor;
  const deltaProg = Math.min(0.18, Math.max(0.012 * stepFactor, kmAdvance / segDist));
  train.segmentProgress += deltaProg;

  // Small realistic speed fluctuation within corridor envelope
  const speedDrift = Math.round((Math.random() - 0.5) * 4);
  train.currentSpeedKmh = Math.max(
    42,
    Math.min(train.maxPermissibleSpeedKmh, train.currentSpeedKmh + speedDrift)
  );

  if (train.segmentProgress >= 0.98) {
    if (train.currentStopIndex + 1 < train.stops.length - 1) {
      train.currentStopIndex += 1;
      train.segmentProgress = 0.06;
      const reached = train.stops[train.currentStopIndex];
      reached.observedDelayMin = train.currentDelayMin;
    } else {
      // Loop demonstration journey cleanly so demo stays alive
      train.currentStopIndex = 0;
      train.segmentProgress = 0.12;
    }
  }

  interpolateTrainPosition(train);
  train.lastUpdated = new Date().toISOString();
}

// Periodic background simulation update (every 6 seconds when enabled)
setInterval(() => {
  if (!simulationAutoRunning) return;
  for (const train of trains) {
    if (train.operationalStatus !== 'Cancelled' && train.operationalStatus !== 'Arrived') {
      advanceTrainStep(train, 0.7);
    }
  }
}, 6000);

function getQuickWeatherFallback(train: TrainRecord) {
  const isNorth = train.currentLat >= 24.5 && train.currentLat <= 29.0 && train.currentLng >= 76.0 && train.currentLng <= 86.0;
  return {
    source: 'Simulated Fallback (Open-Meteo Unreachable)' as const,
    isLive: false,
    locationLabel: `${train.stops[train.currentStopIndex]?.stationName ?? train.sourceName} Section`,
    lat: train.currentLat,
    lng: train.currentLng,
    temperatureC: isNorth ? 16.0 : 26.5,
    rainfallMm: 0,
    windSpeedKmh: 12,
    visibilityKm: isNorth ? 2.4 : 8.5,
    fogCondition: (isNorth ? 'Light Mist' : 'Clear') as 'Light Mist' | 'Clear',
    weatherDescription: isNorth ? 'Seasonal corridor mist' : 'Clear corridor',
    severityIndex: isNorth ? 0.32 : 0.12,
    estimatedTravelTimeImpactMin: isNorth ? 4 : 1,
    advisoryNote: 'Background summary estimate; select a train for live Open-Meteo telemetry.',
    observedAt: new Date().toISOString(),
  };
}

function csvEscape(val: unknown): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function isValidTrainNumber(val: unknown): val is string {
  return typeof val === 'string' && /^[0-9A-Za-z-]{3,12}$/.test(val.trim());
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // 1. Dashboard Summary Endpoint
  app.get('/api/dashboard', (_req: Request, res: Response) => {
    const trainSummaries: DashboardSummaryResponse['trains'] = [];
    const upcomingArrivals: DashboardSummaryResponse['upcomingArrivals'] = [];

    let currentlyRunning = 0;
    let onTime = 0;
    let delayed = 0;
    let cancelled = 0;
    let delaySum = 0;
    let delayCount = 0;

    let bucketOnTime = 0;
    let bucketMinor = 0;
    let bucketModerate = 0;
    let bucketMajor = 0;

    for (const train of trains) {
      const forecast = etaEngine.forecastTrain(train, getQuickWeatherFallback(train));
      const isCancelled = train.operationalStatus === 'Cancelled';

      if (isCancelled) {
        cancelled++;
      } else {
        currentlyRunning++;
        delaySum += forecast.expectedDelayMin;
        delayCount++;
        if (forecast.severity === 'on_time') {
          onTime++;
          bucketOnTime++;
        } else {
          delayed++;
          if (forecast.severity === 'minor') bucketMinor++;
          else if (forecast.severity === 'moderate') bucketModerate++;
          else bucketMajor++;
        }
      }

      const currStop = train.stops[train.currentStopIndex] ?? train.stops[0];
      const nextStop = forecast.nextStation;
      const progressPercent = isCancelled
        ? 0
        : Math.min(
            99,
            Math.max(
              1,
              Math.round(((train.totalDistanceKm - forecast.remainingDistanceKm) / Math.max(1, train.totalDistanceKm)) * 100)
            )
          );

      trainSummaries.push({
        trainNumber: train.trainNumber,
        trainName: train.trainName,
        category: train.category,
        sourceCode: train.sourceCode,
        destinationCode: train.destinationCode,
        operationalStatus: train.operationalStatus,
        currentStationName: currStop?.stationName ?? train.sourceName,
        nextStationName: nextStop?.stationName ?? train.destinationName,
        nextStationCode: nextStop?.stationCode ?? train.destinationCode,
        scheduledNextEta: forecast.scheduledNextEta,
        predictedNextEta: forecast.predictedNextEta,
        expectedDelayMin: forecast.expectedDelayMin,
        severity: forecast.severity,
        currentSpeedKmh: train.currentSpeedKmh,
        remainingDistanceKm: forecast.remainingDistanceKm,
        progressPercent,
      });

      if (!isCancelled && nextStop) {
        upcomingArrivals.push({
          trainNumber: train.trainNumber,
          trainName: train.trainName,
          stationCode: nextStop.stationCode,
          stationName: nextStop.stationName,
          scheduledArrival: nextStop.scheduledArrival,
          predictedArrival: nextStop.predictedArrival,
          expectedDelayMin: nextStop.expectedDelayMin,
          severity: nextStop.severity,
          distanceKm: forecast.distanceToNextStationKm,
          platform: nextStop.platform,
          platformVerified: nextStop.platformVerified,
        });
      }
    }

    upcomingArrivals.sort((a, b) => a.distanceKm - b.distanceKm);

    const payload: DashboardSummaryResponse = {
      dataSourceLabel: 'Simulated Coaching Train Feed · Live Weather via Open-Meteo',
      lastUpdated: new Date().toISOString(),
      kpis: {
        totalMonitored: trains.length,
        currentlyRunning,
        onTime,
        delayed,
        cancelled,
        averageDelayMin: delayCount > 0 ? Math.round((delaySum / delayCount) * 10) / 10 : 0,
      },
      trains: trainSummaries,
      upcomingArrivals: upcomingArrivals.slice(0, 6),
      criticalAlerts: notifications.filter((n) => n.severity === 'critical' || !n.read).slice(0, 5),
      delayBuckets: [
        { label: 'On Time (0–2m)', count: bucketOnTime, color: '#22C55E' },
        { label: 'Minor (3–15m)', count: bucketMinor, color: '#EAB308' },
        { label: 'Moderate (16–45m)', count: bucketModerate, color: '#F97316' },
        { label: 'Major (>45m)', count: bucketMajor, color: '#EF4444' },
      ],
    };

    res.json(payload);
  });

  // 2. Train Search & Listing
  app.get('/api/trains', (req: Request, res: Response) => {
    const q = String(req.query.q ?? '').trim().toLowerCase();
    const source = String(req.query.source ?? '').trim().toLowerCase();
    const destination = String(req.query.destination ?? '').trim().toLowerCase();
    const status = String(req.query.status ?? '').trim().toLowerCase();

    const filtered = trains.filter((t) => {
      if (q) {
        const matchNum = t.trainNumber.toLowerCase().includes(q);
        const matchName = t.trainName.toLowerCase().includes(q);
        const matchStop = t.stops.some(
          (s) => s.stationCode.toLowerCase().includes(q) || s.stationName.toLowerCase().includes(q)
        );
        if (!matchNum && !matchName && !matchStop) return false;
      }
      if (source) {
        const matchSrc =
          t.sourceCode.toLowerCase().includes(source) ||
          t.sourceName.toLowerCase().includes(source) ||
          t.stops.some(
            (s, idx) =>
              idx < t.stops.length - 1 &&
              (s.stationCode.toLowerCase().includes(source) || s.stationName.toLowerCase().includes(source))
          );
        if (!matchSrc) return false;
      }
      if (destination) {
        const matchDst =
          t.destinationCode.toLowerCase().includes(destination) ||
          t.destinationName.toLowerCase().includes(destination) ||
          t.stops.some(
            (s, idx) =>
              idx > 0 &&
              (s.stationCode.toLowerCase().includes(destination) ||
                s.stationName.toLowerCase().includes(destination))
          );
        if (!matchDst) return false;
      }
      if (status && status !== 'all') {
        const severity = classifyDelaySeverity(t.currentDelayMin, t.operationalStatus === 'Cancelled');
        if (status === 'on_time' && severity !== 'on_time') return false;
        if (status === 'delayed' && (severity === 'on_time' || severity === 'cancelled')) return false;
        if (status === 'cancelled' && severity !== 'cancelled') return false;
      }
      return true;
    });

    res.json({
      count: filtered.length,
      dataSource: 'Simulated Demonstration Feed',
      trains: filtered,
    });
  });

  // 3. Detailed Train Forecast + Live Open-Meteo Weather
  app.get('/api/trains/:trainNumber', async (req: Request, res: Response) => {
    const trainNumber = String(req.params.trainNumber ?? '').trim();
    const train = trains.find((t) => t.trainNumber === trainNumber);
    if (!train) {
      res.status(404).json({ error: `Train ${trainNumber} not found in monitored fleet.` });
      return;
    }

    const currentStop = train.stops[train.currentStopIndex] ?? train.stops[0];
    const nextStop = train.stops[Math.min(train.stops.length - 1, train.currentStopIndex + 1)];
    const locationLabel = nextStop
      ? `${currentStop.stationName} – ${nextStop.stationName} Section`
      : currentStop.stationName;

    const weather = await getWeatherForLocation(train.currentLat, train.currentLng, locationLabel);
    const forecast = etaEngine.forecastTrain(train, weather);

    // Record concise audit entry (cap history to 50 rows)
    const lastEntry = predictionHistory[0];
    if (
      !lastEntry ||
      lastEntry.trainNumber !== train.trainNumber ||
      lastEntry.expectedDelayMin !== forecast.expectedDelayMin
    ) {
      predictionHistory.unshift({
        id: `pred-${Date.now()}`,
        timestamp: new Date().toISOString(),
        trainNumber: train.trainNumber,
        trainName: train.trainName,
        nextStationCode: forecast.nextStation?.stationCode ?? train.destinationCode,
        scheduledEta: forecast.scheduledNextEta,
        predictedEta: forecast.predictedNextEta,
        expectedDelayMin: forecast.expectedDelayMin,
        confidencePercent: forecast.confidencePercent ?? 0,
        primaryModel: 'Ensemble (RF + XGBoost + GBDT + AR1)',
      });
      if (predictionHistory.length > 50) predictionHistory = predictionHistory.slice(0, 50);
    }

    res.json(forecast);
  });

  // 4. Interactive Telemetry Simulation Override (Dynamic ETA Recalculation)
  app.post('/api/trains/:trainNumber/simulate', async (req: Request, res: Response) => {
    const trainNumber = String(req.params.trainNumber ?? '').trim();
    const train = trains.find((t) => t.trainNumber === trainNumber);
    if (!train) {
      res.status(404).json({ error: 'Train not found.' });
      return;
    }

    const body = req.body as {
      currentSpeedKmh?: number;
      congestionIndex?: number;
      currentDelayMin?: number;
      weatherOverrideSeverity?: number | null;
      advanceStep?: boolean;
    };

    if (typeof body.currentSpeedKmh === 'number' && Number.isFinite(body.currentSpeedKmh)) {
      train.currentSpeedKmh = Math.max(0, Math.min(180, Math.round(body.currentSpeedKmh)));
    }
    if (typeof body.congestionIndex === 'number' && Number.isFinite(body.congestionIndex)) {
      train.congestionIndex = Math.max(0, Math.min(1, Number(body.congestionIndex.toFixed(2))));
    }
    if (typeof body.currentDelayMin === 'number' && Number.isFinite(body.currentDelayMin)) {
      train.currentDelayMin = Math.max(0, Math.min(360, Math.round(body.currentDelayMin)));
      if (train.operationalStatus !== 'Cancelled') {
        train.operationalStatus = train.currentDelayMin <= 2 ? 'On Time' : 'Delayed';
      }
    }
    if (body.weatherOverrideSeverity === null) {
      train.weatherOverrideSeverity = null;
    } else if (
      typeof body.weatherOverrideSeverity === 'number' &&
      Number.isFinite(body.weatherOverrideSeverity)
    ) {
      train.weatherOverrideSeverity = Math.max(0, Math.min(1, Number(body.weatherOverrideSeverity.toFixed(2))));
    }

    if (body.advanceStep) {
      advanceTrainStep(train, 3.0);
    } else {
      train.lastUpdated = new Date().toISOString();
    }

    const currentStop = train.stops[train.currentStopIndex] ?? train.stops[0];
    const nextStop = train.stops[Math.min(train.stops.length - 1, train.currentStopIndex + 1)];
    const locationLabel = nextStop
      ? `${currentStop.stationName} – ${nextStop.stationName} Section`
      : currentStop.stationName;

    const weather = await getWeatherForLocation(train.currentLat, train.currentLng, locationLabel);
    const forecast = etaEngine.forecastTrain(train, weather);
    res.json(forecast);
  });

  // Toggle global simulation heartbeat
  app.post('/api/simulation/toggle', (req: Request, res: Response) => {
    const enabled = (req.body as { enabled?: boolean }).enabled;
    if (typeof enabled === 'boolean') {
      simulationAutoRunning = enabled;
    } else {
      simulationAutoRunning = !simulationAutoRunning;
    }
    res.json({ simulationAutoRunning });
  });

  app.get('/api/simulation/status', (_req: Request, res: Response) => {
    res.json({ simulationAutoRunning });
  });

  // 5. Historical Analytics Endpoint
  app.get('/api/analytics', (_req: Request, res: Response) => {
    let onTimeCount = 0;
    let minorCount = 0;
    let moderateCount = 0;
    let majorCount = 0;

    const stationAgg = new Map<string, { totalDelay: number; count: number }>();
    const routeAgg = new Map<string, { totalDelay: number; onTime: number; speedSum: number; count: number }>();
    const monthAgg = new Map<string, { totalDelay: number; onTime: number; errSum: number; count: number }>();

    for (const r of historicalRuns) {
      const sev = classifyDelaySeverity(r.actualDelayMin);
      if (sev === 'on_time') onTimeCount++;
      else if (sev === 'minor') minorCount++;
      else if (sev === 'moderate') moderateCount++;
      else majorCount++;

      const st = stationAgg.get(r.stationCode) ?? { totalDelay: 0, count: 0 };
      st.totalDelay += r.actualDelayMin;
      st.count += 1;
      stationAgg.set(r.stationCode, st);

      const rt = routeAgg.get(r.routeName) ?? { totalDelay: 0, onTime: 0, speedSum: 0, count: 0 };
      rt.totalDelay += r.actualDelayMin;
      if (r.actualDelayMin <= 10) rt.onTime += 1;
      rt.speedSum += r.avgSpeedKmh;
      rt.count += 1;
      routeAgg.set(r.routeName, rt);

      const mo = monthAgg.get(r.month) ?? { totalDelay: 0, onTime: 0, errSum: 0, count: 0 };
      mo.totalDelay += r.actualDelayMin;
      if (r.actualDelayMin <= 10) mo.onTime += 1;
      mo.errSum += Math.abs(r.actualDelayMin - r.predictedDelayMin);
      mo.count += 1;
      monthAgg.set(r.month, mo);
    }

    const stationNameMap = new Map(stations.map((s) => [s.code, s.name]));

    const averageStationDelays = Array.from(stationAgg.entries())
      .map(([code, v]) => ({
        stationCode: code,
        stationName: stationNameMap.get(code) ?? code,
        avgDelayMin: Number((v.totalDelay / v.count).toFixed(1)),
        trainsObserved: v.count,
      }))
      .sort((a, b) => b.avgDelayMin - a.avgDelayMin)
      .slice(0, 10);

    const routePerformance = Array.from(routeAgg.entries()).map(([route, v]) => ({
      route,
      onTimeRate: Math.round((v.onTime / v.count) * 100),
      avgDelayMin: Number((v.totalDelay / v.count).toFixed(1)),
      avgSpeedKmh: Math.round(v.speedSum / v.count),
    }));

    const monthOrder = ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyDelayTrends = monthOrder
      .filter((m) => monthAgg.has(m))
      .map((month) => {
        const v = monthAgg.get(month)!;
        return {
          month,
          avgDelayMin: Number((v.totalDelay / v.count).toFixed(1)),
          onTimePercent: Math.round((v.onTime / v.count) * 100),
          predictedMae: Number((v.errSum / v.count).toFixed(2)),
        };
      });

    const recentSample = historicalRuns.slice(-24).map((r, i) => ({
      label: `#${i + 1} ${r.stationCode}`,
      trainNumber: r.trainNumber,
      predictedDelay: r.predictedDelayMin,
      actualDelay: r.actualDelayMin,
      errorMin: Number(Math.abs(r.actualDelayMin - r.predictedDelayMin).toFixed(1)),
    }));

    const speedVariations = [
      { segment: '0–200 km', rajdhani: 108, vandeBharat: 126, shatabdi: 112, mailExpress: 74 },
      { segment: '200–400 km', rajdhani: 102, vandeBharat: 122, shatabdi: 106, mailExpress: 70 },
      { segment: '400–600 km', rajdhani: 96, vandeBharat: 118, shatabdi: 99, mailExpress: 66 },
      { segment: '600–800 km', rajdhani: 91, vandeBharat: 115, shatabdi: 95, mailExpress: 69 },
      { segment: '800–1000 km', rajdhani: 99, vandeBharat: 112, shatabdi: 92, mailExpress: 73 },
      { segment: '1000+ km', rajdhani: 94, vandeBharat: 109, shatabdi: 90, mailExpress: 68 },
    ];

    const analytics: AnalyticsResponse = {
      dataSourceLabel: `Simulated Historical Dataset (${historicalRuns.length} station-run observations)`,
      punctualityDistribution: [
        { name: 'On Time (0–2m)', value: onTimeCount, color: '#22C55E' },
        { name: 'Minor Delay (3–15m)', value: minorCount, color: '#EAB308' },
        { name: 'Moderate (16–45m)', value: moderateCount, color: '#F97316' },
        { name: 'Major Delay (>45m)', value: majorCount, color: '#EF4444' },
      ],
      averageStationDelays,
      routePerformance,
      monthlyDelayTrends,
      predictedVsActual: recentSample,
      speedVariations,
      modelValidation: etaEngine.getValidationSummaries(),
    };

    res.json(analytics);
  });

  // 6. Passenger Notifications Endpoints
  app.get('/api/notifications', (_req: Request, res: Response) => {
    res.json({ notifications });
  });

  app.post('/api/notifications', (req: Request, res: Response) => {
    const body = req.body as Partial<PassengerNotification>;
    const trainNumber = String(body.trainNumber ?? '').trim();
    const train = trains.find((t) => t.trainNumber === trainNumber);
    const title = String(body.title ?? '').trim().slice(0, 140);
    const message = String(body.message ?? '').trim().slice(0, 500);

    if (!title || !message) {
      res.status(400).json({ error: 'Notification title and message are required.' });
      return;
    }

    const allowedTypes: PassengerNotification['type'][] = [
      'Train Running Late',
      'Updated Arrival Time',
      'Platform Change',
      'Train Approaching',
      'Train Rescheduled',
      'Train Cancelled',
    ];
    const allowedChannels: PassengerNotification['channel'][] = [
      'In-App',
      'Simulated SMS',
      'Simulated Email',
    ];

    const type = allowedTypes.includes(body.type as PassengerNotification['type'])
      ? (body.type as PassengerNotification['type'])
      : 'Updated Arrival Time';
    const channel = allowedChannels.includes(body.channel as PassengerNotification['channel'])
      ? (body.channel as PassengerNotification['channel'])
      : 'In-App';

    const severity: PassengerNotification['severity'] =
      type === 'Train Cancelled' || type === 'Train Running Late'
        ? 'critical'
        : type === 'Platform Change' || type === 'Train Rescheduled'
          ? 'warning'
          : 'info';

    const created: PassengerNotification = {
      id: `ntf-${Date.now()}`,
      trainNumber: train?.trainNumber ?? (trainNumber || 'FLEET'),
      trainName: train?.trainName ?? 'Railway Control Broadcast',
      type,
      severity,
      title,
      message,
      channel,
      recipient: body.recipient ? String(body.recipient).trim().slice(0, 100) : undefined,
      verifiedOperational: Boolean(body.verifiedOperational),
      createdAt: new Date().toISOString(),
      read: false,
    };

    notifications.unshift(created);
    res.status(201).json(created);
  });

  app.patch('/api/notifications/:id/read', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '');
    const target = notifications.find((n) => n.id === id);
    if (!target) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    target.read = true;
    res.json(target);
  });

  app.post('/api/notifications/mark-all-read', (_req: Request, res: Response) => {
    notifications.forEach((n) => {
      n.read = true;
    });
    res.json({ ok: true });
  });

  // 7. Admin Panel Endpoints
  app.get('/api/admin/stations', (_req: Request, res: Response) => {
    res.json({ stations });
  });

  app.post('/api/admin/stations', (req: Request, res: Response) => {
    const body = req.body as Partial<Station>;
    const code = String(body.code ?? '').trim().toUpperCase().slice(0, 8);
    const name = String(body.name ?? '').trim().slice(0, 80);
    const state = String(body.state ?? 'India').trim().slice(0, 60);
    const zone = String(body.zone ?? 'IR').trim().toUpperCase().slice(0, 10);
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    const platforms = Math.max(1, Math.min(30, Math.round(Number(body.platforms ?? 4))));

    if (!code || !name || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Valid station code, name, latitude (-90..90), and longitude (-180..180) are required.' });
      return;
    }
    if (stations.some((s) => s.code === code)) {
      res.status(409).json({ error: `Station code ${code} already exists.` });
      return;
    }

    const station: Station = { code, name, state, lat, lng, zone, platforms };
    stations.push(station);
    res.status(201).json(station);
  });

  app.post('/api/admin/trains', (req: Request, res: Response) => {
    const body = req.body as {
      trainNumber?: string;
      trainName?: string;
      category?: TrainCategory;
      sourceCode?: string;
      destinationCode?: string;
      scheduledDeparture?: string;
      scheduledArrival?: string;
      averageSpeedKmh?: number;
      currentDelayMin?: number;
    };

    if (!isValidTrainNumber(body.trainNumber)) {
      res.status(400).json({ error: 'Train number must be 3–12 alphanumeric characters.' });
      return;
    }
    const trainNumber = body.trainNumber.trim();
    if (trains.some((t) => t.trainNumber === trainNumber)) {
      res.status(409).json({ error: `Train ${trainNumber} already exists.` });
      return;
    }

    const trainName = String(body.trainName ?? '').trim().slice(0, 100);
    const src = stations.find((s) => s.code === String(body.sourceCode ?? '').toUpperCase());
    const dst = stations.find((s) => s.code === String(body.destinationCode ?? '').toUpperCase());

    if (!trainName || !src || !dst || src.code === dst.code) {
      res.status(400).json({ error: 'Valid train name and distinct source/destination stations are required.' });
      return;
    }

    // Approximate geodesic corridor distance
    const dLat = (dst.lat - src.lat) * 111;
    const dLng = (dst.lng - src.lng) * 102;
    const totalDist = Math.max(120, Math.round(Math.hypot(dLat, dLng) * 1.18));
    const midLat = Number(((src.lat + dst.lat) / 2).toFixed(4));
    const midLng = Number(((src.lng + dst.lng) / 2).toFixed(4));
    const midDist = Math.round(totalDist / 2);

    const avgSpeed = Math.max(50, Math.min(150, Math.round(Number(body.averageSpeedKmh ?? 88))));
    const delayMin = Math.max(0, Math.min(240, Math.round(Number(body.currentDelayMin ?? 0))));
    const dep = /^\d{2}:\d{2}$/.test(String(body.scheduledDeparture ?? ''))
      ? String(body.scheduledDeparture)
      : '08:00';
    const arr = /^\d{2}:\d{2}$/.test(String(body.scheduledArrival ?? ''))
      ? String(body.scheduledArrival)
      : '16:30';

    const newTrain: TrainRecord = {
      trainNumber,
      trainName,
      category: body.category ?? 'Superfast Express',
      sourceCode: src.code,
      sourceName: src.name,
      destinationCode: dst.code,
      destinationName: dst.name,
      journeyDate: new Date().toISOString().slice(0, 10),
      scheduledDeparture: dep,
      scheduledArrival: arr,
      totalDistanceKm: totalDist,
      operationalStatus: delayMin > 2 ? 'Delayed' : 'On Time',
      dataSource: 'Simulated Demonstration Feed',
      currentStopIndex: 0,
      segmentProgress: 0.35,
      currentSpeedKmh: Math.max(55, avgSpeed - Math.round(delayMin * 0.2)),
      averageSpeedKmh: avgSpeed,
      maxPermissibleSpeedKmh: Math.min(160, avgSpeed + 25),
      currentDelayMin: delayMin,
      congestionIndex: delayMin > 20 ? 0.55 : 0.25,
      currentLat: Number((src.lat + (midLat - src.lat) * 0.35).toFixed(4)),
      currentLng: Number((src.lng + (midLng - src.lng) * 0.35).toFixed(4)),
      lastUpdated: new Date().toISOString(),
      stops: [
        {
          stationCode: src.code,
          stationName: src.name,
          lat: src.lat,
          lng: src.lng,
          distanceFromPrevKm: 0,
          cumulativeDistanceKm: 0,
          scheduledArrival: dep,
          scheduledDeparture: dep,
          scheduledStoppageMin: 0,
          dayOffset: 0,
          platform: 'PF 1',
          platformVerified: true,
          actualArrival: dep,
          actualDeparture: dep,
          observedDelayMin: delayMin,
        },
        {
          stationCode: 'MID',
          stationName: `${src.code}–${dst.code} Mid Junction`,
          lat: midLat,
          lng: midLng,
          distanceFromPrevKm: midDist,
          cumulativeDistanceKm: midDist,
          scheduledArrival: '12:10',
          scheduledDeparture: '12:15',
          scheduledStoppageMin: 5,
          dayOffset: 0,
          platform: 'PF 2',
          platformVerified: false,
        },
        {
          stationCode: dst.code,
          stationName: dst.name,
          lat: dst.lat,
          lng: dst.lng,
          distanceFromPrevKm: totalDist - midDist,
          cumulativeDistanceKm: totalDist,
          scheduledArrival: arr,
          scheduledDeparture: arr,
          scheduledStoppageMin: 0,
          dayOffset: 0,
          platform: 'PF 3',
          platformVerified: false,
        },
      ],
      delayFactors: [
        {
          id: `df-${trainNumber}-1`,
          category: 'Operational Stoppage',
          title: 'Admin-Configured Service Running Profile',
          description: 'Initialized through RailETA Admin Panel for corridor ETA monitoring.',
          verified: true,
          estimatedImpactMin: delayMin,
          sourceLabel: 'Admin Operations Entry (Simulated)',
        },
      ],
    };

    trains.unshift(newTrain);
    res.status(201).json(newTrain);
  });

  app.put('/api/admin/trains/:trainNumber', (req: Request, res: Response) => {
    const trainNumber = String(req.params.trainNumber ?? '').trim();
    const train = trains.find((t) => t.trainNumber === trainNumber);
    if (!train) {
      res.status(404).json({ error: 'Train not found.' });
      return;
    }

    const body = req.body as {
      operationalStatus?: TrainOperationalStatus;
      currentDelayMin?: number;
      currentSpeedKmh?: number;
    };

    const allowedStatuses: TrainOperationalStatus[] = [
      'Running',
      'On Time',
      'Delayed',
      'Rescheduled',
      'Cancelled',
      'Arrived',
    ];

    if (body.operationalStatus && allowedStatuses.includes(body.operationalStatus)) {
      train.operationalStatus = body.operationalStatus;
      if (body.operationalStatus === 'Cancelled') {
        train.currentSpeedKmh = 0;
        notifications.unshift({
          id: `ntf-${Date.now()}`,
          trainNumber: train.trainNumber,
          trainName: train.trainName,
          type: 'Train Cancelled',
          severity: 'critical',
          title: `${train.trainNumber} ${train.trainName} Marked Cancelled`,
          message: 'Operations admin updated service status to Cancelled.',
          channel: 'In-App',
          verifiedOperational: true,
          createdAt: new Date().toISOString(),
          read: false,
        });
      }
    }

    if (typeof body.currentDelayMin === 'number' && Number.isFinite(body.currentDelayMin)) {
      train.currentDelayMin = Math.max(0, Math.min(360, Math.round(body.currentDelayMin)));
    }
    if (typeof body.currentSpeedKmh === 'number' && Number.isFinite(body.currentSpeedKmh)) {
      train.currentSpeedKmh = Math.max(0, Math.min(180, Math.round(body.currentSpeedKmh)));
    }
    train.lastUpdated = new Date().toISOString();

    res.json(train);
  });

  app.delete('/api/admin/trains/:trainNumber', (req: Request, res: Response) => {
    const trainNumber = String(req.params.trainNumber ?? '').trim();
    const before = trains.length;
    trains = trains.filter((t) => t.trainNumber !== trainNumber);
    if (trains.length === before) {
      res.status(404).json({ error: 'Train not found.' });
      return;
    }
    res.json({ deleted: trainNumber });
  });

  app.post('/api/admin/upload-history', (req: Request, res: Response) => {
    const body = req.body as { records?: Array<Partial<HistoricalRunRecord>> };
    if (!Array.isArray(body.records) || body.records.length === 0 || body.records.length > 500) {
      res.status(400).json({ error: 'Provide an array of 1 to 500 historical run records.' });
      return;
    }

    const added: HistoricalRunRecord[] = [];
    for (const raw of body.records) {
      const prevDelayMin = Math.max(0, Math.min(300, Number(raw.prevDelayMin ?? 0)));
      const actualDelayMin = Math.max(0, Math.min(300, Number(raw.actualDelayMin ?? 0)));
      const speedRatio = Math.max(0.4, Math.min(1.5, Number(raw.speedRatio ?? 1)));
      const distanceRemainingKm = Math.max(10, Math.min(2000, Number(raw.distanceRemainingKm ?? 180)));
      const stoppageMin = Math.max(0, Math.min(60, Number(raw.stoppageMin ?? 5)));
      const congestionIndex = Math.max(0, Math.min(1, Number(raw.congestionIndex ?? 0.35)));
      const weatherSeverity = Math.max(0, Math.min(1, Number(raw.weatherSeverity ?? 0.2)));
      const hourOfDay = Math.max(0, Math.min(23, Math.round(Number(raw.hourOfDay ?? 12))));

      if (!Number.isFinite(prevDelayMin) || !Number.isFinite(actualDelayMin)) continue;

      added.push({
        id: `hist-up-${Date.now()}-${added.length}`,
        trainNumber: String(raw.trainNumber ?? '12952').slice(0, 12),
        date: String(raw.date ?? new Date().toISOString().slice(0, 10)).slice(0, 12),
        month: String(raw.month ?? 'Dec').slice(0, 10),
        routeName: String(raw.routeName ?? 'NDLS–MMCT').slice(0, 24),
        stationCode: String(raw.stationCode ?? 'KOTA').toUpperCase().slice(0, 8),
        prevDelayMin,
        speedRatio,
        distanceRemainingKm,
        stoppageMin,
        congestionIndex,
        weatherSeverity,
        hourOfDay,
        scheduledDelayMin: 0,
        actualDelayMin,
        predictedDelayMin: actualDelayMin,
        avgSpeedKmh: Math.round(92 * speedRatio),
      });
    }

    if (added.length === 0) {
      res.status(400).json({ error: 'No valid historical records could be parsed.' });
      return;
    }

    historicalRuns = [...historicalRuns, ...added];
    const updatedMetrics = etaEngine.train(historicalRuns);

    res.status(201).json({
      ingestedCount: added.length,
      totalDatasetSize: historicalRuns.length,
      modelValidation: updatedMetrics,
    });
  });

  app.get('/api/admin/model-metrics', (_req: Request, res: Response) => {
    res.json({
      totalHistoricalSamples: historicalRuns.length,
      models: etaEngine.getValidationSummaries(),
      predictionHistory,
    });
  });

  app.get('/api/admin/report', (req: Request, res: Response) => {
    const format = String(req.query.format ?? 'csv').toLowerCase();
    const rows = trains.map((t) => {
      const f = etaEngine.forecastTrain(t, getQuickWeatherFallback(t));
      return {
        trainNumber: t.trainNumber,
        trainName: t.trainName,
        category: t.category,
        route: `${t.sourceCode}-${t.destinationCode}`,
        status: t.operationalStatus,
        nextStation: f.nextStation?.stationCode ?? t.destinationCode,
        scheduledEta: f.scheduledNextEta,
        predictedEta: f.predictedNextEta,
        expectedDelayMin: f.expectedDelayMin,
        speedKmh: t.currentSpeedKmh,
        remainingDistanceKm: f.remainingDistanceKm,
        confidencePercent: f.confidencePercent ?? 'N/A',
        dataSource: t.dataSource,
      };
    });

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename="raileta-operational-report.json"');
      res.send(
        JSON.stringify(
          {
            generatedAt: new Date().toISOString(),
            dataSource: 'Simulated Demonstration Dataset',
            modelValidation: etaEngine.getValidationSummaries(),
            fleet: rows,
          },
          null,
          2
        )
      );
      return;
    }

    const headers = Object.keys(rows[0] ?? {});
    const csvLines = [
      headers.join(','),
      ...rows.map((r) => headers.map((h) => csvEscape(r[h as keyof typeof r])).join(',')),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="raileta-operational-report.csv"');
    res.send(csvLines.join('\n'));
  });

  // 8. Server-Side Gemini AI Routes
  app.post('/api/ai/explain-delay', async (req: Request, res: Response) => {
    const trainNumber = String((req.body as { trainNumber?: string }).trainNumber ?? '').trim();
    const train = trains.find((t) => t.trainNumber === trainNumber);
    if (!train) {
      res.status(404).json({ error: 'Selected train not found.' });
      return;
    }

    try {
      const currentStop = train.stops[train.currentStopIndex] ?? train.stops[0];
      const nextStop = train.stops[Math.min(train.stops.length - 1, train.currentStopIndex + 1)];
      const weather = await getWeatherForLocation(
        train.currentLat,
        train.currentLng,
        nextStop ? `${currentStop.stationName} – ${nextStop.stationName}` : currentStop.stationName
      );
      const forecast = etaEngine.forecastTrain(train, weather);
      const explanation = await generateDelayExplanation(forecast);
      res.json({ explanation, model: 'gemini-4-hydrogen', generatedAt: new Date().toISOString() });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate AI delay briefing.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/ai/passenger-assist', async (req: Request, res: Response) => {
    const body = req.body as { trainNumber?: string; question?: string };
    const trainNumber = String(body.trainNumber ?? '').trim();
    const question = String(body.question ?? '').trim().slice(0, 400);

    if (!question) {
      res.status(400).json({ error: 'Please enter a question for the passenger assistant.' });
      return;
    }
    const train = trains.find((t) => t.trainNumber === trainNumber);
    if (!train) {
      res.status(404).json({ error: 'Selected train not found.' });
      return;
    }

    try {
      const currentStop = train.stops[train.currentStopIndex] ?? train.stops[0];
      const nextStop = train.stops[Math.min(train.stops.length - 1, train.currentStopIndex + 1)];
      const weather = await getWeatherForLocation(
        train.currentLat,
        train.currentLng,
        nextStop ? `${currentStop.stationName} – ${nextStop.stationName}` : currentStop.stationName
      );
      const forecast = etaEngine.forecastTrain(train, weather);
      const answer = await answerPassengerQuestion(forecast, question);
      res.json({ answer, model: 'gemini-4-hydrogen', generatedAt: new Date().toISOString() });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Passenger assistant failed to respond.';
      res.status(502).json({ error: msg });
    }
  });

  // Mount Vite in dev mode or serve static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT ?? 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RailETA AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start RailETA AI server:', err);
  process.exit(1);
});
