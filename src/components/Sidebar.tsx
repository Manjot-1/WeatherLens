/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertTriangle, CloudSun, Download, RefreshCw, FileText } from 'lucide-react';
import { WeatherRecord } from '../types';

interface SidebarProps {
  primaryCity: string;
  setPrimaryCity: (c: string) => void;
  comparisonCity: string;
  setComparisonCity: (c: string) => void;
  isComparisonActive: boolean;
  setIsComparisonActive: (b: boolean) => void;
  dateRangeDays: number;
  setDateRangeDays: (d: number) => void;
  selectedParameters: string[];
  setSelectedParameters: (params: string[]) => void;
  forecastDays: number;
  setForecastDays: (d: number) => void;
  chartType: 'Line' | 'Bar' | 'Area' | 'Scatter';
  setChartType: (t: 'Line' | 'Bar' | 'Area' | 'Scatter') => void;
  tempUnit: 'C' | 'F';
  setTempUnit: (u: 'C' | 'F') => void;
  precUnit: 'mm' | 'in';
  setPrecUnit: (u: 'mm' | 'in') => void;
  windUnit: 'kmh' | 'mph';
  setWindUnit: (u: 'kmh' | 'mph') => void;
  autoRefresh: boolean;
  setAutoRefresh: (b: boolean) => void;
  dataSourceInfo: { source: 'API' | 'Fallback'; cachedAt: string };
  triggerRefresh: () => void;
  triggerCsvDownload: () => void;
  triggerPdfDownload: () => void;
  recentAnomalies: { count: number; latestDate?: string };
}

const CITIES = ['Delhi', 'Mumbai', 'Bangalore', 'Rishikesh', 'Chandigarh', 'Chennai'];

export function Sidebar({
  primaryCity,
  setPrimaryCity,
  comparisonCity,
  setComparisonCity,
  isComparisonActive,
  setIsComparisonActive,
  dateRangeDays,
  setDateRangeDays,
  selectedParameters,
  setSelectedParameters,
  forecastDays,
  setForecastDays,
  chartType,
  setChartType,
  tempUnit,
  setTempUnit,
  precUnit,
  setPrecUnit,
  windUnit,
  setWindUnit,
  autoRefresh,
  setAutoRefresh,
  dataSourceInfo,
  triggerRefresh,
  triggerCsvDownload,
  triggerPdfDownload,
  recentAnomalies
}: SidebarProps) {

  const handleParamToggle = (param: string) => {
    if (selectedParameters.includes(param)) {
      if (selectedParameters.length > 1) {
        setSelectedParameters(selectedParameters.filter(p => p !== param));
      }
    } else {
      setSelectedParameters([...selectedParameters, param]);
    }
  };

  return (
    <aside className="w-80 bg-[#111827] border-r border-[#1E293B] flex flex-col justify-between shrink-0 h-full overflow-y-auto select-none" id="weatherlens_sidebar_aside">
      {/* Upper Panel */}
      <div className="p-5 flex flex-col gap-6">
        {/* LOGO TITLE */}
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-br from-[#38BDF8] to-[#22C55E] p-2 rounded-xl text-[#0A0F1A] shadow-lg shadow-sky-500/10">
            <CloudSun className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#F1F5F9] leading-none tracking-tight">WeatherLens</h1>
            <span className="text-[10px] text-[#94A3B8] font-mono uppercase tracking-widest mt-1 block">Analysis & Forecasting</span>
          </div>
        </div>

        {/* RECENT ALERTS WIDGET */}
        {recentAnomalies.count > 0 && (
          <div className="bg-red-950/40 border border-[#EF4444]/30 rounded-xl p-3 flex gap-3 text-[#EF4444]">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 animate-bounce" />
            <div className="text-xs">
              <div className="font-bold">Extreme Anomaly Watch</div>
              <div className="text-[10px] text-slate-300 mt-0.5">
                {recentAnomalies.count} volatile weather events flagged in the last 7 days!
              </div>
            </div>
          </div>
        )}

        {/* PRIMARY LOCATION SELECTOR */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-mono text-[#94A3B8] uppercase tracking-wider">📍 Target City</label>
          <select
            value={primaryCity}
            onChange={(e) => setPrimaryCity(e.target.value)}
            className="w-full bg-[#0A0F1A] text-[#F1F5F9] border border-[#1E293B] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#38BDF8] transition-all cursor-pointer font-medium"
          >
            {CITIES.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {/* COMPARISON NODE OVERLAY */}
        <div className="bg-[#0A0F1A]/50 border border-[#1E293B] rounded-xl p-3 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="compare_mode"
              checked={isComparisonActive}
              onChange={(e) => setIsComparisonActive(e.target.checked)}
              className="w-4 h-4 rounded text-sky-500 focus:ring-0 cursor-pointer accent-[#38BDF8]"
            />
            <label htmlFor="compare_mode" className="text-xs font-medium text-slate-200 cursor-pointer select-none">
              Cross-City Comparison Mode
            </label>
          </div>
          {isComparisonActive && (
            <div className="flex flex-col gap-1.5 transition-all">
              <span className="text-[10px] font-mono text-[#94A3B8] uppercase">🛰️ Comparison target</span>
              <select
                value={comparisonCity}
                onChange={(e) => setComparisonCity(e.target.value)}
                disabled={!isComparisonActive}
                className="w-full bg-[#0A0F1A] text-[#F1F5F9] border border-[#1E293B] rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#38BDF8]"
              >
                {CITIES.filter(c => c !== primaryCity).map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* DATE RANGE RE-SCALER */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-mono text-[#94A3B8] uppercase tracking-wider">📅 Hist Data Range</label>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { label: 'Weekly (7d)', val: 7 },
              { label: 'Monthly (30d)', val: 30 },
              { label: 'Season (90d)', val: 90 },
              { label: 'Yearly (365d)', val: 365 },
            ].map(preset => (
              <button
                key={preset.val}
                type="button"
                onClick={() => setDateRangeDays(preset.val)}
                className={`py-1.5 px-2.5 text-xs rounded-lg border text-center font-mono font-semibold transition-all ${dateRangeDays === preset.val ? 'bg-[#38BDF8]/10 text-[#38BDF8] border-[#38BDF8]/40' : 'bg-[#0A0F1A]/40 border-[#1E293B] text-[#94A3B8] hover:bg-[#0A0F1A]/80'}`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* METRICS PARAMETER SELECTOR */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-mono text-[#94A3B8] uppercase tracking-wider">🌡️ Parameters</label>
          <div className="flex flex-wrap gap-1.5">
            {['Temperature', 'Precipitation', 'Humidity', 'Wind Speed'].map(param => {
              const active = selectedParameters.includes(param);
              return (
                <button
                  key={param}
                  onClick={() => handleParamToggle(param)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-full border transition-all ${active ? 'bg-[#38BDF8] text-[#0A0F1A] border-[#38BDF8]' : 'bg-[#0A0F1A] border-[#1E293B] text-[#94A3B8] hover:border-slate-600'}`}
                >
                  {param}
                </button>
              );
            })}
          </div>
        </div>

        {/* FORECAST DAY HORIZON */}
        <div className="flex flex-col gap-2">
          <div className="flex justify-between items-center text-xs font-mono text-[#94A3B8] uppercase tracking-wider">
            <span>🔮 Forecast Horizon</span>
            <span className="text-[#38BDF8] font-bold">{forecastDays} Days</span>
          </div>
          <input
            type="range"
            min={1}
            max={30}
            value={forecastDays}
            onChange={(e) => setForecastDays(parseInt(e.target.value))}
            className="w-full accent-[#38BDF8] bg-slate-800 rounded-lg appearance-none h-1.5 cursor-pointer mt-1"
          />
        </div>

        {/* CHART RENDER MODE */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-mono text-[#94A3B8] uppercase tracking-wider">📊 Chart Type</label>
          <div className="grid grid-cols-4 gap-1.5">
            {(['Line', 'Bar', 'Area', 'Scatter'] as const).map(type => (
              <button
                key={type}
                onClick={() => setChartType(type)}
                className={`text-[10px] font-mono py-1.5 rounded-lg border font-semibold transition-all ${chartType === type ? 'bg-[#38BDF8]/10 text-[#38BDF8] border-[#38BDF8]/30' : 'bg-[#0A0F1A]/40 border-[#1E293B] text-[#94A3B8] hover:border-slate-700'}`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        {/* MEASUREMENT UNIT TOGGLES */}
        <div className="bg-[#0A0F1A]/40 border border-[#1E293B] rounded-xl p-3 flex flex-col gap-2 text-xs font-mono">
          <span className="text-[10px] text-[#94A3B8] uppercase tracking-wide">📐 UNIT CONVERTERS</span>
          
          <div className="flex items-center justify-between">
            <span className="text-[#94A3B8]">Temp Standard:</span>
            <div className="flex border border-[#1E293B] rounded overflow-hidden">
              <button onClick={() => setTempUnit('C')} className={`px-2 py-0.5 ${tempUnit === 'C' ? 'bg-[#38BDF8] text-[#0A0F1A] font-bold' : 'text-slate-400 bg-[#0A0F1A]'}`}>°C</button>
              <button onClick={() => setTempUnit('F')} className={`px-2 py-0.5 ${tempUnit === 'F' ? 'bg-[#38BDF8] text-[#0A0F1A] font-bold' : 'text-slate-400 bg-[#0A0F1A]'}`}>°F</button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[#94A3B8]">Precipitation:</span>
            <div className="flex border border-[#1E293B] rounded overflow-hidden">
              <button onClick={() => setPrecUnit('mm')} className={`px-2 py-0.5 ${precUnit === 'mm' ? 'bg-[#38BDF8] text-[#0A0F1A] font-bold' : 'text-slate-400 bg-[#0A0F1A]'}`}>mm</button>
              <button onClick={() => setPrecUnit('in')} className={`px-2 py-0.5 ${precUnit === 'in' ? 'bg-[#38BDF8] text-[#0A0F1A] font-bold' : 'text-slate-400 bg-[#0A0F1A]'}`}>in</button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[#94A3B8]">Wind Velocity:</span>
            <div className="flex border border-[#1E293B] rounded overflow-hidden">
              <button onClick={() => setWindUnit('kmh')} className={`px-1.5 py-0.5 ${windUnit === 'kmh' ? 'bg-[#38BDF8] text-[#0A0F1A] font-bold' : 'text-slate-400 bg-[#0A0F1A]'}`}>km/h</button>
              <button onClick={() => setWindUnit('mph')} className={`px-1.5 py-0.5 ${windUnit === 'mph' ? 'bg-[#38BDF8] text-[#0A0F1A] font-bold' : 'text-slate-400 bg-[#0A0F1A]'}`}>mph</button>
            </div>
          </div>
        </div>

        {/* AUTO REFRESH CHIP */}
        <div className="flex items-center justify-between bg-[#111827] border-t border-[#1E293B] pt-3 text-xs select-none">
          <div className="flex items-center gap-1.5 cursor-pointer" onClick={() => setAutoRefresh(!autoRefresh)}>
            <input
              type="checkbox"
              id="auto_refresh"
              checked={autoRefresh}
              readOnly
              className="w-3.5 h-3.5 rounded text-sky-500 cursor-pointer accent-[#38BDF8]"
            />
            <span className="text-slate-300 font-mono text-[11px]">Auto Rerun (10m)</span>
          </div>
          <button
            onClick={triggerRefresh}
            className="text-[#94A3B8] hover:text-[#38BDF8] transition-colors p-1 bg-[#0A0F1A] border border-[#1E293B] rounded-lg"
            title="Force Pipeline Reload"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Downlink Action Area - Download triggers and credits */}
      <div className="p-4 bg-[#0A0F1A]/70 border-t border-[#1E293B] flex flex-col gap-2 font-mono">
        <span className="text-[10px] text-[#94A3B8] uppercase">📦 EXPORTS PIPELINE</span>
        
        <div className="grid grid-cols-2 gap-2 text-xs">
          <button
            onClick={triggerCsvDownload}
            className="flex items-center justify-center gap-2 bg-[#1E293B] hover:bg-slate-700 text-slate-200 py-2 px-3 rounded-lg border border-slate-700/40 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            onClick={triggerPdfDownload}
            className="flex items-center justify-center gap-2 bg-[#1E293B] hover:bg-slate-700 text-slate-200 py-2 px-3 rounded-lg border border-slate-700/40 transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Report</span>
          </button>
        </div>

        <div className="border-t border-[#1E293B] pt-2.5 mt-1.5 flex flex-col items-center justify-center text-center">
          <div className="text-[9px] text-[#22C55E]/90 bg-[#22C55E]/5 px-2 py-0.5 rounded-full border border-[#22C55E]/10 flex items-center gap-1.5 font-medium mb-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-ping" />
            <span>{dataSourceInfo.source === 'API' ? 'Live Open-Meteo Pipeline' : 'Local Fallback Engine'}</span>
          </div>
          <p className="text-[9px] text-slate-500">
            By Manjot Singh | CU '26
          </p>
        </div>
      </div>
    </aside>
  );
}
