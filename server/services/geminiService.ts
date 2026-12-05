import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { TrainEtaForecastResponse } from '../../src/types/railway.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add a valid Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildTrainContextSummary(forecast: TrainEtaForecastResponse): string {
  const { train, nextStation, weather, algorithms, featureContributions } = forecast;
  const verifiedCauses = train.delayFactors
    .filter((f) => f.verified)
    .map((f) => `- [VERIFIED] ${f.category}: ${f.title} (~${f.estimatedImpactMin} min) — ${f.description}`)
    .join('\n');
  const possibleFactors = train.delayFactors
    .filter((f) => !f.verified)
    .map((f) => `- [POSSIBLE / UNVERIFIED] ${f.category}: ${f.title} (~${f.estimatedImpactMin} min) — ${f.description}`)
    .join('\n');

  const modelSummary = algorithms
    .map((a) => `${a.model}: +${a.predictedDelayMin} min (Val RMSE: ${a.validationRmse} min)`)
    .join('; ');

  const featureSummary = featureContributions
    .map((fc) => `${fc.feature}: ${fc.impactMin >= 0 ? '+' : ''}${fc.impactMin} min (${fc.detail})`)
    .join('; ');

  return [
    `Train: ${train.trainNumber} ${train.trainName} (${train.category})`,
    `Route: ${train.sourceName} (${train.sourceCode}) to ${train.destinationName} (${train.destinationCode}), Total Distance: ${train.totalDistanceKm} km`,
    `Telemetry Source: ${train.dataSource}`,
    `Operational Status: ${train.operationalStatus}`,
    `Current Speed: ${train.currentSpeedKmh} km/h (Average schedule speed: ${train.averageSpeedKmh} km/h)`,
    `Next Station: ${nextStation ? `${nextStation.stationName} (${nextStation.stationCode})` : 'Terminus'}`,
    `Scheduled Next ETA: ${forecast.scheduledNextEta} | AI-Predicted ETA: ${forecast.predictedNextEta} | Expected Delay: ${forecast.expectedDelayMin} min`,
    `Distance to Next Station: ${forecast.distanceToNextStationKm} km | Remaining Route Distance: ${forecast.remainingDistanceKm} km`,
    `Expected Recovery Potential over Remaining Route: ${forecast.expectedRecoveryMin} min`,
    `Model Validation Confidence: ${forecast.confidencePercent !== null ? `${forecast.confidencePercent}% (${forecast.confidenceBasis})` : forecast.confidenceBasis}`,
    `ML Ensemble Breakdown: ${modelSummary}`,
    `Key Feature Contributions: ${featureSummary}`,
    `Weather (${weather.source}): ${weather.temperatureC}°C, Rain ${weather.rainfallMm} mm, Wind ${weather.windSpeedKmh} km/h, Visibility ${weather.visibilityKm} km, Condition: ${weather.fogCondition} (Est. sensitivity: ${weather.estimatedTravelTimeImpactMin} min — NOTE: not a verified delay cause)`,
    `Verified Operational Delay Causes:\n${verifiedCauses || 'None reported'}`,
    `Possible Contributing Factors (Unverified):\n${possibleFactors || 'None reported'}`,
  ].join('\n');
}

export async function generateDelayExplanation(forecast: TrainEtaForecastResponse): Promise<string> {
  const ai = getGeminiClient();
  const context = buildTrainContextSummary(forecast);

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Analyze the following train operational telemetry and dynamic ML ETA forecast, then produce a crisp, structured railway operations & passenger briefing (3 short paragraphs, under 180 words total).

Rules:
1. Strictly distinguish between VERIFIED operational delay causes and POSSIBLE contributing factors (such as corridor congestion or weather sensitivity). Never claim weather caused the delay unless explicitly verified.
2. Explain the predicted ETA, recovery outlook, and what passengers should expect at upcoming stations.
3. Acknowledge clearly that train movement telemetry is from a simulated demonstration feed while weather is live if noted.

Data:
${context}`,
    config: {
      systemInstruction:
        'You are a senior railway operations analyst and passenger communications specialist for RailETA AI. Be factual, concise, transparent about verified vs unverified factors, and avoid filler.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini returned an empty delay explanation.');
  }
  return text.trim();
}

export async function answerPassengerQuestion(
  forecast: TrainEtaForecastResponse,
  question: string
): Promise<string> {
  const ai = getGeminiClient();
  const context = buildTrainContextSummary(forecast);
  const upcomingList = forecast.stationForecasts
    .filter((s) => s.status !== 'Departed')
    .map(
      (s) =>
        `${s.stationCode} (${s.stationName}): Sched ${s.scheduledArrival}, Pred ${s.predictedArrival} (+${s.expectedDelayMin}m), ${s.platform} (${s.platformVerified ? 'Verified' : 'Unverified'})`
    )
    .join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Passenger Question: "${question}"

Current Train Context:
${context}

Upcoming Station Forecasts:
${upcomingList}`,
    config: {
      systemInstruction:
        'You are the RailETA AI Passenger Assistant. Answer the passenger question directly in 2-4 clear sentences using only the provided train schedule, ML ETA forecast, and verified platform/operational details. If a platform is marked Unverified, state that platform allocation is tentative. Never invent live railway facts outside the provided data.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini returned an empty passenger response.');
  }
  return text.trim();
}
