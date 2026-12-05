import { WeatherTelemetry } from '../../src/types/railway.ts';

interface CacheEntry {
  expiresAt: number;
  data: WeatherTelemetry;
}

const weatherCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 10 * 60 * 1000;

function mapWmoCode(code: number): { description: string; fog: WeatherTelemetry['fogCondition']; fogWeight: number } {
  if (code === 45 || code === 48) {
    return { description: 'Dense fog / rime fog', fog: 'Dense Fog', fogWeight: 0.72 };
  }
  if (code === 1 || code === 2 || code === 3) {
    return { description: 'Partly cloudy to overcast', fog: 'Clear', fogWeight: 0.08 };
  }
  if (code === 0) {
    return { description: 'Clear sky', fog: 'Clear', fogWeight: 0.0 };
  }
  if (code >= 51 && code <= 57) {
    return { description: 'Light drizzle & mist', fog: 'Light Mist', fogWeight: 0.25 };
  }
  if (code >= 61 && code <= 67) {
    return { description: 'Moderate to heavy rainfall', fog: 'Moderate Fog', fogWeight: 0.45 };
  }
  if (code >= 80 && code <= 82) {
    return { description: 'Rain showers', fog: 'Light Mist', fogWeight: 0.35 };
  }
  if (code >= 95) {
    return { description: 'Thunderstorm activity', fog: 'Moderate Fog', fogWeight: 0.6 };
  }
  return { description: 'Haze / scattered mist', fog: 'Light Mist', fogWeight: 0.2 };
}

function buildFallbackWeather(lat: number, lng: number, locationLabel: string): WeatherTelemetry {
  // Deterministic regional climatology fallback clearly labeled as simulated fallback
  const isNorthernPlain = lat >= 24.5 && lat <= 29.0 && lng >= 76.0 && lng <= 86.0;
  const temperatureC = isNorthernPlain ? 15.4 : 26.2;
  const rainfallMm = isNorthernPlain ? 0.0 : 1.4;
  const windSpeedKmh = isNorthernPlain ? 11.2 : 16.5;
  const visibilityKm = isNorthernPlain ? 1.8 : 7.5;
  const fogCondition: WeatherTelemetry['fogCondition'] = isNorthernPlain ? 'Moderate Fog' : 'Clear';
  const severityIndex = isNorthernPlain ? 0.44 : 0.16;
  const estimatedTravelTimeImpactMin = Math.round(severityIndex * 14);

  return {
    source: 'Simulated Fallback (Open-Meteo Unreachable)',
    isLive: false,
    locationLabel,
    lat,
    lng,
    temperatureC,
    rainfallMm,
    windSpeedKmh,
    visibilityKm,
    fogCondition,
    weatherDescription: isNorthernPlain ? 'Seasonal morning mist (fallback estimate)' : 'Partly cloudy (fallback estimate)',
    severityIndex,
    estimatedTravelTimeImpactMin,
    advisoryNote:
      'Estimated travel-time sensitivity only. Weather is not verified as a direct operational delay cause unless confirmed in railway control bulletins.',
    observedAt: new Date().toISOString(),
  };
}

export async function getWeatherForLocation(
  rawLat: number,
  rawLng: number,
  locationLabel: string
): Promise<WeatherTelemetry> {
  const lat = Math.max(-90, Math.min(90, Number(rawLat)));
  const lng = Math.max(-180, Math.min(180, Number(rawLng)));

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return buildFallbackWeather(25.0, 78.0, locationLabel);
  }

  const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.data, locationLabel };
  }

  // Strict hardcoded HTTPS URL to Open-Meteo (prevents any SSRF)
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', lat.toFixed(4));
  url.searchParams.set('longitude', lng.toFixed(4));
  url.searchParams.set(
    'current',
    'temperature_2m,rain,wind_speed_10m,weather_code'
  );
  url.searchParams.set('hourly', 'visibility');
  url.searchParams.set('forecast_days', '1');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);

  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);

    if (!response.ok) {
      throw new Error(`Open-Meteo HTTP ${response.status}`);
    }

    const json = (await response.json()) as {
      current?: {
        temperature_2m?: number;
        rain?: number;
        wind_speed_10m?: number;
        weather_code?: number;
        time?: string;
      };
      hourly?: {
        visibility?: number[];
      };
    };

    const temp = Number(json.current?.temperature_2m ?? 22);
    const rain = Number(json.current?.rain ?? 0);
    const wind = Number(json.current?.wind_speed_10m ?? 10);
    const wmoCode = Number(json.current?.weather_code ?? 0);
    const visMeters = Array.isArray(json.hourly?.visibility) && json.hourly.visibility.length > 0
      ? Number(json.hourly.visibility[0] ?? 10000)
      : 10000;
    const visibilityKm = Number(Math.max(0.2, Math.min(25, visMeters / 1000)).toFixed(1));

    const wmo = mapWmoCode(wmoCode);
    let fogCondition = wmo.fog;
    if (visibilityKm < 0.8) fogCondition = 'Dense Fog';
    else if (visibilityKm < 2.2) fogCondition = 'Moderate Fog';
    else if (visibilityKm < 5.0 && fogCondition === 'Clear') fogCondition = 'Light Mist';

    const rainScore = Math.min(0.45, rain / 18);
    const windScore = Math.min(0.25, Math.max(0, (wind - 25) / 50));
    const visScore = visibilityKm < 1 ? 0.55 : visibilityKm < 2.5 ? 0.35 : visibilityKm < 5 ? 0.15 : 0;
    const severityIndex = Number(
      Math.min(0.95, Math.max(0.02, Math.max(wmo.fogWeight, visScore) + rainScore + windScore)).toFixed(2)
    );
    const estimatedTravelTimeImpactMin = Math.round(severityIndex * 14);

    const telemetry: WeatherTelemetry = {
      source: 'Live Open-Meteo API',
      isLive: true,
      locationLabel,
      lat,
      lng,
      temperatureC: Number(temp.toFixed(1)),
      rainfallMm: Number(rain.toFixed(1)),
      windSpeedKmh: Number(wind.toFixed(1)),
      visibilityKm,
      fogCondition,
      weatherDescription: wmo.description,
      severityIndex,
      estimatedTravelTimeImpactMin,
      advisoryNote:
        'Live atmospheric conditions from Open-Meteo. Estimated travel-time sensitivity does not confirm weather as a verified railway delay cause.',
      observedAt: new Date().toISOString(),
    };

    weatherCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      data: telemetry,
    });
    return telemetry;
  } catch {
    clearTimeout(timer);
    const fallback = buildFallbackWeather(lat, lng, locationLabel);
    weatherCache.set(cacheKey, {
      expiresAt: Date.now() + 2 * 60 * 1000,
      data: fallback,
    });
    return fallback;
  }
}
