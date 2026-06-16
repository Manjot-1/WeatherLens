/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Thermometer, CloudRain, Wind, Droplets, Sun, Compass } from 'lucide-react';
import { WeatherRecord } from '../types';
import {
  TemperatureTimelineChart,
  PieDonutChart,
  WeeklyPrecipitationChart,
  MonthlyAvgTempChart,
  WindSpeedGauge
} from './charts/CustomCharts';

interface TabOverviewProps {
  data: WeatherRecord[];
  comparisonData: WeatherRecord[];
  primaryCity: string;
  comparisonCity: string;
  isComparisonActive: boolean;
  tempUnit: 'C' | 'F';
  precUnit: 'mm' | 'in';
  windUnit: 'kmh' | 'mph';
}

export function TabOverview({
  data,
  comparisonData,
  primaryCity,
  comparisonCity,
  isComparisonActive,
  tempUnit,
  precUnit,
  windUnit
}: TabOverviewProps) {

  // Safeguards
  if (data.length < 2) return <div className="text-slate-400 py-10 font-mono text-center">Awaiting ingestion statistics...</div>;

  const latest = data[data.length - 1];
  const yesterday = data[data.length - 2] || latest;

  const convertTemp = (tempC: number) => {
    if (tempUnit === 'F') return (tempC * 9/5) + 32;
    return tempC;
  };

  const convertPrec = (mm: number) => {
    if (precUnit === 'in') return mm / 25.4;
    return mm;
  };

  const convertWind = (kmh: number) => {
    if (windUnit === 'mph') return kmh * 0.621371;
    return kmh;
  };

  // 1. Avg Temperature Card parameters
  const tempToday = latest.avg_temp;
  const tempDelta = Math.round((tempToday - yesterday.avg_temp) * 10) / 10;
  
  // 2. Rainfall params (total precipitation of the last 30 index metrics)
  const last30Days = data.slice(-30);
  const totalRain30 = last30Days.reduce((sum, r) => sum + r.precipitation, 0);

  // 3. Max Wind Speed today
  const windToday = latest.windspeed_max;

  // 4. Avg Humidity last 30d
  const avgHumidity30 = Math.round(last30Days.reduce((sum, r) => sum + r.humidity_max, 0) / last30Days.length);

  // 5. Decoded Weather Code condition
  const getWeatherDesc = (code: number) => {
    if (code === 0) return { label: 'Sunny ☀️', bg: 'bg-amber-500/10 text-amber-500 border-amber-500/20' };
    if (code >= 1 && code <= 3) return { label: 'Partly Cloudy ⛅', bg: 'bg-slate-400/10 text-slate-300 border-slate-400/20' };
    if (code >= 95 && code <= 99) return { label: 'Thunderstorms ⛈️', bg: 'bg-red-500/10 text-red-500 border-red-500/20' };
    return { label: 'Rainy Showers 🌧️', bg: 'bg-sky-500/10 text-[#38BDF8] border-sky-500/20' };
  };
  const cond = getWeatherDesc(latest.weathercode);

  return (
    <div className="flex flex-col gap-6" id="tab_overview_content">
      {/* ROW 1 — METRIC CARDS GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        
        {/* Metric 1: Temperature */}
        <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-4 flex items-center justify-between shadow-lg shadow-black/20 hover:border-slate-700/50 transition-all">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-mono text-[#94A3B8] uppercase tracking-wider">Avg Temp (Today)</span>
            <div className="text-xl font-bold font-mono text-slate-100 flex items-baseline gap-1.5 mt-1">
              <span>{Math.round(convertTemp(tempToday) * 10) / 10}</span>
              <span className="text-xs text-[#94A3B8]">°{tempUnit}</span>
            </div>
            <div className="flex items-center gap-1 text-[10px] font-semibold mt-1">
              <span className={tempDelta >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}>
                {tempDelta >= 0 ? `+${tempDelta}` : tempDelta}°{tempUnit}
              </span>
              <span className="text-slate-500 font-normal">since yesterday</span>
            </div>
          </div>
          <div className="bg-[#EF4444]/10 p-2.5 rounded-xl text-[#EF4444]">
            <Thermometer className="w-5 h-5" />
          </div>
        </div>

        {/* Metric 2: Monthly Rainfall */}
        <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-4 flex items-center justify-between shadow-lg shadow-black/20 hover:border-slate-700/50 transition-all">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-mono text-[#94A3B8] uppercase tracking-wider">Rainfall (Last 30d)</span>
            <div className="text-xl font-bold font-mono text-slate-100 flex items-baseline gap-1.5 mt-1">
              <span>{Math.round(convertPrec(totalRain30) * 10) / 10}</span>
              <span className="text-xs text-[#94A3B8]">{precUnit}</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-2">Cumulative precip limits</div>
          </div>
          <div className="bg-sky-500/10 p-2.5 rounded-xl text-[#38BDF8]">
            <CloudRain className="w-5 h-5" />
          </div>
        </div>

        {/* Metric 3: Wind speed */}
        <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-4 flex items-center justify-between shadow-lg shadow-black/20 hover:border-slate-700/50 transition-all">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-mono text-[#94A3B8] uppercase tracking-wider">Wind Velocity (Today)</span>
            <div className="text-xl font-bold font-mono text-slate-100 flex items-baseline gap-1.5 mt-1">
              <span>{Math.round(convertWind(windToday) * 10) / 10}</span>
              <span className="text-xs text-[#94A3B8]">{windUnit === 'kmh' ? 'km/h' : 'mph'}</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-2">Daily max speed</div>
          </div>
          <div className="bg-[#22C55E]/10 p-2.5 rounded-xl text-[#22C55E]">
            <Wind className="w-5 h-5" />
          </div>
        </div>

        {/* Metric 4: Relative humidity */}
        <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-4 flex items-center justify-between shadow-lg shadow-black/20 hover:border-slate-700/50 transition-all">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-mono text-[#94A3B8] uppercase tracking-wider">Avg Humidity</span>
            <div className="text-xl font-bold font-mono text-slate-100 flex items-baseline gap-1.5 mt-1">
              <span>{avgHumidity30}</span>
              <span className="text-xs text-[#94A3B8]">%</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-2">Humidity saturation mean</div>
          </div>
          <div className="bg-purple-500/10 p-2.5 rounded-xl text-purple-400">
            <Droplets className="w-5 h-5" />
          </div>
        </div>

        {/* Metric 5: Condition */}
        <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-4 flex items-center justify-between shadow-lg shadow-black/20 hover:border-slate-700/50 transition-all">
          <div className="flex flex-col gap-1.5 w-full">
            <span className="text-[10px] font-mono text-[#94A3B8] uppercase tracking-wider">Current Forecast</span>
            <div className={`mt-1 py-1 px-3 text-xs font-semibold rounded-lg border text-center font-mono ${cond.bg} leading-relaxed`}>
              {cond.label}
            </div>
            <span className="text-[9px] text-slate-500 block text-center mt-1">Estimated WMO code: {latest.weathercode}</span>
          </div>
        </div>

      </div>

      {/* ROW 2 — TWIN GRIDS (60% TEMPERATURE TIMELINE, 40% CONDITION RATIOS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Main interactive Plot - 60% span */}
        <div className="lg:col-span-7 bg-[#111827] border border-[#1E293B] rounded-2xl p-5 flex flex-col justify-between shadow-lg shadow-black/20">
          <div className="flex justify-between items-center mb-4 pb-3 border-b border-[#1E293B]">
            <div>
              <h3 className="text-sm font-semibold text-slate-100 font-mono tracking-tight uppercase">Temperature Index Timeseries</h3>
              <p className="text-[11px] text-[#94A3B8] mt-0.5">Adjust sliders to zoom/refine historical coordinates</p>
            </div>
            <div className="flex gap-2">
              <span className="text-[10.5px] bg-[#EF4444]/10 border border-[#EF4444]/20 text-[#EF4444] px-2 py-0.5 rounded font-mono font-bold">Max Temp</span>
              <span className="text-[10.5px] bg-[#38BDF8]/10 border border-[#38BDF8]/20 text-[#38BDF8] px-2 py-0.5 rounded font-mono font-bold">Min Temp</span>
            </div>
          </div>
          <div className="h-[250px] w-full">
            <TemperatureTimelineChart
              data={data}
              comparisonData={comparisonData}
              primaryCity={primaryCity}
              comparisonCity={comparisonCity}
              isComparisonActive={isComparisonActive}
              tempUnit={tempUnit}
            />
          </div>
        </div>

        {/* Pie donut - 40% span */}
        <div className="lg:col-span-5 bg-[#111827] border border-[#1E293B] rounded-2xl p-5 flex flex-col justify-between shadow-lg shadow-black/20">
          <div className="mb-4 pb-3 border-b border-[#1E293B]">
            <h3 className="text-sm font-semibold text-slate-100 font-mono tracking-tight uppercase">Climate Distribution</h3>
            <p className="text-[11px] text-[#94A3B8] mt-0.5">Ratio of solar, cloudy, and wet episodes</p>
          </div>
          <div className="flex-1 w-full flex items-center justify-center">
            <PieDonutChart data={data} />
          </div>
        </div>

      </div>

      {/* ROW 3 — TRIPLE DECKER GAUGE GRID */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        
        {/* Card 1: Monthly avg temp */}
        <div className="bg-[#111827] border border-[#1E293B] rounded-2xl p-4 flex flex-col justify-between shadow-lg shadow-black/20 h-[220px]">
          <div className="pb-2.5 border-b border-[#1E293B] mb-2">
            <h4 className="text-xs font-semibold text-slate-200 font-mono tracking-wider uppercase flex items-center gap-2">
              <Sun className="w-4 h-4 text-amber-500" />
              <span>Monthly Temperature Index</span>
            </h4>
          </div>
          <div className="flex-1 w-full">
            <MonthlyAvgTempChart data={data} />
          </div>
        </div>

        {/* Card 2: Weekly precipitation */}
        <div className="bg-[#111827] border border-[#1E293B] rounded-2xl p-4 flex flex-col justify-between shadow-lg shadow-black/20 h-[220px]">
          <div className="pb-2.5 border-b border-[#1E293B] mb-2">
            <h4 className="text-xs font-semibold text-slate-200 font-mono tracking-wider uppercase flex items-center gap-2">
              <CloudRain className="w-4 h-4 text-[#38BDF8]" />
              <span>Precipitation (Last 14 Records)</span>
            </h4>
          </div>
          <div className="flex-1 w-full">
            <WeeklyPrecipitationChart data={data} />
          </div>
        </div>

        {/* Card 3: Wind Speedometer */}
        <div className="bg-[#111827] border border-[#1E293B] rounded-2xl p-4 flex flex-col justify-between shadow-lg shadow-black/20 h-[220px]">
          <div className="pb-2.5 border-b border-[#1E293B] mb-2">
            <h4 className="text-xs font-semibold text-slate-200 font-mono tracking-wider uppercase flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#22C55E]" />
              <span>Wind Velocity Speedometer</span>
            </h4>
          </div>
          <div className="flex-1 w-full flex items-center justify-center">
            <WindSpeedGauge currentSpeed={windToday} maxSpeedLimit={isComparisonActive ? 100 : 70} />
          </div>
        </div>

      </div>
    </div>
  );
}
