/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { WeatherRecord } from '../types';
import { generateSyntheticData } from './fallbackData';

const CITY_COORDINATES: Record<string, { lat: number; lon: number }> = {
  Delhi: { lat: 28.6139, lon: 77.2090 },
  Mumbai: { lat: 19.0759, lon: 72.8777 },
  Bangalore: { lat: 12.9716, lon: 77.5946 },
  Rishikesh: { lat: 30.0869, lon: 78.2676 },
  Chandigarh: { lat: 30.7333, lon: 76.7794 },
  Chennai: { lat: 13.0827, lon: 80.2707 }
};

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const DAYS_OF_WEEK = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
];

function getSeason(month: number, city: string): 'Spring' | 'Summer' | 'Monsoon' | 'Winter' | 'Autumn' {
  if (city === 'Chennai') {
    if (month >= 9 && month <= 11) return 'Monsoon';
    if (month >= 0 && month <= 1) return 'Winter';
    if (month >= 2 && month <= 5) return 'Summer';
    return 'Spring';
  }
  if (city === 'Mumbai') {
    if (month >= 5 && month <= 8) return 'Monsoon';
    if (month >= 11 || month <= 1) return 'Winter';
    if (month >= 2 && month <= 4) return 'Summer';
    return 'Autumn';
  }
  if (month >= 11 || month <= 1) return 'Winter';
  if (month >= 2 && month <= 4) return 'Spring';
  if (month >= 5 && month <= 6) return 'Summer';
  if (month >= 7 && month <= 8) return 'Monsoon';
  return 'Autumn';
}

// Data preproduction pipeline: Cleanup & Feature Engineering
export function preprocessWeatherData(rawRecords: any[], city: string): WeatherRecord[] {
  // 1. Process dates, sort chronologically
  const records: WeatherRecord[] = rawRecords.map((item) => {
    const dateObj = new Date(item.date);
    const monthIndex = dateObj.getMonth();
    const dayIndex = dateObj.getDay();
    
    const tempMax = Number(item.temp_max);
    const tempMin = Number(item.temp_min);
    const precipitation = Number(item.precipitation);
    const humidityMax = Number(item.humidity_max);
    const windSpeed = Number(item.windspeed_max);
    const weathercode = Number(item.weathercode ?? 0);

    const avgTemp = Math.round(((tempMax + tempMin) / 2) * 10) / 10;
    const tempRange = Math.round((tempMax - tempMin) * 10) / 10;
    const isRainy = precipitation > 2.5;

    // ISO Week number helper
    const target = new Date(dateObj.valueOf());
    const dayNr = (dateObj.getDay() + 6) % 7;
    target.setDate(target.getDate() - dayNr + 3);
    const firstThursday = target.valueOf();
    target.setMonth(0, 1);
    if (target.getDay() !== 4) {
      target.setMonth(0, 1 + ((4 - target.getDay()) + 7) % 7);
    }
    const weekNumber = 1 + Math.ceil((firstThursday - target.valueOf()) / 604800000);

    return {
      date: item.date,
      city,
      temp_max: isNaN(tempMax) ? 25 : tempMax,
      temp_min: isNaN(tempMin) ? 15 : tempMin,
      avg_temp: isNaN(avgTemp) ? 20 : avgTemp,
      temp_range: isNaN(tempRange) ? 10 : tempRange,
      precipitation: isNaN(precipitation) ? 0 : precipitation,
      humidity_max: isNaN(humidityMax) ? 50 : humidityMax,
      windspeed_max: isNaN(windSpeed) ? 10 : windSpeed,
      weathercode,
      season: getSeason(monthIndex, city),
      is_rainy: isRainy,
      month: monthIndex + 1,
      month_name: MONTH_NAMES[monthIndex],
      day_of_week: DAYS_OF_WEEK[dayIndex],
      week_number: weekNumber
    };
  });

  // Handle missing values via simple index interpolation
  for (let idx = 0; idx < records.length; idx++) {
    const rec = records[idx];
    if (isNaN(rec.temp_max) || isNaN(rec.temp_min)) {
      const prev = records[idx - 1] || null;
      const next = records[idx + 1] || null;
      if (prev && next) {
        rec.temp_max = Math.round(((prev.temp_max + next.temp_max) / 2) * 10) / 10;
        rec.temp_min = Math.round(((prev.temp_min + next.temp_min) / 2) * 10) / 10;
      } else if (prev) {
        rec.temp_max = prev.temp_max;
        rec.temp_min = prev.temp_min;
      }
      rec.avg_temp = Math.round(((rec.temp_max + rec.temp_min) / 2) * 10) / 10;
      rec.temp_range = Math.round((rec.temp_max - rec.temp_min) * 10) / 10;
    }
  }

  // IQR-based Outlier trimming logic for temp_max
  const tempMaxs = records.map(r => r.temp_max).sort((a, b) => a - b);
  const q1 = tempMaxs[Math.floor(tempMaxs.length * 0.25)];
  const q3 = tempMaxs[Math.floor(tempMaxs.length * 0.75)];
  const iqr = q3 - q1;
  const lowerBound = q1 - 1.5 * iqr;
  const upperBound = q3 + 1.5 * iqr;

  // Let's cap extreme structural outliers to preserve clean trends while recognizing true anomalies
  records.forEach(rec => {
    if (rec.temp_max < lowerBound) {
      rec.temp_max = Math.round(lowerBound * 10) / 10;
    } else if (rec.temp_max > upperBound) {
      // Allow realistic hot temperatures but clip true infinite sensors errors
      if (rec.temp_max > 55) {
        rec.temp_max = 48.0;
      }
    }
  });

  return records;
}

// MinMaxScaler Normalizer for machine learning modeling
export function normalizeColumn(values: number[]): number[] {
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max === min) return values.map(() => 0.5);
  return values.map(v => (v - min) / (max - min));
}

// Fetch 365 days of weather data. Connects to API, and falls back to generator instantly.
export async function fetchWeatherPipeline(city: string): Promise<{ data: WeatherRecord[]; source: 'API' | 'Fallback' }> {
  const coords = CITY_COORDINATES[city];
  if (!coords) {
    const fallback = generateSyntheticData(city);
    return { data: preprocessWeatherData(fallback, city), source: 'Fallback' };
  }

  // Last 365 days ranges
  const today = new Date();
  const endDate = today.toISOString().split('T')[0];
  const yearAgo = new Date();
  yearAgo.setDate(today.getDate() - 364);
  const startDate = yearAgo.toISOString().split('T')[0];

  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${coords.lat}&longitude=${coords.lon}&start_date=${startDate}&end_date=${endDate}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,windspeed_10m_max,relative_humidity_2m_max,weathercode&timezone=auto`;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000); // 6s timeout trigger

    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP Error status: ${response.status}`);
    }

    const json = await response.json();
    if (!json.daily || !json.daily.time) {
      throw new Error('API schema response missing daily structures.');
    }

    const t = json.daily.time as string[];
    const max_temps = json.daily.temperature_2m_max as (number | null)[];
    const min_temps = json.daily.temperature_2m_min as (number | null)[];
    const precipitation = json.daily.precipitation_sum as (number | null)[];
    const humidity_max = json.daily.relative_humidity_2m_max as (number | null)[];
    const wind_max = json.daily.windspeed_10m_max as (number | null)[];
    const w_codes = json.daily.weathercode as (number | null)[];

    const rawRecords: any[] = [];
    for (let index = 0; index < t.length; index++) {
      rawRecords.push({
        date: t[index],
        temp_max: max_temps[index] ?? 24,
        temp_min: min_temps[index] ?? 14,
        precipitation: precipitation[index] ?? 0,
        humidity_max: humidity_max[index] ?? 60,
        windspeed_max: wind_max[index] ?? 12,
        weathercode: w_codes[index] ?? 1
      });
    }

    const processed = preprocessWeatherData(rawRecords, city);
    return { data: processed, source: 'API' };

  } catch (err) {
    console.warn(`Open-Meteo API fetch failed for ${city}. Falling back to internal engine.`, err);
    const fallback = generateSyntheticData(city);
    return { data: preprocessWeatherData(fallback, city), source: 'Fallback' };
  }
}

export async function fetchWeatherData(city: string, daysLimit: number): Promise<{ data: WeatherRecord[]; source: 'API' | 'Fallback' }> {
  const result = await fetchWeatherPipeline(city);
  return {
    data: result.data.slice(-daysLimit),
    source: result.source
  };
}

// Compute standard statistical aggregations
export interface StatisticalSummary {
  mean: number;
  median: number;
  std: number;
  min: number;
  max: number;
  q1: number;
  q3: number;
}

export function computeColumnStats(values: number[]): StatisticalSummary {
  if (values.length === 0) {
    return { mean: 0, median: 0, std: 0, min: 0, max: 0, q1: 0, q3: 0 };
  }
  const cleanVals = values.filter(v => !isNaN(v)).sort((a, b) => a - b);
  if (cleanVals.length === 0) {
    return { mean: 0, median: 0, std: 0, min: 0, max: 0, q1: 0, q3: 0 };
  }

  const sum = cleanVals.reduce((acc, v) => acc + v, 0);
  const mean = sum / cleanVals.length;

  const median = cleanVals.length % 2 !== 0
    ? cleanVals[Math.floor(cleanVals.length / 2)]
    : (cleanVals[cleanVals.length / 2 - 1] + cleanVals[cleanVals.length / 2]) / 2;

  const sqDiffSum = cleanVals.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0);
  const std = Math.sqrt(sqDiffSum / cleanVals.length);

  const min = cleanVals[0];
  const max = cleanVals[cleanVals.length - 1];

  const q1 = cleanVals[Math.floor(cleanVals.length * 0.25)];
  const q3 = cleanVals[Math.floor(cleanVals.length * 0.75)];

  return {
    mean: Math.round(mean * 100) / 100,
    median: Math.round(median * 100) / 100,
    std: Math.round(std * 100) / 100,
    min: Math.round(min * 100) / 100,
    max: Math.round(max * 100) / 100,
    q1: Math.round(q1 * 100) / 100,
    q3: Math.round(q3 * 100) / 100
  };
}

// Skewness and Kurtosis calculation
export function computeSkewKurt(values: number[]): { skewness: number; kurtosis: number } {
  const clean = values.filter(v => !isNaN(v));
  const n = clean.length;
  if (n < 3) return { skewness: 0, kurtosis: 0 };

  const sum = clean.reduce((s, v) => s + v, 0);
  const mean = sum / n;

  let m2 = 0;
  let m3 = 0;
  let m4 = 0;

  for (const v of clean) {
    const diff = v - mean;
    m2 += diff * diff;
    m3 += diff * diff * diff;
    m4 += diff * diff * diff * diff;
  }

  m2 /= n;
  m3 /= n;
  m4 /= n;

  if (m2 === 0) return { skewness: 0, kurtosis: 0 };

  const skewness = m3 / Math.pow(m2, 1.5);
  const kurtosis = (m4 / Math.pow(m2, 2)) - 3; // excess kurtosis

  return {
    skewness: Math.round(skewness * 100) / 100,
    kurtosis: Math.round(kurtosis * 100) / 100
  };
}
