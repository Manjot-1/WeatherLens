/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface WeatherRecord {
  date: string; // YYYY-MM-DD
  city: string;
  temp_max: number; // °C
  temp_min: number; // °C
  avg_temp: number; // °C
  temp_range: number; // °C
  precipitation: number; // mm
  humidity_max: number; // %
  windspeed_max: number; // km/h
  weathercode: number; // WMO code
  season: 'Spring' | 'Summer' | 'Monsoon' | 'Winter' | 'Autumn';
  is_rainy: boolean;
  month: number;
  month_name: string;
  day_of_week: string;
  week_number: number;
  anomaly_score?: number;
  is_anomaly?: boolean;
}

export interface ModelMetrics {
  mae: number;
  rmse: number;
  mape: number;
  r2: number;
}

export interface PredictionPoint {
  date: string;
  actual?: number;
  predicted?: number;
  lower_bound?: number;
  upper_bound?: number;
}

export type ModelType = 'Linear Regression' | 'Random Forest' | 'XGBoost' | 'LSTM' | 'Prophet';

export type AnomalyMethod = 'IQR Method' | 'Z-Score' | 'Isolation Forest' | 'Rolling Std';

export interface AnomalyRecord {
  date: string;
  parameter: string;
  value: number;
  expectedRange: string;
  severity: 'Low' | 'Medium' | 'High';
}

export interface ExtremeEvent {
  date: string;
  type: 'Heatwave' | 'Cold Snap' | 'Heavy Rainfall' | 'Storm';
  description: string;
  duration?: number;
}
