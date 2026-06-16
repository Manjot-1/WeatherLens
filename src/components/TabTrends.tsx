/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Eye, TrendingUp, Cpu, Sliders } from 'lucide-react';
import { WeatherRecord } from '../types';
import {
  SeasonalBoxPlot,
  CorrelationMatrixGrid,
  BivariateScatterPlot
} from './charts/CustomCharts';

interface TabTrendsProps {
  data: WeatherRecord[];
}

export function TabTrends({ data }: TabTrendsProps) {
  const [rollingWindow, setRollingWindow] = useState<7 | 14 | 30>(7);

  // Parse 7d vs 30d rolling average lines for Section C
  const getRollingAvg = (series: number[], windowSize: number): number[] => {
    const res: number[] = [];
    for (let i = 0; i < series.length; i++) {
      const slice = series.slice(Math.max(0, i - windowSize + 1), i + 1);
      const sum = slice.reduce((a, b) => a + b, 0);
      res.push(Math.round((sum / slice.length) * 10) / 10);
    }
    return res;
  };

  const rawTemps = data.map(r => r.avg_temp);
  const activeRollingAvg = getRollingAvg(rawTemps, rollingWindow);
  const secondaryRollingAvg = getRollingAvg(rawTemps, 30); // 30-day overlay benchmark

  // Slice rolling viewport to latest 90 records to prevent visual squishing
  const displayRange = Math.min(90, data.length);
  const truncatedDates = data.slice(-displayRange).map(r => r.date);
  const truncatedRolling = activeRollingAvg.slice(-displayRange);
  const truncatedSecondary = secondaryRollingAvg.slice(-displayRange);

  // SVG coordinate builders for Section C Rolling Averaging
  const maxTemp = Math.max(...truncatedRolling, ...truncatedSecondary, 25);
  const minTemp = Math.min(...truncatedRolling, ...truncatedSecondary, 5);
  const tempSpan = maxTemp - minTemp || 5;

  const width = 640;
  const height = 180;
  const padding = { left: 35, right: 15, top: 15, bottom: 25 };
  const graphWidth = width - padding.left - padding.right;
  const graphHeight = height - padding.top - padding.bottom;

  const getX = (index: number) => {
    return padding.left + (index / (displayRange - 1)) * graphWidth;
  };
  const getY = (val: number) => {
    return padding.top + graphHeight - ((val - minTemp) / tempSpan) * graphHeight;
  };

  let pathActive = '';
  let pathSecondary = '';
  for (let i = 0; i < displayRange; i++) {
    const x = getX(i);
    const yActive = getY(truncatedRolling[i]);
    const ySecondary = getY(truncatedSecondary[i]);
    if (i === 0) {
      pathActive = `M ${x} ${yActive}`;
      pathSecondary = `M ${x} ${ySecondary}`;
    } else {
      pathActive += ` L ${x} ${yActive}`;
      pathSecondary += ` L ${x} ${ySecondary}`;
    }
  }

  // Auto-interpret relative index pairs
  const generateInterpretation = () => {
    const list: string[] = [];
    
    // Quick auto-regression correlates helper
    const getCorrScore = (col1: string, col2: string) => {
      const x = data.map(r => r[col1 as keyof WeatherRecord] as number);
      const y = data.map(r => r[col2 as keyof WeatherRecord] as number);
      const n = x.length;
      if (n === 0) return 0;
      const xMean = x.reduce((a, b) => a + b, 0) / n;
      const yMean = y.reduce((a, b) => a + b, 0) / n;
      let num = 0, denX = 0, denY = 0;
      for (let i = 0; i < n; i++) {
        const dx = x[i] - xMean;
        const dy = y[i] - yMean;
        num += dx * dy;
        denX += dx * dx;
        denY += dy * dy;
      }
      return denX === 0 || denY === 0 ? 0 : num / Math.sqrt(denX * denY);
    };

    const tempHumidity = getCorrScore('temp_max', 'humidity_max');
    const tempWind = getCorrScore('temp_max', 'windspeed_max');

    if (Math.abs(tempHumidity) > 0.45) {
      list.push(`• **Inverse Heat-Moisture Coupling**: Max Temperature and Relative Humidity exhibit an inverse relationship ($r = ${tempHumidity.toFixed(2)}$). Escalating thermodynamics consistently deplete moisture saturations.`);
    } else {
      list.push(`• **Latent Humidity Index**: Correlation between temperature and humidity is weak ($r = ${tempHumidity.toFixed(2)}$), indicating independent coastal dewpoints.`);
    }

    if (Math.abs(tempWind) > 0.2) {
      list.push(`• **Thermal Kinetic Influence**: Wind speed correlates ${tempWind >= 0 ? 'positively' : 'negatively'} with peaks ($r = ${tempWind.toFixed(2)}$), driving atmospheric convective movements.`);
    }

    return list.join('\n');
  };

  return (
    <div className="flex flex-col gap-6" id="tab_trends_content">
      
      {/* SECTION A — SEASONAL PATTERNS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Heatmap Grid Cell blocks (Month vs Week matrix) - 5 columns */}
        <div className="lg:col-span-5 bg-[#111827] border border-[#1E293B] rounded-2xl p-5 flex flex-col justify-between shadow-lg shadow-black/20">
          <div>
            <h3 className="text-sm font-semibold text-slate-100 font-mono tracking-tight uppercase">Seasonal Heatmap (Month vs Week)</h3>
            <p className="text-[11px] text-[#94A3B8] mt-0.5">Average temperature cells scaled from Blue (Cool) to Red (Hot)</p>
          </div>

          {/* Real-time Heat grid matrix generation */}
          <div className="grid grid-cols-5 gap-1.5 mt-4 border-t border-[#1E293B] pt-4 font-mono text-[10px]">
            {/* Headers row */}
            <div className="text-slate-500 font-bold">Month</div>
            <div className="text-center text-slate-500">Wk 1</div>
            <div className="text-center text-slate-500">Wk 2</div>
            <div className="text-center text-slate-500">Wk 3</div>
            <div className="text-center text-slate-500">Wk 4</div>

            {/* Matrix records of standard intervals (Jan, Mar, May, Jul, Sep, Nov) */}
            {['Jan', 'Mar', 'May', 'Jul', 'Sep', 'Nov'].map(mLabel => {
              const monthIndex = mLabel === 'Jan' ? 1 : mLabel === 'Mar' ? 3 : mLabel === 'May' ? 5 : mLabel === 'Jul' ? 7 : mLabel === 'Sep' ? 9 : 11;
              const subRecords = data.filter(r => r.month === monthIndex);
              
              const getQuarterAvg = (q: number) => {
                const start = q * 7;
                const slice = subRecords.slice(start, start + 7).map(r => r.avg_temp);
                if (slice.length === 0) return 22;
                return Math.round((slice.reduce((acc, v) => acc + v, 0) / slice.length) * 10) / 10;
              };

              return (
                <React.Fragment key={mLabel}>
                  <div className="font-bold text-slate-300 flex items-center">{mLabel}</div>
                  {[0, 1, 2, 3].map(wk => {
                    const avg = getQuarterAvg(wk);
                    let fill = '';
                    if (avg > 34) fill = 'bg-[#EF4444] text-[#0A0F1A]';
                    else if (avg > 28) fill = 'bg-[#F59E0B] text-[#0A0F1A]';
                    else if (avg > 18) fill = 'bg-emerald-600/80 text-slate-100';
                    else fill = 'bg-[#38BDF8] text-[#0A0F1A]';

                    return (
                      <div
                        key={wk}
                        className={`py-2 text-center rounded font-semibold transition-transform hover:scale-[1.08] cursor-help shadow-sm ${fill}`}
                        title={`${mLabel} Week ${wk + 1}: ${avg}°C`}
                      >
                        {Math.round(avg)}°
                      </div>
                    );
                  })}
                </React.Fragment>
              );
            })}
          </div>

          <div className="flex justify-between items-center text-[9px] text-[#94A3B8] font-mono border-t border-[#1E293B] pt-4 mt-3">
            <span>❄️ &lt;18°C Cool</span>
            <span>🌿 18-28°C Pleasant</span>
            <span>🔥 &gt;34°C Extreme</span>
          </div>
        </div>

        {/* Box Plots (Seasons distribution) - 7 columns */}
        <div className="lg:col-span-7 bg-[#111827] border border-[#1E293B] rounded-2xl p-5 flex flex-col shadow-lg shadow-black/20">
          <div className="mb-4 pb-3 border-b border-[#1E293B]">
            <h3 className="text-sm font-semibold text-slate-100 font-mono tracking-tight uppercase">Temperature Distribution by Season</h3>
            <p className="text-[11px] text-[#94A3B8] mt-0.5">Box-whisker parameters marking min, whisker, Q1, median, Q3, and outliners</p>
          </div>
          <div className="flex-1 w-full h-[200px]">
            <SeasonalBoxPlot data={data} />
          </div>
        </div>

      </div>

      {/* SECTION B — CORRELATION ANALYSIS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Pearson correlation Matrix grid - 6 columns */}
        <div className="lg:col-span-6 bg-[#111827] border border-[#1E293B] rounded-2xl p-5 flex flex-col justify-between shadow-lg shadow-black/20">
          <div className="mb-4 pb-3 border-b border-[#1E293B]">
            <h3 className="text-sm font-semibold text-slate-100 font-mono tracking-tight uppercase">Pearson Correlation Matrix</h3>
            <p className="text-[11px] text-[#94A3B8] mt-0.5">Correlative dependencies between numeric indices</p>
          </div>
          <div className="w-full">
            <CorrelationMatrixGrid data={data} />
          </div>
        </div>

        {/* Scatter plot grid + auto generated text metrics - 6 columns */}
        <div className="lg:col-span-6 bg-[#111827] border border-[#1E293B] rounded-2xl p-5 flex flex-col justify-between shadow-lg shadow-black/20">
          <div className="mb-4 pb-3 border-b border-[#1E293B]">
            <h3 className="text-sm font-semibold text-slate-100 font-mono tracking-tight uppercase">Bi-Variate joint dispersion</h3>
            <p className="text-[11px] text-[#94A3B8] mt-0.5">Max Temperature (X) vs Humidity (Y) with red linear regression line</p>
          </div>
          <div className="h-[155px] w-full">
            <BivariateScatterPlot data={data} />
          </div>
          {/* Outbound interpreted summaries */}
          <div className="bg-[#0A0F1A]/80 border border-[#1E293B] rounded-xl p-3.5 mt-3">
            <div className="flex items-center gap-2 mb-1.5">
              <Cpu className="w-4 h-4 text-[#38BDF8]" />
              <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-slate-200">System Extracted Insights</span>
            </div>
            <div className="text-[10.5px] font-mono leading-relaxed text-slate-400 font-mono whitespace-pre-wrap">
              {generateInterpretation()}
            </div>
          </div>
        </div>

      </div>

      {/* SECTION C — ROLLING AVERAGES SMOOTH CORES */}
      <div className="bg-[#111827] border border-[#1E293B] rounded-2xl p-5 flex flex-col shadow-lg shadow-black/20">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 pb-3 border-b border-[#1E293B] gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-100 font-mono tracking-tight uppercase flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#22C55E]" />
              <span>Smoothed Rolling Average Temperature Trends</span>
            </h3>
            <p className="text-[11px] text-[#94A3B8] mt-0.5">Filtering seasonal anomalies utilizing slide rolling window algorithms</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10.5px] font-mono text-[#94A3B8]">Smooth window:</span>
            <div className="flex border border-[#1E293B] rounded-lg overflow-hidden bg-[#0A0F1A]">
              {([7, 14, 30] as const).map(wSize => (
                <button
                  key={wSize}
                  onClick={() => setRollingWindow(wSize)}
                  className={`px-3 py-1 text-xs font-semibold font-mono ${rollingWindow === wSize ? 'bg-[#22C55E] text-[#0A0F1A]' : 'text-[#94A3B8] hover:bg-slate-800'}`}
                >
                  {wSize}D
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Rolling SVG line graphs */}
        <div className="w-full relative">
          <div className="h-[200px] w-full">
            <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height} `} preserveAspectRatio="none" className="overflow-visible">
              
              {/* Grid lines */}
              {[minTemp, (minTemp + maxTemp) / 2, maxTemp].map((val, i) => (
                <g key={i}>
                  <line
                    x1={padding.left}
                    y1={getY(val)}
                    x2={width - padding.right}
                    y2={getY(val)}
                    stroke="#1E293B"
                    strokeWidth={1}
                    strokeDasharray="4,4"
                  />
                  <text
                    x={padding.left - 6}
                    y={getY(val) + 4}
                    fill="#94A3B8"
                    fontSize={9}
                    className="font-mono text-end"
                    textAnchor="end"
                  >
                    {Math.round(val)}°C
                  </text>
                </g>
              ))}

              {/* Timeline date bounds */}
              <text x={padding.left + 5} y={height - 5} fill="#566275" fontSize={8} className="font-mono">{truncatedDates[0]}</text>
              <text x={width - padding.right - 5} y={height - 5} fill="#566275" fontSize={8} textAnchor="end" className="font-mono">{truncatedDates[truncatedDates.length - 1]}</text>

              {/* 30d background overlay reference - Purple line */}
              <path d={pathSecondary} fill="none" stroke="#A78BFA" strokeWidth={1} strokeDasharray="3,1" opacity={0.65} />

              {/* Target active average - Green solid line */}
              <path d={pathActive} fill="none" stroke="#22C55E" strokeWidth={2.5} strokeLinejoin="round" />

            </svg>
          </div>

          <div className="flex justify-center items-center gap-6 mt-3 text-xs font-mono">
            <div className="flex items-center gap-2 text-[#22C55E]">
              <span className="w-3.5 h-0.5 bg-[#22C55E]" />
              <span>Active {rollingWindow}-Day Rolling Average</span>
            </div>
            <div className="flex items-center gap-2 text-purple-400">
              <span className="w-3.5 h-0.5 bg-purple-400 border-dashed border-t" />
              <span>Benchmark 30-Day Smoothing Baseline</span>
            </div>
          </div>
        </div>

      </div>
      
    </div>
  );
}
