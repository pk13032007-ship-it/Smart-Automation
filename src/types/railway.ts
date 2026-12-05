export type TrainCategory =
  | 'Rajdhani Express'
  | 'Shatabdi Express'
  | 'Vande Bharat Express'
  | 'Duronto Express'
  | 'Superfast Express'
  | 'Mail Express';

export type TrainOperationalStatus =
  | 'Running'
  | 'On Time'
  | 'Delayed'
  | 'Rescheduled'
  | 'Cancelled'
  | 'Arrived';

export type DelaySeverity = 'on_time' | 'minor' | 'moderate' | 'major' | 'cancelled';

export interface Station {
  code: string;
  name: string;
  state: string;
  lat: number;
  lng: number;
  zone: string;
  platforms: number;
}

export interface RouteStop {
  stationCode: string;
  stationName: string;
  lat: number;
  lng: number;
  distanceFromPrevKm: number;
  cumulativeDistanceKm: number;
  scheduledArrival: string; // HH:mm
  scheduledDeparture: string; // HH:mm
  scheduledStoppageMin: number;
  dayOffset: number;
  platform: string;
  platformVerified: boolean;
  actualArrival?: string | null;
  actualDeparture?: string | null;
  observedDelayMin?: number | null;
}

export interface DelayFactor {
  id: string;
  category:
    | 'Previous Station Delay'
    | 'Signal Waiting'
    | 'Track Congestion'
    | 'Weather Conditions'
    | 'Operational Stoppage'
    | 'Speed Restriction'
    | 'Extended Station Halt';
  title: string;
  description: string;
  verified: boolean;
  estimatedImpactMin: number;
  sourceLabel: string;
}

export interface HistoricalRunRecord {
  id: string;
  trainNumber: string;
  date: string;
  month: string;
  routeName: string;
  stationCode: string;
  prevDelayMin: number;
  speedRatio: number;
  distanceRemainingKm: number;
  stoppageMin: number;
  congestionIndex: number; // 0..1
  weatherSeverity: number; // 0..1
  hourOfDay: number;
  scheduledDelayMin: number;
  actualDelayMin: number;
  predictedDelayMin: number;
  avgSpeedKmh: number;
}

export interface TrainRecord {
  trainNumber: string;
  trainName: string;
  category: TrainCategory;
  sourceCode: string;
  sourceName: string;
  destinationCode: string;
  destinationName: string;
  journeyDate: string;
  scheduledDeparture: string;
  scheduledArrival: string;
  totalDistanceKm: number;
  operationalStatus: TrainOperationalStatus;
  dataSource: 'Simulated Demonstration Feed';
  currentStopIndex: number; // last departed station index
  segmentProgress: number; // 0..1 between currentStopIndex and currentStopIndex+1
  currentSpeedKmh: number;
  averageSpeedKmh: number;
  maxPermissibleSpeedKmh: number;
  currentDelayMin: number;
  congestionIndex: number; // 0..1
  weatherOverrideSeverity?: number | null; // optional simulation override
  currentLat: number;
  currentLng: number;
  lastUpdated: string;
  stops: RouteStop[];
  delayFactors: DelayFactor[];
}

export interface AlgorithmPrediction {
  model: 'Random Forest' | 'XGBoost' | 'Gradient Boosting' | 'Time-Series AR(1)' | 'Ensemble';
  predictedDelayMin: number;
  weight: number;
  validationMae: number;
  validationRmse: number;
  validationR2: number;
}

export interface FeatureContribution {
  feature: string;
  impactMin: number;
  direction: 'delay' | 'recovery' | 'neutral';
  detail: string;
}

export interface StationEtaForecast {
  stationCode: string;
  stationName: string;
  lat: number;
  lng: number;
  scheduledArrival: string;
  predictedArrival: string;
  scheduledDeparture: string;
  predictedDeparture: string;
  expectedDelayMin: number;
  distanceFromPrevKm: number;
  cumulativeDistanceKm: number;
  platform: string;
  platformVerified: boolean;
  status: 'Departed' | 'Approaching' | 'Upcoming' | 'Cancelled' | 'Destination';
  severity: DelaySeverity;
}

export interface WeatherTelemetry {
  source: 'Live Open-Meteo API' | 'Simulated Fallback (Open-Meteo Unreachable)';
  isLive: boolean;
  locationLabel: string;
  lat: number;
  lng: number;
  temperatureC: number;
  rainfallMm: number;
  windSpeedKmh: number;
  visibilityKm: number;
  fogCondition: 'Clear' | 'Light Mist' | 'Moderate Fog' | 'Dense Fog';
  weatherDescription: string;
  severityIndex: number; // 0..1
  estimatedTravelTimeImpactMin: number;
  advisoryNote: string;
  observedAt: string;
}

export interface TrainEtaForecastResponse {
  train: TrainRecord;
  nextStation: StationEtaForecast | null;
  distanceToNextStationKm: number;
  remainingDistanceKm: number;
  scheduledNextEta: string;
  predictedNextEta: string;
  expectedDelayMin: number;
  severity: DelaySeverity;
  confidencePercent: number | null;
  confidenceBasis: string;
  expectedRecoveryMin: number;
  algorithms: AlgorithmPrediction[];
  featureContributions: FeatureContribution[];
  stationForecasts: StationEtaForecast[];
  weather: WeatherTelemetry;
  delayTrend: Array<{
    stationCode: string;
    stationName: string;
    observedOrPredictedDelay: number;
    type: 'Observed' | 'Forecast';
  }>;
  lastUpdated: string;
}

export interface PassengerNotification {
  id: string;
  trainNumber: string;
  trainName: string;
  type:
    | 'Train Running Late'
    | 'Updated Arrival Time'
    | 'Platform Change'
    | 'Train Approaching'
    | 'Train Rescheduled'
    | 'Train Cancelled';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  channel: 'In-App' | 'Simulated SMS' | 'Simulated Email';
  recipient?: string;
  verifiedOperational: boolean;
  createdAt: string;
  read: boolean;
}

export interface DashboardSummaryResponse {
  dataSourceLabel: string;
  lastUpdated: string;
  kpis: {
    totalMonitored: number;
    currentlyRunning: number;
    onTime: number;
    delayed: number;
    cancelled: number;
    averageDelayMin: number;
  };
  trains: Array<{
    trainNumber: string;
    trainName: string;
    category: TrainCategory;
    sourceCode: string;
    destinationCode: string;
    operationalStatus: TrainOperationalStatus;
    currentStationName: string;
    nextStationName: string;
    nextStationCode: string;
    scheduledNextEta: string;
    predictedNextEta: string;
    expectedDelayMin: number;
    severity: DelaySeverity;
    currentSpeedKmh: number;
    remainingDistanceKm: number;
    progressPercent: number;
  }>;
  upcomingArrivals: Array<{
    trainNumber: string;
    trainName: string;
    stationCode: string;
    stationName: string;
    scheduledArrival: string;
    predictedArrival: string;
    expectedDelayMin: number;
    severity: DelaySeverity;
    distanceKm: number;
    platform: string;
    platformVerified: boolean;
  }>;
  criticalAlerts: PassengerNotification[];
  delayBuckets: Array<{
    label: string;
    count: number;
    color: string;
  }>;
}

export interface ModelValidationSummary {
  model: 'Random Forest' | 'XGBoost' | 'Gradient Boosting' | 'Time-Series AR(1)' | 'Ensemble';
  mae: number;
  rmse: number;
  r2: number;
  within5MinAccuracy: number;
  trainingSamples: number;
  validationSamples: number;
  lastTrainedAt: string;
}

export interface PredictionHistoryEntry {
  id: string;
  timestamp: string;
  trainNumber: string;
  trainName: string;
  nextStationCode: string;
  scheduledEta: string;
  predictedEta: string;
  expectedDelayMin: number;
  confidencePercent: number;
  primaryModel: string;
}

export interface AnalyticsResponse {
  dataSourceLabel: string;
  punctualityDistribution: Array<{ name: string; value: number; color: string }>;
  averageStationDelays: Array<{ stationCode: string; stationName: string; avgDelayMin: number; trainsObserved: number }>;
  routePerformance: Array<{ route: string; onTimeRate: number; avgDelayMin: number; avgSpeedKmh: number }>;
  monthlyDelayTrends: Array<{ month: string; avgDelayMin: number; onTimePercent: number; predictedMae: number }>;
  predictedVsActual: Array<{ label: string; trainNumber: string; predictedDelay: number; actualDelay: number; errorMin: number }>;
  speedVariations: Array<{ segment: string; rajdhani: number; vandeBharat: number; shatabdi: number; mailExpress: number }>;
  modelValidation: ModelValidationSummary[];
}
