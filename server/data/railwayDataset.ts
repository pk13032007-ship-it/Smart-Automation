import {
  HistoricalRunRecord,
  PassengerNotification,
  PredictionHistoryEntry,
  Station,
  TrainRecord,
} from '../../src/types/railway.ts';

export const INITIAL_STATIONS: Station[] = [
  { code: 'NDLS', name: 'New Delhi', state: 'Delhi', lat: 28.6429, lng: 77.2191, zone: 'NR', platforms: 16 },
  { code: 'MTJ', name: 'Mathura Junction', state: 'Uttar Pradesh', lat: 27.4754, lng: 77.6742, zone: 'NCR', platforms: 10 },
  { code: 'KOTA', name: 'Kota Junction', state: 'Rajasthan', lat: 25.2233, lng: 75.8814, zone: 'WCR', platforms: 4 },
  { code: 'RTM', name: 'Ratlam Junction', state: 'Madhya Pradesh', lat: 23.3414, lng: 75.0488, zone: 'WR', platforms: 7 },
  { code: 'BRC', name: 'Vadodara Junction', state: 'Gujarat', lat: 22.3107, lng: 73.1812, zone: 'WR', platforms: 7 },
  { code: 'ST', name: 'Surat', state: 'Gujarat', lat: 21.205, lng: 72.841, zone: 'WR', platforms: 4 },
  { code: 'MMCT', name: 'Mumbai Central', state: 'Maharashtra', lat: 18.9696, lng: 72.8194, zone: 'WR', platforms: 9 },
  { code: 'CNB', name: 'Kanpur Central', state: 'Uttar Pradesh', lat: 26.4539, lng: 80.3512, zone: 'NCR', platforms: 10 },
  { code: 'PRYJ', name: 'Prayagraj Junction', state: 'Uttar Pradesh', lat: 25.4448, lng: 81.8305, zone: 'NCR', platforms: 10 },
  { code: 'DDU', name: 'Pt. DD Upadhyaya Jn', state: 'Uttar Pradesh', lat: 25.2817, lng: 83.1202, zone: 'ECR', platforms: 8 },
  { code: 'GAYA', name: 'Gaya Junction', state: 'Bihar', lat: 24.8034, lng: 85.0002, zone: 'ECR', platforms: 9 },
  { code: 'DHN', name: 'Dhanbad Junction', state: 'Jharkhand', lat: 23.7924, lng: 86.4293, zone: 'ECR', platforms: 8 },
  { code: 'HWH', name: 'Howrah Junction', state: 'West Bengal', lat: 22.5839, lng: 88.3426, zone: 'ER', platforms: 23 },
  { code: 'BSB', name: 'Varanasi Junction', state: 'Uttar Pradesh', lat: 25.3268, lng: 82.9862, zone: 'NR', platforms: 9 },
  { code: 'MAS', name: 'MGR Chennai Central', state: 'Tamil Nadu', lat: 13.0827, lng: 80.275, zone: 'SR', platforms: 17 },
  { code: 'KPD', name: 'Katpadi Junction', state: 'Tamil Nadu', lat: 12.9718, lng: 79.1382, zone: 'SR', platforms: 5 },
  { code: 'SBC', name: 'KSR Bengaluru', state: 'Karnataka', lat: 12.9781, lng: 77.5697, zone: 'SWR', platforms: 10 },
  { code: 'MYS', name: 'Mysuru Junction', state: 'Karnataka', lat: 12.3158, lng: 76.6458, zone: 'SWR', platforms: 6 },
  { code: 'AGC', name: 'Agra Cantt', state: 'Uttar Pradesh', lat: 27.1578, lng: 77.9896, zone: 'NCR', platforms: 6 },
  { code: 'GWL', name: 'Gwalior Junction', state: 'Madhya Pradesh', lat: 26.2145, lng: 78.1828, zone: 'NCR', platforms: 4 },
  { code: 'VGLJ', name: 'Virangana Lakshmibai Jhansi', state: 'Uttar Pradesh', lat: 25.4484, lng: 78.5546, zone: 'NCR', platforms: 8 },
  { code: 'BPL', name: 'Bhopal Junction', state: 'Madhya Pradesh', lat: 23.2687, lng: 77.4136, zone: 'WCR', platforms: 6 },
  { code: 'ADI', name: 'Ahmedabad Junction', state: 'Gujarat', lat: 23.0268, lng: 72.6009, zone: 'WR', platforms: 12 },
  { code: 'NGP', name: 'Nagpur Junction', state: 'Maharashtra', lat: 21.1522, lng: 79.0888, zone: 'CR', platforms: 8 },
  { code: 'BSP', name: 'Bilaspur Junction', state: 'Chhattisgarh', lat: 22.0631, lng: 82.1464, zone: 'SECR', platforms: 8 },
  { code: 'TATA', name: 'Tatanagar Junction', state: 'Jharkhand', lat: 22.769, lng: 86.1972, zone: 'SER', platforms: 5 },
  { code: 'CSMT', name: 'Chhatrapati Shivaji Maharaj T', state: 'Maharashtra', lat: 18.9398, lng: 72.8354, zone: 'CR', platforms: 18 },
  { code: 'PUNE', name: 'Pune Junction', state: 'Maharashtra', lat: 18.5289, lng: 73.8744, zone: 'CR', platforms: 6 },
  { code: 'SUR', name: 'Solapur', state: 'Maharashtra', lat: 17.6694, lng: 75.8935, zone: 'CR', platforms: 5 },
  { code: 'SC', name: 'Secunderabad Junction', state: 'Telangana', lat: 17.4344, lng: 78.5013, zone: 'SCR', platforms: 10 },
];

const todayIso = new Date().toISOString().slice(0, 10);

export function createInitialTrains(): TrainRecord[] {
  const now = new Date().toISOString();
  return [
    {
      trainNumber: '12952',
      trainName: 'Mumbai Tejas Rajdhani Express',
      category: 'Rajdhani Express',
      sourceCode: 'NDLS',
      sourceName: 'New Delhi',
      destinationCode: 'MMCT',
      destinationName: 'Mumbai Central',
      journeyDate: todayIso,
      scheduledDeparture: '16:55',
      scheduledArrival: '08:35',
      totalDistanceKm: 1386,
      operationalStatus: 'Delayed',
      dataSource: 'Simulated Demonstration Feed',
      currentStopIndex: 2, // Departed KOTA heading to RTM
      segmentProgress: 0.46,
      currentSpeedKmh: 104,
      averageSpeedKmh: 94,
      maxPermissibleSpeedKmh: 130,
      currentDelayMin: 22,
      congestionIndex: 0.52,
      currentLat: 24.358,
      currentLng: 75.498,
      lastUpdated: now,
      stops: [
        { stationCode: 'NDLS', stationName: 'New Delhi', lat: 28.6429, lng: 77.2191, distanceFromPrevKm: 0, cumulativeDistanceKm: 0, scheduledArrival: '16:55', scheduledDeparture: '16:55', scheduledStoppageMin: 0, dayOffset: 0, platform: 'PF 3', platformVerified: true, actualArrival: '16:55', actualDeparture: '16:58', observedDelayMin: 3 },
        { stationCode: 'MTJ', stationName: 'Mathura Junction', lat: 27.4754, lng: 77.6742, distanceFromPrevKm: 141, cumulativeDistanceKm: 141, scheduledArrival: '18:28', scheduledDeparture: '18:30', scheduledStoppageMin: 2, dayOffset: 0, platform: 'PF 2', platformVerified: true, actualArrival: '18:37', actualDeparture: '18:41', observedDelayMin: 11 },
        { stationCode: 'KOTA', stationName: 'Kota Junction', lat: 25.2233, lng: 75.8814, distanceFromPrevKm: 324, cumulativeDistanceKm: 465, scheduledArrival: '21:30', scheduledDeparture: '21:40', scheduledStoppageMin: 10, dayOffset: 0, platform: 'PF 1', platformVerified: true, actualArrival: '21:50', actualDeparture: '22:02', observedDelayMin: 22 },
        { stationCode: 'RTM', stationName: 'Ratlam Junction', lat: 23.3414, lng: 75.0488, distanceFromPrevKm: 266, cumulativeDistanceKm: 731, scheduledArrival: '00:25', scheduledDeparture: '00:28', scheduledStoppageMin: 3, dayOffset: 1, platform: 'PF 4', platformVerified: true },
        { stationCode: 'BRC', stationName: 'Vadodara Junction', lat: 22.3107, lng: 73.1812, distanceFromPrevKm: 262, cumulativeDistanceKm: 993, scheduledArrival: '03:40', scheduledDeparture: '03:50', scheduledStoppageMin: 10, dayOffset: 1, platform: 'PF 1', platformVerified: true },
        { stationCode: 'ST', stationName: 'Surat', lat: 21.205, lng: 72.841, distanceFromPrevKm: 130, cumulativeDistanceKm: 1123, scheduledArrival: '05:13', scheduledDeparture: '05:18', scheduledStoppageMin: 5, dayOffset: 1, platform: 'PF 2', platformVerified: false },
        { stationCode: 'MMCT', stationName: 'Mumbai Central', lat: 18.9696, lng: 72.8194, distanceFromPrevKm: 263, cumulativeDistanceKm: 1386, scheduledArrival: '08:35', scheduledDeparture: '08:35', scheduledStoppageMin: 0, dayOffset: 1, platform: 'PF 1', platformVerified: true },
      ],
      delayFactors: [
        {
          id: 'df-12952-1',
          category: 'Previous Station Delay',
          title: 'Carryover Departure Lag at Kota Junction',
          description: 'Train departed Kota Junction 22 min behind schedule following preceding freight clearance on the Nagda-Kota block.',
          verified: true,
          estimatedImpactMin: 14,
          sourceLabel: 'Verified Control Log (Simulated)',
        },
        {
          id: 'df-12952-2',
          category: 'Speed Restriction',
          title: 'Temporary Caution Order (75 km/h) near Shamgarh',
          description: 'Engineering track-tamping caution order along a 12 km stretch reduces section throughput.',
          verified: true,
          estimatedImpactMin: 6,
          sourceLabel: 'Verified Caution Order (Simulated)',
        },
        {
          id: 'df-12952-3',
          category: 'Track Congestion',
          title: 'Moderate Corridor Density Approaching Ratlam',
          description: 'Two mail trains ahead in the Nagda–Ratlam automatic signaling section may cause signal caution aspects.',
          verified: false,
          estimatedImpactMin: 5,
          sourceLabel: 'Model-Inferred Contributing Factor',
        },
      ],
    },
    {
      trainNumber: '12302',
      trainName: 'Howrah Rajdhani Express',
      category: 'Rajdhani Express',
      sourceCode: 'NDLS',
      sourceName: 'New Delhi',
      destinationCode: 'HWH',
      destinationName: 'Howrah Junction',
      journeyDate: todayIso,
      scheduledDeparture: '16:50',
      scheduledArrival: '09:55',
      totalDistanceKm: 1451,
      operationalStatus: 'Delayed',
      dataSource: 'Simulated Demonstration Feed',
      currentStopIndex: 2, // Departed PRYJ heading to DDU
      segmentProgress: 0.62,
      currentSpeedKmh: 76,
      averageSpeedKmh: 88,
      maxPermissibleSpeedKmh: 130,
      currentDelayMin: 58,
      congestionIndex: 0.78,
      currentLat: 25.344,
      currentLng: 82.63,
      lastUpdated: now,
      stops: [
        { stationCode: 'NDLS', stationName: 'New Delhi', lat: 28.6429, lng: 77.2191, distanceFromPrevKm: 0, cumulativeDistanceKm: 0, scheduledArrival: '16:50', scheduledDeparture: '16:50', scheduledStoppageMin: 0, dayOffset: 0, platform: 'PF 1', platformVerified: true, actualArrival: '16:50', actualDeparture: '17:04', observedDelayMin: 14 },
        { stationCode: 'CNB', stationName: 'Kanpur Central', lat: 26.4539, lng: 80.3512, distanceFromPrevKm: 440, cumulativeDistanceKm: 440, scheduledArrival: '21:35', scheduledDeparture: '21:40', scheduledStoppageMin: 5, dayOffset: 0, platform: 'PF 1', platformVerified: true, actualArrival: '22:18', actualDeparture: '22:26', observedDelayMin: 46 },
        { stationCode: 'PRYJ', stationName: 'Prayagraj Junction', lat: 25.4448, lng: 81.8305, distanceFromPrevKm: 194, cumulativeDistanceKm: 634, scheduledArrival: '23:43', scheduledDeparture: '23:45', scheduledStoppageMin: 2, dayOffset: 0, platform: 'PF 2', platformVerified: true, actualArrival: '00:39', actualDeparture: '00:43', observedDelayMin: 58 },
        { stationCode: 'DDU', stationName: 'Pt. DD Upadhyaya Jn', lat: 25.2817, lng: 83.1202, distanceFromPrevKm: 153, cumulativeDistanceKm: 787, scheduledArrival: '01:55', scheduledDeparture: '02:05', scheduledStoppageMin: 10, dayOffset: 1, platform: 'PF 3', platformVerified: true },
        { stationCode: 'GAYA', stationName: 'Gaya Junction', lat: 24.8034, lng: 85.0002, distanceFromPrevKm: 204, cumulativeDistanceKm: 991, scheduledArrival: '04:15', scheduledDeparture: '04:18', scheduledStoppageMin: 3, dayOffset: 1, platform: 'PF 1', platformVerified: false },
        { stationCode: 'DHN', stationName: 'Dhanbad Junction', lat: 23.7924, lng: 86.4293, distanceFromPrevKm: 199, cumulativeDistanceKm: 1190, scheduledArrival: '06:33', scheduledDeparture: '06:38', scheduledStoppageMin: 5, dayOffset: 1, platform: 'PF 2', platformVerified: true },
        { stationCode: 'HWH', stationName: 'Howrah Junction', lat: 22.5839, lng: 88.3426, distanceFromPrevKm: 261, cumulativeDistanceKm: 1451, scheduledArrival: '09:55', scheduledDeparture: '09:55', scheduledStoppageMin: 0, dayOffset: 1, platform: 'PF 9', platformVerified: true },
      ],
      delayFactors: [
        {
          id: 'df-12302-1',
          category: 'Signal Waiting',
          title: 'Outer Signal Hold at Prayagraj Yard',
          description: 'Verified 18-minute detention at Mirzapur–Prayagraj crossover due to interlocking point maintenance.',
          verified: true,
          estimatedImpactMin: 18,
          sourceLabel: 'Verified Signaling Notice (Simulated)',
        },
        {
          id: 'df-12302-2',
          category: 'Previous Station Delay',
          title: 'Cumulative Kanpur–Prayagraj Section Deficit',
          description: 'Entered Prayagraj division 46 minutes late after cascading delays along Ghaziabad–Tundla corridor.',
          verified: true,
          estimatedImpactMin: 32,
          sourceLabel: 'Verified Control Log (Simulated)',
        },
        {
          id: 'df-12302-3',
          category: 'Track Congestion',
          title: 'High Evening Traffic Density Toward DDU',
          description: 'Dense coaching & freight corridor saturation on the Prayagraj–Pt. DD Upadhyaya trunk line.',
          verified: false,
          estimatedImpactMin: 11,
          sourceLabel: 'Model-Inferred Contributing Factor',
        },
        {
          id: 'df-12302-4',
          category: 'Weather Conditions',
          title: 'Reduced Night Visibility Along Gangetic Plain',
          description: 'Elevated humidity and patchy mist may prompt precautionary speed moderation if visibility drops.',
          verified: false,
          estimatedImpactMin: 7,
          sourceLabel: 'Environmental Correlation (Unverified Cause)',
        },
      ],
    },
    {
      trainNumber: '22436',
      trainName: 'Varanasi Vande Bharat Express',
      category: 'Vande Bharat Express',
      sourceCode: 'NDLS',
      sourceName: 'New Delhi',
      destinationCode: 'BSB',
      destinationName: 'Varanasi Junction',
      journeyDate: todayIso,
      scheduledDeparture: '06:00',
      scheduledArrival: '14:00',
      totalDistanceKm: 759,
      operationalStatus: 'On Time',
      dataSource: 'Simulated Demonstration Feed',
      currentStopIndex: 1, // Departed CNB heading to PRYJ
      segmentProgress: 0.55,
      currentSpeedKmh: 124,
      averageSpeedKmh: 108,
      maxPermissibleSpeedKmh: 130,
      currentDelayMin: 0,
      congestionIndex: 0.22,
      currentLat: 25.899,
      currentLng: 81.165,
      lastUpdated: now,
      stops: [
        { stationCode: 'NDLS', stationName: 'New Delhi', lat: 28.6429, lng: 77.2191, distanceFromPrevKm: 0, cumulativeDistanceKm: 0, scheduledArrival: '06:00', scheduledDeparture: '06:00', scheduledStoppageMin: 0, dayOffset: 0, platform: 'PF 16', platformVerified: true, actualArrival: '06:00', actualDeparture: '06:00', observedDelayMin: 0 },
        { stationCode: 'CNB', stationName: 'Kanpur Central', lat: 26.4539, lng: 80.3512, distanceFromPrevKm: 440, cumulativeDistanceKm: 440, scheduledArrival: '10:08', scheduledDeparture: '10:10', scheduledStoppageMin: 2, dayOffset: 0, platform: 'PF 1', platformVerified: true, actualArrival: '10:07', actualDeparture: '10:10', observedDelayMin: 0 },
        { stationCode: 'PRYJ', stationName: 'Prayagraj Junction', lat: 25.4448, lng: 81.8305, distanceFromPrevKm: 194, cumulativeDistanceKm: 634, scheduledArrival: '12:08', scheduledDeparture: '12:10', scheduledStoppageMin: 2, dayOffset: 0, platform: 'PF 1', platformVerified: true },
        { stationCode: 'BSB', stationName: 'Varanasi Junction', lat: 25.3268, lng: 82.9862, distanceFromPrevKm: 125, cumulativeDistanceKm: 759, scheduledArrival: '14:00', scheduledDeparture: '14:00', scheduledStoppageMin: 0, dayOffset: 0, platform: 'PF 5', platformVerified: true },
      ],
      delayFactors: [
        {
          id: 'df-22436-1',
          category: 'Operational Stoppage',
          title: 'Nominal Priority Corridor Clearance',
          description: 'Train holding green-corridor signal blocks with high-acceleration electric multiple unit performance.',
          verified: true,
          estimatedImpactMin: 0,
          sourceLabel: 'Verified Control Log (Simulated)',
        },
      ],
    },
    {
      trainNumber: '12007',
      trainName: 'Mysuru Shatabdi Express',
      category: 'Shatabdi Express',
      sourceCode: 'MAS',
      sourceName: 'MGR Chennai Central',
      destinationCode: 'MYS',
      destinationName: 'Mysuru Junction',
      journeyDate: todayIso,
      scheduledDeparture: '06:00',
      scheduledArrival: '13:00',
      totalDistanceKm: 500,
      operationalStatus: 'Running',
      dataSource: 'Simulated Demonstration Feed',
      currentStopIndex: 1, // Departed KPD heading to SBC
      segmentProgress: 0.68,
      currentSpeedKmh: 98,
      averageSpeedKmh: 86,
      maxPermissibleSpeedKmh: 110,
      currentDelayMin: 8,
      congestionIndex: 0.35,
      currentLat: 12.976,
      currentLng: 78.071,
      lastUpdated: now,
      stops: [
        { stationCode: 'MAS', stationName: 'MGR Chennai Central', lat: 13.0827, lng: 80.275, distanceFromPrevKm: 0, cumulativeDistanceKm: 0, scheduledArrival: '06:00', scheduledDeparture: '06:00', scheduledStoppageMin: 0, dayOffset: 0, platform: 'PF 4', platformVerified: true, actualArrival: '06:00', actualDeparture: '06:03', observedDelayMin: 3 },
        { stationCode: 'KPD', stationName: 'Katpadi Junction', lat: 12.9718, lng: 79.1382, distanceFromPrevKm: 130, cumulativeDistanceKm: 130, scheduledArrival: '07:38', scheduledDeparture: '07:40', scheduledStoppageMin: 2, dayOffset: 0, platform: 'PF 2', platformVerified: true, actualArrival: '07:45', actualDeparture: '07:48', observedDelayMin: 8 },
        { stationCode: 'SBC', stationName: 'KSR Bengaluru', lat: 12.9781, lng: 77.5697, distanceFromPrevKm: 232, cumulativeDistanceKm: 362, scheduledArrival: '10:50', scheduledDeparture: '11:00', scheduledStoppageMin: 10, dayOffset: 0, platform: 'PF 7', platformVerified: true },
        { stationCode: 'MYS', stationName: 'Mysuru Junction', lat: 12.3158, lng: 76.6458, distanceFromPrevKm: 138, cumulativeDistanceKm: 500, scheduledArrival: '13:00', scheduledDeparture: '13:00', scheduledStoppageMin: 0, dayOffset: 0, platform: 'PF 1', platformVerified: false },
      ],
      delayFactors: [
        {
          id: 'df-12007-1',
          category: 'Extended Station Halt',
          title: 'Slightly Extended Boarding Halt at Katpadi',
          description: 'Door closing clearance added 3 minutes over scheduled 2-minute halt.',
          verified: true,
          estimatedImpactMin: 5,
          sourceLabel: 'Verified Station Log (Simulated)',
        },
        {
          id: 'df-12007-2',
          category: 'Track Congestion',
          title: 'Suburban Approach Traffic Near Krishnarajapuram',
          description: 'Bengaluru commuter rail merge window may hold express speed slightly.',
          verified: false,
          estimatedImpactMin: 4,
          sourceLabel: 'Model-Inferred Contributing Factor',
        },
      ],
    },
    {
      trainNumber: '12002',
      trainName: 'Bhopal Shatabdi Express',
      category: 'Shatabdi Express',
      sourceCode: 'NDLS',
      sourceName: 'New Delhi',
      destinationCode: 'BPL',
      destinationName: 'Bhopal Junction',
      journeyDate: todayIso,
      scheduledDeparture: '06:00',
      scheduledArrival: '14:25',
      totalDistanceKm: 702,
      operationalStatus: 'On Time',
      dataSource: 'Simulated Demonstration Feed',
      currentStopIndex: 2, // Departed GWL heading to VGLJ
      segmentProgress: 0.38,
      currentSpeedKmh: 134,
      averageSpeedKmh: 112,
      maxPermissibleSpeedKmh: 150,
      currentDelayMin: 2,
      congestionIndex: 0.18,
      currentLat: 25.923,
      currentLng: 78.324,
      lastUpdated: now,
      stops: [
        { stationCode: 'NDLS', stationName: 'New Delhi', lat: 28.6429, lng: 77.2191, distanceFromPrevKm: 0, cumulativeDistanceKm: 0, scheduledArrival: '06:00', scheduledDeparture: '06:00', scheduledStoppageMin: 0, dayOffset: 0, platform: 'PF 1', platformVerified: true, actualArrival: '06:00', actualDeparture: '06:00', observedDelayMin: 0 },
        { stationCode: 'AGC', stationName: 'Agra Cantt', lat: 27.1578, lng: 77.9896, distanceFromPrevKm: 195, cumulativeDistanceKm: 195, scheduledArrival: '07:50', scheduledDeparture: '07:55', scheduledStoppageMin: 5, dayOffset: 0, platform: 'PF 1', platformVerified: true, actualArrival: '07:51', actualDeparture: '07:57', observedDelayMin: 2 },
        { stationCode: 'GWL', stationName: 'Gwalior Junction', lat: 26.2145, lng: 78.1828, distanceFromPrevKm: 118, cumulativeDistanceKm: 313, scheduledArrival: '09:13', scheduledDeparture: '09:18', scheduledStoppageMin: 5, dayOffset: 0, platform: 'PF 2', platformVerified: true, actualArrival: '09:15', actualDeparture: '09:20', observedDelayMin: 2 },
        { stationCode: 'VGLJ', stationName: 'Virangana Lakshmibai Jhansi', lat: 25.4484, lng: 78.5546, distanceFromPrevKm: 97, cumulativeDistanceKm: 410, scheduledArrival: '10:40', scheduledDeparture: '10:48', scheduledStoppageMin: 8, dayOffset: 0, platform: 'PF 1', platformVerified: true },
        { stationCode: 'BPL', stationName: 'Bhopal Junction', lat: 23.2687, lng: 77.4136, distanceFromPrevKm: 292, cumulativeDistanceKm: 702, scheduledArrival: '14:25', scheduledDeparture: '14:25', scheduledStoppageMin: 0, dayOffset: 0, platform: 'PF 1', platformVerified: true },
      ],
      delayFactors: [
        {
          id: 'df-12002-1',
          category: 'Operational Stoppage',
          title: 'High-Speed Corridor Running Nominal',
          description: 'Operating above average schedule speed on the fenced 150 km/h Agra–Jhansi corridor.',
          verified: true,
          estimatedImpactMin: 0,
          sourceLabel: 'Verified Control Log (Simulated)',
        },
      ],
    },
    {
      trainNumber: '12009',
      trainName: 'Mumbai–Ahmedabad Shatabdi',
      category: 'Shatabdi Express',
      sourceCode: 'MMCT',
      sourceName: 'Mumbai Central',
      destinationCode: 'ADI',
      destinationName: 'Ahmedabad Junction',
      journeyDate: todayIso,
      scheduledDeparture: '06:20',
      scheduledArrival: '12:45',
      totalDistanceKm: 493,
      operationalStatus: 'Delayed',
      dataSource: 'Simulated Demonstration Feed',
      currentStopIndex: 1, // Departed ST heading to BRC
      segmentProgress: 0.51,
      currentSpeedKmh: 92,
      averageSpeedKmh: 90,
      maxPermissibleSpeedKmh: 130,
      currentDelayMin: 16,
      congestionIndex: 0.48,
      currentLat: 21.768,
      currentLng: 73.014,
      lastUpdated: now,
      stops: [
        { stationCode: 'MMCT', stationName: 'Mumbai Central', lat: 18.9696, lng: 72.8194, distanceFromPrevKm: 0, cumulativeDistanceKm: 0, scheduledArrival: '06:20', scheduledDeparture: '06:20', scheduledStoppageMin: 0, dayOffset: 0, platform: 'PF 2', platformVerified: true, actualArrival: '06:20', actualDeparture: '06:29', observedDelayMin: 9 },
        { stationCode: 'ST', stationName: 'Surat', lat: 21.205, lng: 72.841, distanceFromPrevKm: 263, cumulativeDistanceKm: 263, scheduledArrival: '09:30', scheduledDeparture: '09:35', scheduledStoppageMin: 5, dayOffset: 0, platform: 'PF 1', platformVerified: true, actualArrival: '09:46', actualDeparture: '09:51', observedDelayMin: 16 },
        { stationCode: 'BRC', stationName: 'Vadodara Junction', lat: 22.3107, lng: 73.1812, distanceFromPrevKm: 130, cumulativeDistanceKm: 393, scheduledArrival: '11:02', scheduledDeparture: '11:07', scheduledStoppageMin: 5, dayOffset: 0, platform: 'PF 3', platformVerified: true },
        { stationCode: 'ADI', stationName: 'Ahmedabad Junction', lat: 23.0268, lng: 72.6009, distanceFromPrevKm: 100, cumulativeDistanceKm: 493, scheduledArrival: '12:45', scheduledDeparture: '12:45', scheduledStoppageMin: 0, dayOffset: 0, platform: 'PF 1', platformVerified: true },
      ],
      delayFactors: [
        {
          id: 'df-12009-1',
          category: 'Signal Waiting',
          title: 'Suburban Junction Clearance at Borivali–Virar',
          description: 'Verified 9-minute platform departure hold for suburban EMU peak crossover.',
          verified: true,
          estimatedImpactMin: 9,
          sourceLabel: 'Verified Control Log (Simulated)',
        },
        {
          id: 'df-12009-2',
          category: 'Track Congestion',
          title: 'High-Density Freight Merge North of Surat',
          description: 'Dedicated freight corridor feeder merge increases cautionary spacing near Bharuch.',
          verified: false,
          estimatedImpactMin: 6,
          sourceLabel: 'Model-Inferred Contributing Factor',
        },
      ],
    },
    {
      trainNumber: '12810',
      trainName: 'Howrah–Mumbai Mail Express',
      category: 'Mail Express',
      sourceCode: 'HWH',
      sourceName: 'Howrah Junction',
      destinationCode: 'CSMT',
      destinationName: 'Chhatrapati Shivaji Maharaj T',
      journeyDate: todayIso,
      scheduledDeparture: '19:50',
      scheduledArrival: '04:25',
      totalDistanceKm: 1968,
      operationalStatus: 'Delayed',
      dataSource: 'Simulated Demonstration Feed',
      currentStopIndex: 2, // Departed BSP heading to NGP
      segmentProgress: 0.34,
      currentSpeedKmh: 68,
      averageSpeedKmh: 72,
      maxPermissibleSpeedKmh: 110,
      currentDelayMin: 74,
      congestionIndex: 0.82,
      currentLat: 21.753,
      currentLng: 81.106,
      lastUpdated: now,
      stops: [
        { stationCode: 'HWH', stationName: 'Howrah Junction', lat: 22.5839, lng: 88.3426, distanceFromPrevKm: 0, cumulativeDistanceKm: 0, scheduledArrival: '19:50', scheduledDeparture: '19:50', scheduledStoppageMin: 0, dayOffset: 0, platform: 'PF 21', platformVerified: true, actualArrival: '19:50', actualDeparture: '20:15', observedDelayMin: 25 },
        { stationCode: 'TATA', stationName: 'Tatanagar Junction', lat: 22.769, lng: 86.1972, distanceFromPrevKm: 249, cumulativeDistanceKm: 249, scheduledArrival: '23:30', scheduledDeparture: '23:38', scheduledStoppageMin: 8, dayOffset: 0, platform: 'PF 3', platformVerified: true, actualArrival: '00:22', actualDeparture: '00:34', observedDelayMin: 56 },
        { stationCode: 'BSP', stationName: 'Bilaspur Junction', lat: 22.0631, lng: 82.1464, distanceFromPrevKm: 468, cumulativeDistanceKm: 717, scheduledArrival: '06:55', scheduledDeparture: '07:10', scheduledStoppageMin: 15, dayOffset: 1, platform: 'PF 2', platformVerified: true, actualArrival: '08:04', actualDeparture: '08:24', observedDelayMin: 74 },
        { stationCode: 'NGP', stationName: 'Nagpur Junction', lat: 21.1522, lng: 79.0888, distanceFromPrevKm: 412, cumulativeDistanceKm: 1129, scheduledArrival: '13:55', scheduledDeparture: '14:05', scheduledStoppageMin: 10, dayOffset: 1, platform: 'PF 1', platformVerified: false },
        { stationCode: 'CSMT', stationName: 'Chhatrapati Shivaji Maharaj T', lat: 18.9398, lng: 72.8354, distanceFromPrevKm: 839, cumulativeDistanceKm: 1968, scheduledArrival: '04:25', scheduledDeparture: '04:25', scheduledStoppageMin: 0, dayOffset: 2, platform: 'PF 14', platformVerified: true },
      ],
      delayFactors: [
        {
          id: 'df-12810-1',
          category: 'Speed Restriction',
          title: 'Permanent & Temporary Engineering Blocks (Chakradharpur–Bilaspur)',
          description: 'Verified third-line girder installation engineering block enforced 45 km/h speed limit.',
          verified: true,
          estimatedImpactMin: 42,
          sourceLabel: 'Verified Engineering Bulletin (Simulated)',
        },
        {
          id: 'df-12810-2',
          category: 'Extended Station Halt',
          title: 'Watering & Crew Relief Extension at Bilaspur',
          description: 'Extended halt duration (+5 min over 15-min schedule) for rake servicing.',
          verified: true,
          estimatedImpactMin: 18,
          sourceLabel: 'Verified Yard Report (Simulated)',
        },
        {
          id: 'df-12810-3',
          category: 'Track Congestion',
          title: 'Heavy Mineral Freight Traffic in SECR Corridor',
          description: 'Coal & steel freight rake density between Bilaspur and Durg may sustain moderate signal checks.',
          verified: false,
          estimatedImpactMin: 14,
          sourceLabel: 'Model-Inferred Contributing Factor',
        },
      ],
    },
    {
      trainNumber: '12702',
      trainName: 'Hussainsagar Superfast Express',
      category: 'Superfast Express',
      sourceCode: 'SC',
      sourceName: 'Secunderabad Junction',
      destinationCode: 'CSMT',
      destinationName: 'Chhatrapati Shivaji Maharaj T',
      journeyDate: todayIso,
      scheduledDeparture: '14:50',
      scheduledArrival: '04:55',
      totalDistanceKm: 790,
      operationalStatus: 'Cancelled',
      dataSource: 'Simulated Demonstration Feed',
      currentStopIndex: 0,
      segmentProgress: 0,
      currentSpeedKmh: 0,
      averageSpeedKmh: 62,
      maxPermissibleSpeedKmh: 110,
      currentDelayMin: 0,
      congestionIndex: 0.4,
      currentLat: 17.4344,
      currentLng: 78.5013,
      lastUpdated: now,
      stops: [
        { stationCode: 'SC', stationName: 'Secunderabad Junction', lat: 17.4344, lng: 78.5013, distanceFromPrevKm: 0, cumulativeDistanceKm: 0, scheduledArrival: '14:50', scheduledDeparture: '14:50', scheduledStoppageMin: 0, dayOffset: 0, platform: 'PF 4', platformVerified: true },
        { stationCode: 'SUR', stationName: 'Solapur', lat: 17.6694, lng: 75.8935, distanceFromPrevKm: 332, cumulativeDistanceKm: 332, scheduledArrival: '21:10', scheduledDeparture: '21:15', scheduledStoppageMin: 5, dayOffset: 0, platform: 'PF 2', platformVerified: false },
        { stationCode: 'PUNE', stationName: 'Pune Junction', lat: 18.5289, lng: 73.8744, distanceFromPrevKm: 266, cumulativeDistanceKm: 598, scheduledArrival: '01:20', scheduledDeparture: '01:25', scheduledStoppageMin: 5, dayOffset: 1, platform: 'PF 3', platformVerified: false },
        { stationCode: 'CSMT', stationName: 'Chhatrapati Shivaji Maharaj T', lat: 18.9398, lng: 72.8354, distanceFromPrevKm: 192, cumulativeDistanceKm: 790, scheduledArrival: '04:55', scheduledDeparture: '04:55', scheduledStoppageMin: 0, dayOffset: 1, platform: 'PF 11', platformVerified: false },
      ],
      delayFactors: [
        {
          id: 'df-12702-1',
          category: 'Operational Stoppage',
          title: 'Service Cancelled Due to Non-Interlocking Block (Solapur Division)',
          description: 'Verified cancellation notice issued for today due to yard remodeling and signal commissioning at Daund–Solapur section.',
          verified: true,
          estimatedImpactMin: 0,
          sourceLabel: 'Verified Operations Bulletin (Simulated)',
        },
      ],
    },
  ];
}

// Deterministic pseudo-random generator for reproducible historical training samples
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function generateHistoricalDataset(): HistoricalRunRecord[] {
  const rand = seededRandom(42079);
  const months = ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const trainMeta = [
    { trainNumber: '12952', routeName: 'NDLS–MMCT', stations: ['MTJ', 'KOTA', 'RTM', 'BRC', 'ST'], baseCongestion: 0.42, baseSpeed: 98 },
    { trainNumber: '12302', routeName: 'NDLS–HWH', stations: ['CNB', 'PRYJ', 'DDU', 'GAYA', 'DHN'], baseCongestion: 0.65, baseSpeed: 88 },
    { trainNumber: '22436', routeName: 'NDLS–BSB', stations: ['CNB', 'PRYJ', 'BSB'], baseCongestion: 0.22, baseSpeed: 112 },
    { trainNumber: '12007', routeName: 'MAS–MYS', stations: ['KPD', 'SBC', 'MYS'], baseCongestion: 0.34, baseSpeed: 86 },
    { trainNumber: '12002', routeName: 'NDLS–BPL', stations: ['AGC', 'GWL', 'VGLJ', 'BPL'], baseCongestion: 0.25, baseSpeed: 110 },
    { trainNumber: '12009', routeName: 'MMCT–ADI', stations: ['ST', 'BRC', 'ADI'], baseCongestion: 0.48, baseSpeed: 90 },
    { trainNumber: '12810', routeName: 'HWH–CSMT', stations: ['TATA', 'BSP', 'NGP'], baseCongestion: 0.74, baseSpeed: 71 },
  ];

  const records: HistoricalRunRecord[] = [];
  let idx = 1;

  for (const month of months) {
    // Seasonal weather severity (monsoon Jul-Aug, winter fog Nov-Dec)
    const seasonalWeather =
      month === 'Jul' || month === 'Aug' ? 0.58 : month === 'Nov' || month === 'Dec' ? 0.64 : 0.22;

    for (let run = 0; run < 5; run++) {
      for (const t of trainMeta) {
        const stationCode = t.stations[Math.floor(rand() * t.stations.length)];
        const prevDelayMin = Math.max(0, Math.round((rand() * 48 + t.baseCongestion * 28 - 10) * 10) / 10);
        const speedRatio = Number((0.72 + rand() * 0.46).toFixed(2)); // currentSpeed / avgSpeed
        const distanceRemainingKm = Math.round(90 + rand() * 520);
        const stoppageMin = [2, 3, 5, 8, 10, 15][Math.floor(rand() * 6)];
        const congestionIndex = Math.min(0.98, Math.max(0.08, Number((t.baseCongestion + (rand() - 0.5) * 0.34).toFixed(2))));
        const weatherSeverity = Math.min(0.95, Math.max(0.05, Number((seasonalWeather + (rand() - 0.45) * 0.35).toFixed(2))));
        const hourOfDay = Math.floor(rand() * 24);
        const peakHourPenalty = (hourOfDay >= 7 && hourOfDay <= 10) || (hourOfDay >= 18 && hourOfDay <= 22) ? 4.2 : 0.6;

        // Ground-truth physical + operational delay relationship with realistic stochastic noise
        const speedImpact = (1 - speedRatio) * (distanceRemainingKm / 12.5);
        const recoveryAllowance = Math.min(prevDelayMin * 0.22, (distanceRemainingKm / 180) * 3.8);
        const stoppageImpact = Math.max(0, stoppageMin - 4) * 0.45;
        const congestionImpact = congestionIndex * 16.5;
        const weatherImpact = weatherSeverity * 12.2;
        const noise = (rand() - 0.5) * 5.2;

        const actualDelayMin = Math.max(
          0,
          Math.round(
            (prevDelayMin * 0.86 +
              speedImpact +
              congestionImpact +
              weatherImpact +
              stoppageImpact +
              peakHourPenalty -
              recoveryAllowance +
              noise) *
              10
          ) / 10
        );

        const dayNum = String(Math.min(28, 3 + run * 5)).padStart(2, '0');
        const monthNum = String(months.indexOf(month) + 5).padStart(2, '0');

        records.push({
          id: `hist-${idx++}`,
          trainNumber: t.trainNumber,
          date: `2026-${monthNum}-${dayNum}`,
          month,
          routeName: t.routeName,
          stationCode,
          prevDelayMin,
          speedRatio,
          distanceRemainingKm,
          stoppageMin,
          congestionIndex,
          weatherSeverity,
          hourOfDay,
          scheduledDelayMin: 0,
          actualDelayMin,
          predictedDelayMin: actualDelayMin, // populated after model training
          avgSpeedKmh: Math.round(t.baseSpeed * speedRatio),
        });
      }
    }
  }

  return records;
}

export function createInitialNotifications(): PassengerNotification[] {
  const now = Date.now();
  return [
    {
      id: 'ntf-1',
      trainNumber: '12302',
      trainName: 'Howrah Rajdhani Express',
      type: 'Train Running Late',
      severity: 'critical',
      title: '12302 Howrah Rajdhani delayed by 58 min',
      message:
        'Departed Prayagraj Junction 58 min late following verified yard signal detention. Updated ETA for Pt. DD Upadhyaya Jn is recalculated dynamically.',
      channel: 'In-App',
      verifiedOperational: true,
      createdAt: new Date(now - 4 * 60 * 1000).toISOString(),
      read: false,
    },
    {
      id: 'ntf-2',
      trainNumber: '12810',
      trainName: 'Howrah–Mumbai Mail Express',
      type: 'Updated Arrival Time',
      severity: 'critical',
      title: '12810 Mail Express revised ETA for Nagpur Junction',
      message:
        'Due to verified engineering caution order in Bilaspur division, expected arrival at Nagpur Junction is revised by +74 min.',
      channel: 'Simulated SMS',
      recipient: '+91-98XXX-XX210 (Demo)',
      verifiedOperational: true,
      createdAt: new Date(now - 9 * 60 * 1000).toISOString(),
      read: false,
    },
    {
      id: 'ntf-3',
      trainNumber: '12702',
      trainName: 'Hussainsagar Superfast Express',
      type: 'Train Cancelled',
      severity: 'critical',
      title: '12702 Hussainsagar Express Cancelled Today',
      message:
        'Verified cancellation issued due to non-interlocking yard remodeling work in Solapur division. Automatic refund rules apply.',
      channel: 'Simulated Email',
      recipient: 'passenger.demo@example.com',
      verifiedOperational: true,
      createdAt: new Date(now - 26 * 60 * 1000).toISOString(),
      read: false,
    },
    {
      id: 'ntf-4',
      trainNumber: '12952',
      trainName: 'Mumbai Tejas Rajdhani Express',
      type: 'Platform Change',
      severity: 'warning',
      title: 'Verified Platform Allocation: Ratlam Junction PF 4',
      message:
        'Ratlam Junction arrival confirmed on Platform 4 (verified operational allocation). Expected delay currently ~22 min.',
      channel: 'In-App',
      verifiedOperational: true,
      createdAt: new Date(now - 14 * 60 * 1000).toISOString(),
      read: false,
    },
    {
      id: 'ntf-5',
      trainNumber: '12007',
      trainName: 'Mysuru Shatabdi Express',
      type: 'Train Approaching',
      severity: 'info',
      title: '12007 Mysuru Shatabdi approaching KSR Bengaluru',
      message:
        'Train is within final 75 km of KSR Bengaluru (SBC) running at 98 km/h. Minor delay of ~8 min expected.',
      channel: 'Simulated SMS',
      recipient: '+91-97XXX-XX845 (Demo)',
      verifiedOperational: true,
      createdAt: new Date(now - 6 * 60 * 1000).toISOString(),
      read: true,
    },
    {
      id: 'ntf-6',
      trainNumber: '12009',
      trainName: 'Mumbai–Ahmedabad Shatabdi',
      type: 'Train Rescheduled',
      severity: 'warning',
      title: '12009 Shatabdi revised corridor slot north of Surat',
      message:
        'Minor rescheduling of approach slot into Vadodara Junction (+16 min). Expected partial time recovery before Ahmedabad.',
      channel: 'In-App',
      verifiedOperational: false,
      createdAt: new Date(now - 18 * 60 * 1000).toISOString(),
      read: true,
    },
  ];
}

export function createInitialPredictionHistory(): PredictionHistoryEntry[] {
  const now = Date.now();
  return [
    {
      id: 'pred-101',
      timestamp: new Date(now - 15 * 60 * 1000).toISOString(),
      trainNumber: '12952',
      trainName: 'Mumbai Tejas Rajdhani Express',
      nextStationCode: 'RTM',
      scheduledEta: '00:25',
      predictedEta: '00:48',
      expectedDelayMin: 23,
      confidencePercent: 91,
      primaryModel: 'Ensemble (RF + XGBoost + GBDT + AR1)',
    },
    {
      id: 'pred-102',
      timestamp: new Date(now - 11 * 60 * 1000).toISOString(),
      trainNumber: '12302',
      trainName: 'Howrah Rajdhani Express',
      nextStationCode: 'DDU',
      scheduledEta: '01:55',
      predictedEta: '02:56',
      expectedDelayMin: 61,
      confidencePercent: 86,
      primaryModel: 'Ensemble (RF + XGBoost + GBDT + AR1)',
    },
    {
      id: 'pred-103',
      timestamp: new Date(now - 7 * 60 * 1000).toISOString(),
      trainNumber: '22436',
      trainName: 'Varanasi Vande Bharat Express',
      nextStationCode: 'PRYJ',
      scheduledEta: '12:08',
      predictedEta: '12:08',
      expectedDelayMin: 0,
      confidencePercent: 95,
      primaryModel: 'Ensemble (RF + XGBoost + GBDT + AR1)',
    },
    {
      id: 'pred-104',
      timestamp: new Date(now - 3 * 60 * 1000).toISOString(),
      trainNumber: '12810',
      trainName: 'Howrah–Mumbai Mail Express',
      nextStationCode: 'NGP',
      scheduledEta: '13:55',
      predictedEta: '15:14',
      expectedDelayMin: 79,
      confidencePercent: 82,
      primaryModel: 'Ensemble (RF + XGBoost + GBDT + AR1)',
    },
  ];
}
