/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AlertCircle, ShieldAlert, Cpu, HeartCrack } from 'lucide-react';
import { WeatherRecord, AnomalyMethod } from '../types';
import { detectWeatherAnomalies } from '../models/anomaly';

interface TabAnomaliesProps {
  data: WeatherRecord[];
}

export function TabAnomalies({ data }: TabAnomaliesProps) {
  const [method, setMethod] = useState<AnomalyMethod>('IQR Method');
  const [targetCol, setTargetCol] = useState<'temp_max' | 'temp_min' | 'precipitation' | 'windspeed_max'>('temp_max');

  // Trigger algorithmic anomaly detection pipeline
  const result = detectWeatherAnomalies(data, method, targetCol);

  // Bounds for interactive plot
  const width = 640;
  const height = 185;
  const padding = { left: 40, right: 15, top: 15, bottom: 25 };

  const seriesPoints = result.allPoints;
  const values = seriesPoints.map(p => p[targetCol]);
  const highest = Math.max(...values, 35);
  const lowest = Math.min(...values, -2);
  const span = highest - lowest || 5;

  const getX = (index: number) => {
    return padding.left + (index / (seriesPoints.length - 1)) * (width - padding.left - padding.right);
  };
  const getY = (val: number) => {
    return padding.top + (height - padding.top - padding.bottom) - ((val - lowest) / span) * (height - padding.top - padding.bottom);
  };

  // Build SVG Paths for plotting
  let timelinePath = '';
  let upperThreshPath = '';
  let lowerThreshPath = '';

  seriesPoints.forEach((p, idx) => {
    const xCoord = getX(idx);
    const val = p[targetCol];

    if (idx === 0) {
      timelinePath = `M ${xCoord} ${getY(val)}`;
      if (p.upper_bound !== undefined) upperThreshPath = `M ${xCoord} ${getY(p.upper_bound)}`;
      if (p.lower_bound !== undefined) lowerThreshPath = `M ${xCoord} ${getY(p.lower_bound)}`;
    } else {
      timelinePath += ` L ${xCoord} ${getY(val)}`;
      if (p.upper_bound !== undefined) upperThreshPath += ` L ${xCoord} ${getY(p.upper_bound)}`;
      if (p.lower_bound !== undefined) lowerThreshPath += ` L ${xCoord} ${getY(p.lower_bound)}`;
    }
  });

  return (
    <div className="flex flex-col gap-6" id="tab_anomalies_content">
      
      {/* SELECTION ROW SHEETS */}
      <div className="bg-[#111827] border border-[#1E293B] rounded-2xl p-5 shadow-lg shadow-black/20 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-5">
        
        {/* Method selector */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-mono text-[#94A3B8] uppercase">🔬 Anomaly Detection Method</span>
          <div className="flex flex-wrap gap-2">
            {(['IQR Method', 'Z-Score', 'Rolling Std', 'Isolation Forest'] as const).map(met => (
              <button
                key={met}
                onClick={() => setMethod(met)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all ${method === met ? 'bg-[#38BDF8] text-[#0A0F1A] border-[#38BDF8]' : 'bg-[#0A0F1A] border-[#1E293B] text-[#94A3B8] hover:border-slate-500'}`}
              >
                {met}
              </button>
            ))}
          </div>
        </div>

        {/* Feature target */}
        <div className="flex flex-col gap-2 shrink-0">
          <span className="text-xs font-mono text-[#94A3B8] uppercase">🛰️ Scan Parameter</span>
          <select
            value={targetCol}
            onChange={(e) => setTargetCol(e.target.value as any)}
            className="bg-[#0A0F1A] border border-[#1E293B] text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-[#38BDF8]"
          >
            <option value="temp_max">Maximum Temperature (°C)</option>
            <option value="temp_min">Minimum Temperature (°C)</option>
            <option value="precipitation">Precipitation (mm)</option>
            <option value="windspeed_max">Wind Speed (km/h)</option>
          </select>
        </div>

      </div>

      {/* CORE STATS GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="anomaly_summary_cards">
        
        {/* Stat 1: Total outliers */}
        <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-4 flex items-center justify-between shadow">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-mono text-[#94A3B8] uppercase">Total Outliers</span>
            <span className="text-xl font-bold font-mono text-slate-100">{result.totalAnomalies} points</span>
            <p className="text-[9px] text-slate-500 font-mono mt-1">Found using {method}</p>
          </div>
          <div className="bg-[#EF4444]/10 p-2 rounded-xl text-[#EF4444]">
            <AlertCircle className="w-5 h-5" />
          </div>
        </div>

        {/* Stat 2: Percent Flagged */}
        <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-4 flex items-center justify-between shadow">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-mono text-[#94A3B8] uppercase">Outlier Density</span>
            <span className="text-xl font-bold font-mono text-[#38BDF8]">{result.pctFlagged}%</span>
            <p className="text-[9px] text-slate-500 font-mono mt-1">Percentage of dataset</p>
          </div>
          <div className="bg-sky-500/10 p-2 rounded-xl text-[#38BDF8]">
            <ShieldAlert className="w-5 h-5" />
          </div>
        </div>

        {/* Stat 3: Worst month */}
        <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-4 flex items-center justify-between shadow">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-mono text-[#94A3B8] uppercase">Most Volatile Month</span>
            <span className="text-xl font-bold font-mono text-slate-100">{result.mostAnomalousMonth}</span>
            <p className="text-[9px] text-slate-500 font-mono mt-1">Peak outlier clustering</p>
          </div>
          <div className="bg-[#22C55E]/10 p-2 rounded-xl text-[#22C55E]">
            <Cpu className="w-5 h-5" />
          </div>
        </div>

        {/* Stat 4: Extreme event */}
        <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-4 flex items-center justify-between shadow">
          <div className="flex flex-col gap-1 w-52">
            <span className="text-[10px] font-mono text-[#94A3B8] uppercase">Severe Outlier</span>
            <span className="text-xs font-bold font-mono text-[#EF4444] truncate">{result.worstAnomalyEvent.date}</span>
            <p className="text-[9px] text-slate-500 font-mono mt-1">
              Val: {result.worstAnomalyEvent.value} ({result.worstAnomalyEvent.parameter})
            </p>
          </div>
          <div className="bg-red-500/10 p-2 rounded-xl text-red-500">
            <HeartCrack className="w-5 h-5" />
          </div>
        </div>

      </div>

      {/* PLOT DIAGRAM GRID */}
      <div className="bg-[#111827] border border-[#1E293B] rounded-2xl p-5 shadow-lg shadow-black/20 flex flex-col justify-between">
        <div className="flex justify-between items-center pb-3 border-b border-[#1E293B] mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-100 font-mono tracking-tight uppercase">Outliers Timeline Analysis Plot</h3>
            <p className="text-[11px] text-[#94A3B8] mt-0.5">Points crossing red dashed thresholds are highlighted as red target centroids</p>
          </div>

          <div className="flex gap-4 text-[10px] font-mono font-bold mt-1.5">
            <div className="flex items-center gap-1.5 text-slate-500">
              <span className="w-3.5 h-0.5 bg-slate-500" />
              <span>Full Series</span>
            </div>
            <div className="flex items-center gap-1.5 text-[#EF4444]">
              <span className="w-3.5 h-0.5 bg-[#EF4444] border-dashed border-t" />
              <span>Threshold Limits</span>
            </div>
            <div className="flex items-center gap-1.5 text-[#EF4444]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" />
              <span>Outlier Flag</span>
            </div>
          </div>
        </div>

        {/* SVG charts */}
        <div className="h-[185px] w-full relative">
          <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="overflow-visible">
            {/* Draw standard timelines */}
            <path d={timelinePath} fill="none" stroke="#475569" strokeWidth={1.5} opacity={0.8} />

            {/* Threshold limits lines */}
            <path d={upperThreshPath} fill="none" stroke="#EF4444" strokeWidth={1} strokeDasharray="3,3" opacity={0.65} />
            <path d={lowerThreshPath} fill="none" stroke="#EF4444" strokeWidth={1} strokeDasharray="3,3" opacity={0.65} />

            {/* Scatter Plot Highlighted anomaly indices */}
            {seriesPoints.map((p, idx) => {
              if (!p.is_anomaly) return null;
              const xVal = getX(idx);
              const yVal = getY(p[targetCol]);
              return (
                <g key={idx}>
                  <circle cx={xVal} cy={yVal} r={4.5} fill="#EF4444" className="animate-ping text-red-500" />
                  <circle cx={xVal} cy={yVal} r={3} fill="#EF4444" stroke="#010101" strokeWidth={0.5} />
                </g>
              );
            })}

            {/* Simple dates ticks */}
            <text x={padding.left + 5} y={height - 5} fill="#566275" fontSize={8} className="font-mono">{data[0].date}</text>
            <text x={width - padding.right - 5} y={height - 5} fill="#566275" fontSize={8} textAnchor="end" className="font-mono">{data[data.length - 1].date}</text>
          </svg>
        </div>
      </div>

      {/* SPLIT ROW: DETECTOR SHEETS VS SYSTEM LOG */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Extreme Weather Events timeline - 5 columns */}
        <div className="lg:col-span-5 bg-[#111827] border border-[#1E293B] rounded-2xl p-5 shadow-lg shadow-black/20 flex flex-col justify-between">
          <div className="pb-3 border-b border-[#1E293B] mb-3">
            <h3 className="text-sm font-semibold text-slate-100 font-mono tracking-tight uppercase">🚨 Extreme Weather Incidents</h3>
            <p className="text-[11px] text-[#94A3B8] mt-0.5">Automated sequence detector parsing chronological alerts</p>
          </div>

          <div className="flex-1 overflow-y-auto max-h-56 scrollbar-thin flex flex-col gap-3.5 pr-2 mt-2">
            {result.extremeEvents.slice(0, 15).map((ev, idx) => {
              let badgeCol = '';
              if (ev.type === 'Heatwave') badgeCol = 'bg-amber-500/10 text-amber-500 border-amber-500/20';
              else if (ev.type === 'Cold Snap') badgeCol = 'bg-sky-500/10 text-[#38BDF8] border-sky-500/20';
              else if (ev.type === 'Heavy Rainfall') badgeCol = 'bg-purple-500/10 text-purple-400 border-purple-500/20';
              else badgeCol = 'bg-[#EF4444]/10 text-[#EF4444] border-red-500/20';

              return (
                <div key={idx} className="flex gap-3 border-l border-slate-700/60 pl-3 relative text-xs">
                  <div className="absolute w-2 h-2 rounded-full bg-slate-600 -left-1.5 top-1.5" />
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#94A3B8] font-mono text-[10px]">{ev.date}</span>
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${badgeCol}`}>
                        {ev.type}
                      </span>
                    </div>
                    <p className="text-slate-400 font-mono text-[10px] leading-relaxed mt-0.5">{ev.description}</p>
                  </div>
                </div>
              );
            })}
            
            {result.extremeEvents.length === 0 && (
              <div className="text-center py-8 text-slate-500 font-mono text-xs italic">
                No extreme climate events detected in the active city stream.
              </div>
            )}
          </div>
        </div>

        {/* Algorithmic anomaly table - 7 columns */}
        <div className="lg:col-span-7 bg-[#111827] border border-[#1E293B] rounded-2xl p-5 shadow-lg shadow-black/20 flex flex-col justify-between">
          <div className="pb-3 border-b border-[#1E293B] mb-3">
            <h3 className="text-sm font-semibold text-slate-100 font-mono tracking-tight uppercase">⚠️ Outliers Logs Matrix</h3>
            <p className="text-[11px] text-[#94A3B8] mt-0.5">Chronologically sorted exception listings and deviation thresholds</p>
          </div>

          <div className="overflow-y-auto max-h-56 scrollbar-thin">
            <table className="w-full text-left font-mono text-[10px] border-collapse">
              <thead>
                <tr className="text-slate-500 border-b border-[#1E293B] bg-[#0A0F1A]/60">
                  <th className="py-2 px-2">Outlier Date</th>
                  <th className="py-2 px-2">Parameter</th>
                  <th className="py-2 px-2 text-center">Value</th>
                  <th className="py-2 px-2 text-center">Expected Range</th>
                  <th className="py-2 px-2 text-center">Severity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E293B]/40 text-slate-300 font-semibold">
                {result.records.slice(0, 30).map((r, idx) => {
                  let sevCol = 'bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/15';
                  if (r.severity === 'High') sevCol = 'bg-[#EF4444]/15 text-[#EF4444] border-red-500/20';
                  else if (r.severity === 'Medium') sevCol = 'bg-amber-500/10 text-amber-500 border-amber-500/20';

                  return (
                    <tr key={idx} className="hover:bg-slate-800/20">
                      <td className="py-2 px-2 text-[#94A3B8]">{r.date}</td>
                      <td className="py-2 px-2 text-slate-400">{r.parameter}</td>
                      <td className="py-2 px-2 text-center text-slate-100 font-bold">{r.value}</td>
                      <td className="py-2 px-2 text-center text-slate-500 font-sans text-[9px]">{r.expectedRange}</td>
                      <td className="py-2 px-2 text-center">
                        <span className={`px-2 py-0.5 rounded text-[8px] font-bold border ${sevCol}`}>
                          {r.severity}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              </table>
            </div>

            <p className="text-[9px] text-[#566275] text-end font-mono mt-3">
              Outlier limits: G1 &gt;3.5 is marked High severity. Capped at 30 rows.
            </p>
          </div>

        </div>

      </div>
    );
  }
