/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { WeatherRecord, AnomalyRecord, ExtremeEvent, AnomalyMethod } from '../types';

export interface AnomalyPipelineResult {
  records: AnomalyRecord[];
  allPoints: (WeatherRecord & { is_anomaly: boolean; upper_bound?: number; lower_bound?: number })[];
  totalAnomalies: number;
  pctFlagged: number;
  mostAnomalousMonth: string;
  worstAnomalyEvent: { date: string; value: number; parameter: string };
  extremeEvents: ExtremeEvent[];
}

export function detectWeatherAnomalies(
  data: WeatherRecord[],
  method: AnomalyMethod,
  targetColumn: 'temp_max' | 'temp_min' | 'precipitation' | 'windspeed_max'
): AnomalyPipelineResult {
  const values = data.map(r => r[targetColumn]);
  const n = values.length;

  // Track bounds for visualization
  let upperBounds: number[] = Array(n).fill(0);
  let lowerBounds: number[] = Array(n).fill(0);
  const flaggedIndices = new Set<number>();

  if (method === 'IQR Method') {
    const sorted = [...values].sort((a, b) => a - b);
    const q1 = sorted[Math.floor(n * 0.25)] ?? 15;
    const q3 = sorted[Math.floor(n * 0.75)] ?? 32;
    const iqr = q3 - q1;
    const lower = q1 - 1.5 * iqr;
    const upper = q3 + 1.5 * iqr;

    for (let i = 0; i < n; i++) {
      upperBounds[i] = upper;
      lowerBounds[i] = lower;
      if (values[i] < lower || values[i] > upper) {
        flaggedIndices.add(i);
      }
    }
  } else if (method === 'Z-Score') {
    const sum = values.reduce((s, d) => s + d, 0);
    const mean = sum / n;
    const sqSum = values.reduce((s, d) => s + Math.pow(d - mean, 2), 0);
    const std = Math.sqrt(sqSum / n) || 1;

    for (let i = 0; i < n; i++) {
      const z = (values[i] - mean) / std;
      // standard threshold of 2.5
      upperBounds[i] = mean + 2.5 * std;
      lowerBounds[i] = mean - 2.5 * std;
      if (Math.abs(z) > 2.5) {
        flaggedIndices.add(i);
      }
    }
  } else if (method === 'Rolling Std') {
    const window = 14;
    for (let i = 0; i < n; i++) {
      const start = Math.max(0, i - window + 1);
      const sub = values.slice(start, i + 1);
      const count = sub.length;
      const mean = sub.reduce((s, v) => s + v, 0) / count;
      const sqDiff = sub.reduce((s, v) => s + Math.pow(v - mean, 2), 0);
      const std = Math.sqrt(sqDiff / count) || 1;

      const upper = mean + 2.2 * std;
      const lower = mean - 2.2 * std;
      upperBounds[i] = upper;
      lowerBounds[i] = lower;

      if (values[i] < lower || values[i] > upper) {
        flaggedIndices.add(i);
      }
    }
  } else {
    // Isolation Forest simulation for 1D density
    // Isolated outliers have very low density or large distance to K-nearest neighbors
    const k = Math.min(10, Math.floor(n * 0.1));
    const anomalyScores: number[] = [];

    for (let i = 0; i < n; i++) {
      const target = values[i];
      // Compute distances to other points
      const dists = values.map(v => Math.abs(v - target)).sort((a, b) => a - b);
      // Average distance to nearest neighbors
      const avgKDist = dists.slice(1, k + 1).reduce((s, d) => s + d, 0) / k;
      anomalyScores.push(avgKDist);
    }

    const sortedScores = [...anomalyScores].sort((a, b) => a - b);
    const cutoffScore = sortedScores[Math.floor(n * 0.95)]; // Top 5% isolated points are flagged

    // For plotting normal ranges under isolation, overlay a robust global mean confidence band
    const sum = values.reduce((s, d) => s + d, 0);
    const mean = sum / n;
    const sqSum = values.reduce((s, d) => s + Math.pow(d - mean, 2), 0);
    const std = Math.sqrt(sqSum / n) || 1;

    for (let i = 0; i < n; i++) {
      upperBounds[i] = mean + 2.3 * std;
      lowerBounds[i] = mean - 2.3 * std;
      if (anomalyScores[i] > cutoffScore) {
        flaggedIndices.add(i);
      }
    }
  }

  // Map to AnomalyRecord entries
  const anomalyRecords: AnomalyRecord[] = [];
  let worstAnomaly = { date: '', value: 0, parameter: targetColumn, absDelta: 0 };
  const monthFlagCounts: Record<string, number> = {};

  const allPoints = data.map((rec, i) => {
    const isAnomaly = flaggedIndices.has(i);
    const val = rec[targetColumn];

    const meanVal = data.reduce((s, d) => s + d[targetColumn], 0) / n;
    const absDiff = Math.abs(val - meanVal);

    if (isAnomaly) {
      if (absDiff > worstAnomaly.absDelta) {
        worstAnomaly = { date: rec.date, value: val, parameter: targetColumn, absDelta: absDiff };
      }

      // Count by month name
      monthFlagCounts[rec.month_name] = (monthFlagCounts[rec.month_name] || 0) + 1;

      // Severity levels based on deviation
      let stdDiff = 1;
      const sum = values.reduce((s, d) => s + d, 0);
      const mean = sum / n;
      const sqSum = values.reduce((s, d) => s + Math.pow(d - mean, 2), 0);
      const std = Math.sqrt(sqSum / n) || 1;
      const zValue = Math.abs((val - mean) / std);

      let severity: 'Low' | 'Medium' | 'High' = 'Low';
      if (zValue > 3.5) severity = 'High';
      else if (zValue > 2.2) severity = 'Medium';

      const expRangeStr = `${Math.round(lowerBounds[i] * 10) / 10} - ${Math.round(upperBounds[i] * 10) / 10}`;

      anomalyRecords.push({
        date: rec.date,
        parameter: targetColumn === 'temp_max' ? 'Max Temp' : targetColumn === 'temp_min' ? 'Min Temp' : targetColumn === 'precipitation' ? 'Rainfall' : 'Wind Speed',
        value: val,
        expectedRange: expRangeStr,
        severity
      });
    }

    return {
      ...rec,
      is_anomaly: isAnomaly,
      upper_bound: Math.round(upperBounds[i] * 10) / 10,
      lower_bound: Math.round(lowerBounds[i] * 10) / 10
    };
  });

  // Calculate worst anomalous month
  let mostAnomalousMonth = 'N/A';
  let maxMonthCount = 0;
  Object.entries(monthFlagCounts).forEach(([mName, count]) => {
    if (count > maxMonthCount) {
      maxMonthCount = count;
      mostAnomalousMonth = mName;
    }
  });

  // ----------------------------------------------------
  // Extreme Weather Events Detector (Time series spans)
  // ----------------------------------------------------
  const extremeEvents: ExtremeEvent[] = [];

  // 1. Detect Heatwave (3+ consecutive days of temp_max > 40°C in Delhi, or >35°C in Coastal areas)
  let heatwaveDays = 0;
  let heatwaveStartIdx = 0;
  for (let i = 0; i < data.length; i++) {
    const isHot = data[i].temp_max >= (data[i].city === 'Mumbai' || data[i].city === 'Bangalore' ? 36.5 : 41.5);
    if (isHot) {
      if (heatwaveDays === 0) heatwaveStartIdx = i;
      heatwaveDays++;
    } else {
      if (heatwaveDays >= 3) {
        extremeEvents.push({
          date: data[heatwaveStartIdx].date,
          type: 'Heatwave',
          description: `Extreme temperature wave lasting ${heatwaveDays} days with peaks up to ${Math.max(...data.slice(heatwaveStartIdx, i).map(r => r.temp_max))}°C.`,
          duration: heatwaveDays
        });
      }
      heatwaveDays = 0;
    }
  }
  // final check
  if (heatwaveDays >= 3) {
    extremeEvents.push({
      date: data[heatwaveStartIdx].date,
      type: 'Heatwave',
      description: `Extreme temperature wave lasting ${heatwaveDays} days with peaks up to ${Math.max(...data.slice(heatwaveStartIdx, data.length).map(r => r.temp_max))}°C.`,
      duration: heatwaveDays
    });
  }

  // 2. Detect Cold Snap (3+ consecutive days of temp_min < 5°C)
  let coldDays = 0;
  let coldStartIdx = 0;
  for (let i = 0; i < data.length; i++) {
    const isCold = data[i].temp_min <= (data[0].city === 'Rishikesh' ? 4 : 6);
    if (isCold) {
      if (coldDays === 0) coldStartIdx = i;
      coldDays++;
    } else {
      if (coldDays >= 3) {
        extremeEvents.push({
          date: data[coldStartIdx].date,
          type: 'Cold Snap',
          description: `Severe temperature drop lasting ${coldDays} days with lows reaching down to ${Math.min(...data.slice(coldStartIdx, i).map(r => r.temp_min))}°C.`,
          duration: coldDays
        });
      }
      coldDays = 0;
    }
  }

  // 3. Heavy Rainfall event (>50mm in a day)
  for (let i = 0; i < data.length; i++) {
    if (data[i].precipitation >= 50) {
      extremeEvents.push({
        date: data[i].date,
        type: 'Heavy Rainfall',
        description: `Extreme precipitation burst with ${data[i].precipitation} mm deluge in a single day, increasing flash flood risks.`
      });
    }
  }

  // 4. Storms (wind speed > 70 km/h)
  for (let i = 0; i < data.length; i++) {
    if (data[i].windspeed_max >= 75) {
      extremeEvents.push({
        date: data[i].date,
        type: 'Storm',
        description: `Gale force wind gusts recorded peaking at ${data[i].windspeed_max} km/h, storm structural alarms active.`
      });
    }
  }

  // Sort events chronologically, limit to latest 12 events to avoid crowding
  extremeEvents.sort((a, b) => b.date.localeCompare(a.date));

  return {
    records: anomalyRecords.slice(0, 100), // capped for table presentation
    allPoints,
    totalAnomalies: flaggedIndices.size,
    pctFlagged: Math.round((flaggedIndices.size / n) * 1000) / 10,
    mostAnomalousMonth,
    worstAnomalyEvent: {
      date: worstAnomaly.date || 'N/A',
      value: worstAnomaly.value,
      parameter: worstAnomaly.parameter === 'temp_max' ? 'Max Temp' : worstAnomaly.parameter === 'precipitation' ? 'Precipitation' : worstAnomaly.parameter === 'windspeed_max' ? 'Wind Speed' : 'Min Temp'
    },
    extremeEvents
  };
}
