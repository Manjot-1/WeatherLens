/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { WeatherRecord } from '../../types';

// Resize Observer Hook to auto-calculate box dimensions safely without window dependencies
export function useElementSize<T extends HTMLElement>() {
  const [size, setSize] = useState({ width: 500, height: 300 });
  const ref = useRef<T>(null);

  useEffect(() => {
    if (!ref.current) return;
    const element = ref.current;
    
    // Initial measure
    setSize({
      width: element.clientWidth || 500,
      height: element.clientHeight || 300
    });

    const observer = new ResizeObserver((entries) => {
      if (!entries || entries.length === 0) return;
      const entry = entries[0];
      const { width, height } = entry.contentRect;
      setSize({
        width: Math.max(100, width),
        height: Math.max(100, height)
      });
    });

    observer.observe(element);
    return () => {
      observer.unobserve(element);
    };
  }, []);

  return [ref, size] as const;
}

// 1. TEMPERATURE TIMELINE CHART WITH SLIDER ZOOM
interface TimelineProps {
  data: WeatherRecord[];
  comparisonData?: WeatherRecord[];
  primaryCity: string;
  comparisonCity?: string;
  isComparisonActive: boolean;
  tempUnit: 'C' | 'F';
}

export function TemperatureTimelineChart({
  data,
  comparisonData,
  primaryCity,
  comparisonCity,
  isComparisonActive,
  tempUnit
}: TimelineProps) {
  const [containerRef, size] = useElementSize<HTMLDivElement>();
  const [sliderIndex, setSliderIndex] = useState<[number, number]>([0, data.length - 1]);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  // Reset slider boundaries when data stream shifts
  useEffect(() => {
    setSliderIndex([Math.max(0, data.length - 90), data.length - 1]);
  }, [data.length]);

  const convertTemp = (c: number) => {
    if (tempUnit === 'F') return Math.round((c * 9/5 + 32) * 10) / 10;
    return c;
  };

  const visibleData = data.slice(sliderIndex[0], sliderIndex[1] + 1);
  const visibleCompData = isComparisonActive && comparisonData ? comparisonData.slice(sliderIndex[0], sliderIndex[1] + 1) : [];

  if (visibleData.length === 0) return <div className="text-[#94A3B8] text-center py-10 font-mono">No data visible in bounds.</div>;

  // Max and Min aggregates
  const allMaxs = visibleData.map(r => r.temp_max).concat(visibleCompData.map(r => r.temp_max));
  const allMins = visibleData.map(r => r.temp_min).concat(visibleCompData.map(r => r.temp_min));
  const maxTemp = Math.max(...allMaxs, 10);
  const minTemp = Math.min(...allMins, -2);
  const tempSpan = (maxTemp - minTemp) || 5;

  const padding = { left: 45, right: 25, top: 25, bottom: 40 };
  const graphWidth = size.width - padding.left - padding.right;
  const graphHeight = size.height - padding.top - padding.bottom;

  // Coordinate getters
  const getX = (index: number) => {
    return padding.left + (index / (visibleData.length - 1)) * graphWidth;
  };
  const getY = (val: number) => {
    return padding.top + graphHeight - ((val - minTemp) / tempSpan) * graphHeight;
  };

  // Build SVG Paths
  let maxPath = '';
  let minPath = '';
  let avgPath = '';
  let areaPath = '';

  visibleData.forEach((r, idx) => {
    const x = getX(idx);
    const yMax = getY(r.temp_max);
    const yMin = getY(r.temp_min);
    const yAvg = getY(r.avg_temp);

    if (idx === 0) {
      maxPath = `M ${x} ${yMax}`;
      minPath = `M ${x} ${yMin}`;
      avgPath = `M ${x} ${yAvg}`;
      areaPath = `M ${x} ${yMax}`;
    } else {
      maxPath += ` L ${x} ${yMax}`;
      minPath += ` L ${x} ${yMin}`;
      avgPath += ` L ${x} ${yAvg}`;
      areaPath += ` L ${x} ${yMax}`;
    }
  });

  // Complete filled area path between max and min
  for (let idx = visibleData.length - 1; idx >= 0; idx--) {
    const x = getX(idx);
    const yMin = getY(visibleData[idx].temp_min);
    areaPath += ` L ${x} ${yMin}`;
  }
  if (visibleData.length > 0) {
    areaPath += ' Z';
  }

  // Duplicate path generators for secondary city comparison
  let compMaxPath = '';
  let compMinPath = '';
  if (isComparisonActive && visibleCompData.length > 0) {
    visibleCompData.forEach((r, idx) => {
      const idxAligned = Math.min(idx, visibleCompData.length - 1);
      const x = getX(idxAligned);
      const yMax = getY(r.temp_max);
      const yMin = getY(r.temp_min);
      if (idx === 0) {
        compMaxPath = `M ${x} ${yMax}`;
        compMinPath = `M ${x} ${yMin}`;
      } else {
        compMaxPath += ` L ${x} ${yMax}`;
        compMinPath += ` L ${x} ${yMin}`;
      }
    });
  }

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    if (clientX >= padding.left && clientX <= size.width - padding.right) {
      const relativeX = clientX - padding.left;
      const indexRatio = relativeX / graphWidth;
      const rawIdx = Math.round(indexRatio * (visibleData.length - 1));
      const idx = Math.max(0, Math.min(visibleData.length - 1, rawIdx));
      
      setHoverIndex(idx);
      setTooltipPos({ x: e.clientX - rect.left + 15, y: clientY - 30 });
    } else {
      setHoverIndex(null);
    }
  };

  const gridTicks = 5;
  const yTicks = Array.from({ length: gridTicks }).map((_, i) => {
    const val = minTemp + (i * tempSpan) / (gridTicks - 1);
    return val;
  });

  return (
    <div className="w-full h-full flex flex-col justify-between" id="weather_timeline_card">
      <div ref={containerRef} className="relative flex-1 min-h-[220px]">
        <svg
          width={size.width}
          height={size.height}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIndex(null)}
          className="cursor-crosshair overflow-visible"
        >
          {/* Y Grid lines */}
          {yTicks.map((val, i) => (
            <g key={i}>
              <line
                x1={padding.left}
                y1={getY(val)}
                x2={size.width - padding.right}
                y2={getY(val)}
                stroke="#1E293B"
                strokeWidth={1}
                strokeDasharray="4,4"
              />
              <text
                x={padding.left - 8}
                y={getY(val) + 4}
                fill="#94A3B8"
                fontSize={10}
                className="font-mono text-right"
                textAnchor="end"
              >
                {Math.round(convertTemp(val))}°{tempUnit}
              </text>
            </g>
          ))}

          {/* X Dates Labels */}
          {visibleData.map((r, i) => {
            const step = Math.max(1, Math.floor(visibleData.length / 5));
            if (i % step === 0 || i === visibleData.length - 1) {
              const dateObj = new Date(r.date);
              const dateFormatted = `${dateObj.getDate()} ${dateObj.toLocaleString('en-US', { month: 'short' })}`;
              return (
                <text
                  key={i}
                  x={getX(i)}
                  y={size.height - padding.bottom + 16}
                  fill="#94A3B8"
                  fontSize={10}
                  textAnchor="middle"
                  className="font-mono"
                >
                  {dateFormatted}
                </text>
              );
            }
            return null;
          })}

          {/* Primary City Shaded Range Area */}
          <path d={areaPath} fill="rgba(56, 189, 248, 0.08)" stroke="none" />

          {/* Graph lines - Primary City */}
          <path d={maxPath} fill="none" stroke="#EF4444" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
          <path d={minPath} fill="none" stroke="#38BDF8" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          <path d={avgPath} fill="none" stroke="#22C55E" strokeWidth={1.5} strokeDasharray="3,3" />

          {/* Comparison City overlays */}
          {isComparisonActive && visibleCompData.length > 0 && (
            <>
              <path d={compMaxPath} fill="none" stroke="#F59E0B" strokeWidth={1.5} strokeDasharray="2,2" />
              <path d={compMinPath} fill="none" stroke="#A78BFA" strokeWidth={1.5} strokeDasharray="2,2" />
            </>
          )}

          {/* Hover Crosshairs & Points */}
          {hoverIndex !== null && visibleData[hoverIndex] && (
            <g>
              <line
                x1={getX(hoverIndex)}
                y1={padding.top}
                x2={getX(hoverIndex)}
                y2={size.height - padding.bottom}
                stroke="#94A3B8"
                strokeWidth={1}
                strokeDasharray="2,2"
              />
              
              {/* Primary dots */}
              <circle cx={getX(hoverIndex)} cy={getY(visibleData[hoverIndex].temp_max)} r={5} fill="#EF4444" />
              <circle cx={getX(hoverIndex)} cy={getY(visibleData[hoverIndex].temp_min)} r={5} fill="#38BDF8" />
              <circle cx={getX(hoverIndex)} cy={getY(visibleData[hoverIndex].avg_temp)} r={4} fill="#22C55E" />

              {/* Comparison dots */}
              {isComparisonActive && visibleCompData[hoverIndex] && (
                <>
                  <circle cx={getX(hoverIndex)} cy={getY(visibleCompData[hoverIndex].temp_max)} r={4} fill="#F59E0B" />
                  <circle cx={xl => getX(hoverIndex)} cy={getY(visibleCompData[hoverIndex].temp_min)} r={4} fill="#A78BFA" />
                </>
              )}
            </g>
          )}
        </svg>

        {/* Floating Tooltip Box */}
        {hoverIndex !== null && visibleData[hoverIndex] && (
          <div
            className="absolute z-20 bg-[#111827] border border-[#1E293B] shadow-2xl p-3 rounded-lg text-xs font-mono text-slate-200 pointer-events-none"
            style={{ left: `${tooltipPos.x}px`, top: `${tooltipPos.y}px`, transform: 'translateY(-50%)' }}
          >
            <div className="font-bold text-slate-300 border-b border-[#1E293B] pb-1 mb-1">
              📅 {new Date(visibleData[hoverIndex].date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
            </div>
            
            <div className="flex justify-between gap-6 mb-0.5">
              <span className="text-[#94A3B8]">{primaryCity} High:</span>
              <span className="font-bold text-[#EF4444]">{convertTemp(visibleData[hoverIndex].temp_max)}°{tempUnit}</span>
            </div>
            <div className="flex justify-between gap-6 mb-0.5">
              <span className="text-[#94A3B8]">{primaryCity} Low:</span>
              <span className="font-bold text-[#38BDF8]">{convertTemp(visibleData[hoverIndex].temp_min)}°{tempUnit}</span>
            </div>
            <div className="flex justify-between gap-6 mb-1">
              <span className="text-[#94A3B8]">{primaryCity} Avg:</span>
              <span className="font-bold text-[#22C55E]">{convertTemp(visibleData[hoverIndex].avg_temp)}°{tempUnit}</span>
            </div>

            {isComparisonActive && visibleCompData[hoverIndex] && (
              <div className="border-t border-[#1E293B] pt-1 mt-1">
                <div className="flex justify-between gap-6 mb-0.5">
                  <span className="text-[#94A3B8]">{comparisonCity} High:</span>
                  <span className="font-bold text-[#F59E0B]">{convertTemp(visibleCompData[hoverIndex].temp_max)}°{tempUnit}</span>
                </div>
                <div className="flex justify-between gap-6">
                  <span className="text-[#94A3B8]">{comparisonCity} Low:</span>
                  <span className="font-bold text-[#A78BFA]">{convertTemp(visibleCompData[hoverIndex].temp_min)}°{tempUnit}</span>
                </div>
              </div>
            )}
            
            <div className="text-[10px] text-slate-400 border-t border-[#1E293B] pt-1 mt-1 flex justify-between">
              <span>💧 Humidity: {visibleData[hoverIndex].humidity_max}%</span>
              <span>💨 Wind: {visibleData[hoverIndex].windspeed_max} km/h</span>
            </div>
          </div>
        )}
      </div>

      {/* RANGESLIDER CONTROLLER */}
      <div className="px-10 py-1 bg-[#111827] border-t border-[#1E293B] flex items-center justify-between text-xs font-mono text-[#94A3B8] gap-4 rounded-b-lg">
        <span>Zoom Window:</span>
        <div className="flex-1 px-4 relative flex items-center h-8">
          <input
            type="range"
            min={0}
            max={data.length - 10}
            value={sliderIndex[0]}
            onChange={(e) => {
              const val = parseInt(e.target.value);
              setSliderIndex([val, Math.max(val + 9, sliderIndex[1])]);
            }}
            className="w-full accent-[#38BDF8] bg-slate-800 rounded-lg appearance-none h-1.5 cursor-pointer max-w-[200px]"
          />
          <span className="mx-2">to</span>
          <input
            type="range"
            min={sliderIndex[0] + 9}
            max={data.length - 1}
            value={sliderIndex[1]}
            onChange={(e) => {
              const val = parseInt(e.target.value);
              setSliderIndex([sliderIndex[0], val]);
            }}
            className="w-full accent-[#38BDF8] bg-slate-800 rounded-lg appearance-none h-1.5 cursor-pointer max-w-[200px]"
          />
        </div>
        <span className="text-slate-300 font-semibold">{visibleData.length} records selected</span>
      </div>
    </div>
  );
}

// 2. PIE / DONUT BREAKDOWN CHART
interface DonutProps {
  data: WeatherRecord[];
}

export function PieDonutChart({ data }: DonutProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Group weather codes
  // 0: Sunny, 1-3: Cloudy, Rain/drizzle (51-65, 80-82): Rainy, Storms (95-99): Stormy
  let sunny = 0, cloudy = 0, rainy = 0, stormy = 0;

  data.forEach(r => {
    const code = r.weathercode;
    if (code === 0) sunny++;
    else if (code >= 1 && code <= 3) cloudy++;
    else if (code >= 95 && code <= 99) stormy++;
    else rainy++;
  });

  const total = sunny + cloudy + rainy + stormy || 1;
  const slices = [
    { label: 'Sunny Days ☀️', count: sunny, pct: (sunny / total) * 100, color: '#F59E0B' },
    { label: 'Cloudy Days ☁️', count: cloudy, pct: (cloudy / total) * 100, color: '#94A3B8' },
    { label: 'Rainy Days 🌧️', count: rainy, pct: (rainy / total) * 100, color: '#38BDF8' },
    { label: 'Stormy Days ⛈️', count: stormy, pct: (stormy / total) * 100, color: '#EF4444' }
  ].filter(s => s.count > 0);

  const size = 180;
  const center = size / 2;
  const radius = 65;
  const strokeWidth = 24;

  let cumulativeAngle = 0;

  // Build SVG Arcs
  const arcs = slices.map((slice, idx) => {
    const angle = (slice.pct / 100) * 360;
    const startAngle = cumulativeAngle;
    const endAngle = cumulativeAngle + angle;
    cumulativeAngle = endAngle;

    // Convert polar coordinates to Cartesian
    const toRadians = (deg: number) => (deg - 90) * Math.PI / 180;
    
    const x1 = center + radius * Math.cos(toRadians(startAngle));
    const y1 = center + radius * Math.sin(toRadians(startAngle));
    const x2 = center + radius * Math.cos(toRadians(endAngle));
    const y2 = center + radius * Math.sin(toRadians(endAngle));

    const largeArcFlag = angle > 180 ? 1 : 0;
    const pathData = `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}`;

    return {
      pathData,
      color: slice.color,
      label: slice.label,
      pct: slice.pct,
      count: slice.count
    };
  });

  return (
    <div className="flex flex-col md:flex-row items-center justify-around p-4 h-full" id="donut_weather_states">
      <div className="relative w-[180px] h-[180px]">
        <svg width={size} height={size}>
          {arcs.map((arc, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <path
                key={idx}
                d={arc.pathData}
                fill="none"
                stroke={arc.color}
                strokeWidth={isHovered ? strokeWidth + 6 : strokeWidth}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="transition-all duration-200 cursor-pointer"
                strokeLinecap="round"
              />
            );
          })}
        </svg>
        {/* Center text overlay */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          {hoveredIdx !== null ? (
            <>
              <span className="text-[10px] text-[#94A3B8] uppercase font-mono">{slices[hoveredIdx].label.split(' ')[0]}</span>
              <span className="text-lg font-mono font-bold text-slate-200 mt-0.5">{Math.round(slices[hoveredIdx].pct)}%</span>
              <span className="text-[10px] text-slate-400 font-mono">{slices[hoveredIdx].count} days</span>
            </>
          ) : (
            <>
              <span className="text-xl font-mono font-bold text-[#38BDF8]">{data.length}</span>
              <span className="text-[9px] text-[#94A3B8] tracking-widest font-mono uppercase">Total Days</span>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2 font-mono text-xs text-[#94A3B8] border-l border-[#1E293B] pl-6 mt-4 md:mt-0">
        {slices.map((slice, idx) => (
          <div
            key={idx}
            className={`flex items-center gap-3 py-1 px-2 rounded cursor-pointer transition-colors ${hoveredIdx === idx ? 'bg-slate-800/50 text-slate-100' : 'hover:bg-slate-800/20'}`}
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: slice.color }}></span>
            <div className="flex justify-between w-40 gap-4">
              <span>{slice.label}</span>
              <span className="font-bold text-slate-200 text-right">{Math.round(slice.pct)}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// 3. WEEKLY PRECIPITATION BAR CHART
interface ChartDataProps {
  data: WeatherRecord[];
}

export function WeeklyPrecipitationChart({ data }: ChartDataProps) {
  const [containerRef, size] = useElementSize<HTMLDivElement>();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Take the last 14 records to present or compile weekly
  const displayData = data.slice(-14);

  const maxPrec = Math.max(...displayData.map(r => r.precipitation), 5);
  const padding = { left: 35, right: 15, top: 20, bottom: 35 };
  const graphWidth = size.width - padding.left - padding.right;
  const graphHeight = size.height - padding.top - padding.bottom;

  const barWidth = Math.max(4, (graphWidth / displayData.length) - 8);

  const getX = (index: number) => {
    return padding.left + (index / displayData.length) * graphWidth;
  };

  const getY = (val: number) => {
    return padding.top + graphHeight - (val / maxPrec) * graphHeight;
  };

  return (
    <div ref={containerRef} className="w-full h-full min-h-[160px] relative">
      <svg width={size.width} height={size.height}>
        {/* Y Grid line ticks */}
        {[0, maxPrec / 2, maxPrec].map((val, i) => (
          <g key={i}>
            <line
              x1={padding.left}
              y1={getY(val)}
              x2={size.width - padding.right}
              y2={getY(val)}
              stroke="#1E293B"
              strokeWidth={1}
              strokeDasharray="4,4"
            />
            <text
              x={padding.left - 6}
              y={getY(val) + 3}
              fill="#94A3B8"
              fontSize={9}
              className="font-mono text-right"
              textAnchor="end"
            >
              {Math.round(val)} mm
            </text>
          </g>
        ))}

        {/* Dynamic bar blocks */}
        {displayData.map((r, i) => {
          const x = getX(i) + 4;
          const y = getY(r.precipitation);
          const h = Math.max(1, graphHeight - (hValue => getY(r.precipitation) - padding.top)(y));
          
          const isHovered = hoveredIdx === i;

          return (
            <g key={i}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={h}
                fill={r.precipitation > 20 ? '#EF4444' : isHovered ? '#38BDF8' : 'rgba(56, 189, 248, 0.75)'}
                rx={1.5}
                className="transition-all duration-150 cursor-pointer"
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
              {/* Day numbers labels */}
              {i % 2 === 0 && (
                <text
                  x={x + barWidth / 2}
                  y={size.height - padding.bottom + 15}
                  fill="#94A3B8"
                  fontSize={8}
                  textAnchor="middle"
                  className="font-mono"
                >
                  {r.date.split('-')[2]}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {hoveredIdx !== null && displayData[hoveredIdx] && (
        <div className="absolute top-2 right-4 bg-[#111827] border border-[#1E293B] shadow px-2 py-1 rounded text-[10px] font-mono text-slate-200">
          📅 {displayData[hoveredIdx].date}: <span className="font-bold text-[#38BDF8]">{displayData[hoveredIdx].precipitation} mm</span>
        </div>
      )}
    </div>
  );
}

// 4. MONTHLY AVERAGE TEMPERATURE BAR CHART
export function MonthlyAvgTempChart({ data }: ChartDataProps) {
  const [containerRef, size] = useElementSize<HTMLDivElement>();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Group by month
  const monthlySums: Record<string, { sum: number; count: number }> = {};
  data.forEach(r => {
    if (!monthlySums[r.month_name]) {
      monthlySums[r.month_name] = { sum: 0, count: 0 };
    }
    monthlySums[r.month_name].sum += r.avg_temp;
    monthlySums[r.month_name].count += 1;
  });

  const MONTH_ORDER = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const processedData = MONTH_ORDER.map(mName => {
    const matched = monthlySums[mName];
    return {
      month: mName.substring(0, 3),
      avgTemp: matched ? Math.round((matched.sum / matched.count) * 10) / 10 : 0
    };
  }).filter(item => item.avgTemp !== 0);

  const maxTemp = Math.max(...processedData.map(r => r.avgTemp), 20);
  const padding = { left: 30, right: 10, top: 20, bottom: 35 };
  const graphWidth = size.width - padding.left - padding.right;
  const graphHeight = size.height - padding.top - padding.bottom;

  const barWidth = Math.max(5, (graphWidth / processedData.length) - 10);

  const getX = (index: number) => {
    return padding.left + (index / processedData.length) * graphWidth;
  };

  const getY = (val: number) => {
    return padding.top + graphHeight - (val / maxTemp) * graphHeight;
  };

  return (
    <div ref={containerRef} className="w-full h-full min-h-[160px] relative">
      <svg width={size.width} height={size.height}>
        {/* Y ticks */}
        {[0, maxTemp / 2, maxTemp].map((val, i) => (
          <g key={i}>
            <line
              x1={padding.left}
              y1={getY(val)}
              x2={size.width - padding.right}
              y2={getY(val)}
              stroke="#1E293B"
              strokeWidth={1}
              strokeDasharray="4,4"
            />
            <text
              x={padding.left - 6}
              y={getY(val) + 3}
              fill="#94A3B8"
              fontSize={9}
              className="font-mono text-right"
              textAnchor="end"
            >
              {Math.round(val)}°
            </text>
          </g>
        ))}

        {/* Bar blocks */}
        {processedData.map((r, i) => {
          const x = getX(i) + 5;
          const y = getY(r.avgTemp);
          const h = Math.max(1, graphHeight - (y - padding.top));
          const isHovered = hoveredIdx === i;

          return (
            <g key={i}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={h}
                fill={isHovered ? '#22C55E' : 'rgba(34, 197, 94, 0.75)'}
                rx={1.5}
                className="transition-all duration-150 cursor-pointer"
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
              <text
                x={x + barWidth / 2}
                y={size.height - padding.bottom + 15}
                fill="#94A3B8"
                fontSize={9}
                textAnchor="middle"
                className="font-mono"
              >
                {r.month}
              </text>
            </g>
          );
        })}
      </svg>

      {hoveredIdx !== null && processedData[hoveredIdx] && (
        <div className="absolute top-2 right-4 bg-[#111827] border border-[#1E293B] shadow px-2 py-1 rounded text-[10px] font-mono text-slate-200">
          📊 {processedData[hoveredIdx].month}: <span className="font-bold text-[#22C55E]">{processedData[hoveredIdx].avgTemp}°C</span>
        </div>
      )}
    </div>
  );
}

// 5. WIND SPEED GAUGE COMPONENT (INTERACTIVE GAUGE)
interface GaugeProps {
  currentSpeed: number;
  maxSpeedLimit: number;
}

export function WindSpeedGauge({ currentSpeed, maxSpeedLimit }: GaugeProps) {
  const size = 180;
  const radius = 60;
  const center = size / 2;

  // Gauge angles run -180 deg to 0 deg (or 225 to -45 for pleasant circle)
  const startAngle = 135;
  const endAngle = 405;
  const totalAngle = endAngle - startAngle;

  const currentAngle = angleRatio => startAngle + (Math.min(1.0, Math.max(0, currentSpeed / (maxSpeedLimit || 80)))) * totalAngle;
  const angle = currentAngle(currentSpeed);

  const polarToCartesian = (cx: number, cy: number, r: number, angleInDegrees: number) => {
    const angleInRadians = (angleInDegrees - 90) * Math.PI / 180.0;
    return {
      x: cx + (r * Math.cos(angleInRadians)),
      y: cy + (r * Math.sin(angleInRadians))
    };
  };

  // Convert angles to curves
  const startCoord = polarToCartesian(center, center + 5, radius, startAngle);
  const endCoord = polarToCartesian(center, center + 5, radius, endAngle);
  const activeCoord = polarToCartesian(center, center + 5, radius, angle);

  const largeArcFlag = totalAngle > 180 ? 1 : 0;
  
  const baseTrackPath = `M ${startCoord.x} ${startCoord.y} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${endCoord.x} ${endCoord.y}`;
  
  const activeArcFlag = (angle - startAngle) > 180 ? 1 : 0;
  const activeTrackPath = `M ${startCoord.x} ${startCoord.y} A ${radius} ${radius} 0 ${activeArcFlag} 1 ${activeCoord.x} ${activeCoord.y}`;

  // Needle tip
  const needleTip = polarToCartesian(center, center + 5, radius - 8, angle);

  return (
    <div className="flex flex-col items-center justify-center p-4 h-full" id="wind_gauge_indicator">
      <div className="relative" style={{ width: size, height: size - 30 }}>
        <svg width={size} height={size}>
          {/* Base track */}
          <path d={baseTrackPath} fill="none" stroke="#1E293B" strokeWidth={10} strokeLinecap="round" />
          
          {/* Active track based on intensity colors */}
          <path
            d={activeTrackPath}
            fill="none"
            stroke={currentSpeed > 50 ? '#EF4444' : currentSpeed > 25 ? '#F59E0B' : '#38BDF8'}
            strokeWidth={10}
            strokeLinecap="round"
          />

          {/* Needle Pin Indicator */}
          <line
            x1={center}
            y1={center + 5}
            x2={needleTip.x}
            y2={needleTip.y}
            stroke="#F1F5F9"
            strokeWidth={3.5}
            strokeLinecap="round"
          />

          {/* Core Indicator anchor */}
          <circle cx={center} cy={center + 5} r={8} fill="#111827" stroke="#F1F5F9" strokeWidth={2} />

          {/* Bounds descriptions */}
          <text x={startCoord.x - 4} y={startCoord.y + 12} fill="#94A3B8" fontSize={9} fontStyle="italic" textAnchor="middle" className="font-mono">0</text>
          <text x={endCoord.x + 4} y={endCoord.y + 12} fill="#94A3B8" fontSize={9} fontStyle="italic" textAnchor="middle" className="font-mono">{Math.round(maxSpeedLimit)}</text>
        </svg>

        {/* Statistics Text Overlay */}
        <div className="absolute inset-x-0 bottom-1 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-xl font-mono font-bold text-slate-100">{currentSpeed}</span>
          <span className="text-[9px] text-[#94A3B8] tracking-wider font-mono uppercase">km/h Speed</span>
        </div>
      </div>
    </div>
  );
}

// 6. SEASONAL BOX AND WHISKER PLOT
interface BoxPlotProps {
  data: WeatherRecord[];
}

export function SeasonalBoxPlot({ data }: BoxPlotProps) {
  const [containerRef, size] = useElementSize<HTMLDivElement>();

  // Extract distributions by season
  const seasons: ('Spring' | 'Summer' | 'Monsoon' | 'Winter' | 'Autumn')[] = [
    'Spring', 'Summer', 'Monsoon', 'Autumn', 'Winter'
  ];

  const distributions = seasons.map(seasonName => {
    const seasonVals = data.filter(r => r.season === seasonName).map(r => r.temp_max).sort((a, b) => a - b);
    const n = seasonVals.length;

    if (n === 0) {
      return { season: seasonName, min: 20, q1: 22, median: 25, q3: 28, max: 30, outliers: [] };
    }

    const min = seasonVals[0];
    const max = seasonVals[n - 1];
    const q1 = seasonVals[Math.floor(n * 0.25)];
    const q3 = seasonVals[Math.floor(n * 0.75)];
    const median = seasonVals[Math.floor(n * 0.5)];
    
    // Outliers logic
    const iqr = q3 - q1;
    const lowerBound = q1 - 1.5 * iqr;
    const upperBound = q3 + 1.5 * iqr;

    const clean = seasonVals.filter(v => v >= lowerBound && v <= upperBound);
    const outliers = seasonVals.filter(v => v < lowerBound || v > upperBound);

    return {
      season: seasonName,
      min: clean[0] ?? min,
      q1,
      median,
      q3,
      max: clean[clean.length - 1] ?? max,
      outliers: outliers.slice(0, 10) // clip outer
    };
  });

  const allMax = Math.max(...distributions.map(d => d.max), 40);
  const allMin = Math.min(...distributions.map(d => d.min), 5);
  const span = allMax - allMin || 5;

  const padding = { left: 40, right: 15, top: 20, bottom: 35 };
  const graphWidth = size.width - padding.left - padding.right;
  const graphHeight = size.height - padding.top - padding.bottom;

  const getX = (index: number) => {
    return padding.left + ((index + 0.5) / distributions.length) * graphWidth;
  };

  const getY = (val: number) => {
    return padding.top + graphHeight - ((val - allMin) / span) * graphHeight;
  };

  return (
    <div ref={containerRef} className="w-full h-full min-h-[200px] relative">
      <svg width={size.width} height={size.height}>
        {/* Y bounds lines */}
        {[allMin, (allMin + allMax) / 2, allMax].map((val, i) => (
          <g key={i}>
            <line
              x1={padding.left}
              y1={getY(val)}
              x2={size.width - padding.right}
              y2={getY(val)}
              stroke="#1E293B"
              strokeWidth={1}
              strokeDasharray="4,4"
            />
            <text
              x={padding.left - 6}
              y={getY(val) + 3}
              fill="#94A3B8"
              fontSize={9}
              className="font-mono text-end"
              textAnchor="end"
            >
              {Math.round(val)}°C
            </text>
          </g>
        ))}

        {/* Box drawings */}
        {distributions.map((d, i) => {
          const x = getX(i);
          const yMedian = getY(d.median);
          const yQ1 = getY(d.q1);
          const yQ3 = getY(d.q3);
          const yMin = getY(d.min);
          const yMax = getY(d.max);

          const cardWidth = 36;

          return (
            <g key={i}>
              {/* Whiskers vertical stem */}
              <line x1={x} y1={yMax} x2={x} y2={yMin} stroke="#38BDF8" strokeWidth={1.5} />
              <line x1={x - 8} y1={yMin} x2={x + 8} y2={yMin} stroke="#38BDF8" strokeWidth={1.5} />
              <line x1={x - 8} y1={yMax} x2={x + 8} y2={yMax} stroke="#38BDF8" strokeWidth={1.5} />

              {/* Interquartile Block */}
              <rect
                x={x - cardWidth / 2}
                y={yQ3}
                width={cardWidth}
                height={Math.max(2, yQ1 - yQ3)}
                fill="#111827"
                stroke="#38BDF8"
                strokeWidth={2}
                rx={2}
              />
              {/* Median Line */}
              <line x1={x - cardWidth / 2} y1={yMedian} x2={x + cardWidth / 2} y2={yMedian} stroke="#22C55E" strokeWidth={2.5} />

              {/* Outliers dots */}
              {d.outliers.map((ov, oi) => (
                <circle key={oi} cx={x} cy={getY(ov)} r={3.5} fill="#EF4444" />
              ))}

              {/* Season Labels */}
              <text
                x={x}
                y={size.height - padding.bottom + 16}
                fill="#94A3B8"
                fontSize={9}
                textAnchor="middle"
                className="font-mono"
              >
                {d.season}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// 7. CORRELATION MATRIX GRID
interface CorrelationProps {
  data: WeatherRecord[];
}

export function CorrelationMatrixGrid({ data }: CorrelationProps) {
  const variables = [
    { label: 'Max Temp', key: 'temp_max' },
    { label: 'Min Temp', key: 'temp_min' },
    { label: 'Avg Temp', key: 'avg_temp' },
    { label: 'Precipitation', key: 'precipitation' },
    { label: 'Humidity', key: 'humidity_max' },
    { label: 'Wind Speed', key: 'windspeed_max' }
  ];

  const getCorrelation = (xKey: string, yKey: string) => {
    const xVals = data.map(r => r[xKey as keyof WeatherRecord] as number);
    const yVals = data.map(r => r[yKey as keyof WeatherRecord] as number);
    const n = Math.min(xVals.length, yVals.length);
    if (n === 0) return 0;

    const xSum = xVals.reduce((a, b) => a + b, 0);
    const ySum = yVals.reduce((a, b) => a + b, 0);
    const xMean = xSum / n;
    const yMean = ySum / n;

    let num = 0;
    let denX = 0;
    let denY = 0;

    for (let i = 0; i < n; i++) {
      const dx = xVals[i] - xMean;
      const dy = yVals[i] - yMean;
      num += dx * dy;
      denX += dx * dx;
      denY += dy * dy;
    }

    if (denX === 0 || denY === 0) return 0;
    return num / Math.sqrt(denX * denY);
  };

  return (
    <div className="w-full flex flex-col justify-center gap-1 overflow-x-auto p-4 bg-[#111827] rounded-lg border border-[#1E293B]" id="correlation_matrix_plot">
      {/* Header index */}
      <div className="flex gap-1 h-8 items-center border-b border-[#1E293B] pb-2 mb-1">
        <div className="w-24 text-[10px] font-mono text-[#94A3B8] truncate leading-none uppercase tracking-wider shrink-0">Variables</div>
        {variables.map((v, i) => (
          <div key={i} className="flex-1 text-center text-[9px] font-mono font-bold text-[#94A3B8] truncate px-1 min-w-[70px]">
            {v.label}
          </div>
        ))}
      </div>

      {variables.map((vRow, ridx) => (
        <div key={ridx} className="flex gap-1 h-12 items-center">
          <div className="w-24 text-[10px] font-mono font-bold text-slate-300 truncate shrink-0">{vRow.label}</div>
          
          {variables.map((vCol, cidx) => {
            const corr = getCorrelation(vRow.key, vCol.key);
            const rCorr = Math.round(corr * 100) / 100;

            // Compute background color scale: Blue is negative, Red is positive, Grey is neutral
            let cellBg = '';
            let textCol = 'text-slate-100';
            if (corr > 0.4) {
              const alpha = Math.min(0.9, 0.1 + (corr - 0.4) * 1.3);
              cellBg = `rgba(239, 68, 68, ${alpha})`;
            } else if (corr < -0.4) {
              const alpha = Math.min(0.9, 0.1 + Math.abs(corr + 0.4) * 1.3);
              cellBg = `rgba(56, 189, 248, ${alpha})`;
            } else {
              cellBg = 'rgba(30, 41, 59, 0.3)';
              textCol = 'text-slate-400';
            }

            return (
              <div
                key={cidx}
                className={`flex-1 h-full flex flex-col items-center justify-center rounded p-1 transition-transform hover:scale-[1.05] min-w-[70px] ${textCol}`}
                style={{ backgroundColor: cellBg }}
                title={`${vRow.label} vs ${vCol.label}: ${rCorr}`}
              >
                <span className="text-xs font-mono font-bold">{rCorr > 0 ? `+${rCorr.toFixed(2)}` : rCorr.toFixed(2)}</span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// 8. BIVARIATE SCATTER PLOT MATRIX
export function BivariateScatterPlot({ data }: CorrelationProps) {
  const [containerRef, size] = useElementSize<HTMLDivElement>();

  // Plot Max Temp (X) vs Humidity (Y)
  const xVals = data.map(r => r.temp_max);
  const yVals = data.map(r => r.humidity_max);

  const xMin = Math.min(...xVals, 5);
  const xMax = Math.max(...xVals, 40);
  const yMin = Math.min(...yVals, 10);
  const yMax = Math.max(...yVals, 90);

  const padding = { left: 35, right: 15, top: 20, bottom: 35 };
  const graphWidth = size.width - padding.left - padding.right;
  const graphHeight = size.height - padding.top - padding.bottom;

  const getX = (val: number) => {
    return padding.left + ((val - xMin) / (xMax - xMin || 1)) * graphWidth;
  };

  const getY = (val: number) => {
    return padding.top + graphHeight - ((val - yMin) / (yMax - yMin || 1)) * graphHeight;
  };

  // Calculate Regression Line Coefficients
  // y = m*x + b
  const n = data.length;
  const xSum = xVals.reduce((a, b) => a + b, 0);
  const ySum = yVals.reduce((a, b) => a + b, 0);
  const xMean = xSum / n;
  const yMean = ySum / n;

  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xVals[i] - xMean) * (yVals[i] - yMean);
    den += Math.pow(xVals[i] - xMean, 2);
  }

  const m = den !== 0 ? num / den : 0;
  const b = yMean - m * xMean;

  // Render nodes coordinates
  const regX1 = xMin;
  const regY1 = m * regX1 + b;
  const regX2 = xMax;
  const regY2 = m * regX2 + b;

  return (
    <div ref={containerRef} className="w-full h-full min-h-[220px] relative">
      <svg width={size.width} height={size.height}>
        {/* Draw scatters */}
        {data.map((r, i) => {
          const step = Math.max(1, Math.floor(data.length / 100)); // Sample 100 dots for visual density performance
          if (i % step !== 0) return null;
          return (
            <circle
              key={i}
              cx={getX(r.temp_max)}
              cy={getY(r.humidity_max)}
              r={3.5}
              fill="rgba(56, 189, 248, 0.4)"
              className="hover:r-5 focus:fill-accent-orange"
            />
          );
        })}

        {/* Best fit line */}
        <line
          x1={getX(regX1)}
          y1={getY(regY1)}
          x2={getX(regX2)}
          y2={getY(regY2)}
          stroke="#EF4444"
          strokeWidth={2}
          strokeDasharray="3,3"
        />

        {/* Boundary Ticks Text */}
        <text x={padding.left + 5} y={size.height - 15} fill="#94A3B8" fontSize={9} className="font-mono">Temp X: {Math.round(xMin)}°C</text>
        <text x={size.width - padding.right - 5} y={size.height - 15} fill="#94A3B8" fontSize={9} textAnchor="end" className="font-mono">{Math.round(xMax)}°C</text>

        <text x={padding.left - 4} y={padding.top + 10} fill="#94A3B8" fontSize={9} textAnchor="end" className="font-mono">{Math.round(yMax)}%</text>
        <text x={padding.left - 4} y={size.height - padding.bottom} fill="#94A3B8" fontSize={9} textAnchor="end" className="font-mono">{Math.round(yMin)}%</text>
      </svg>
    </div>
  );
}

// 9. HISTOGRAM DISTRIBUTION ANALYSIS CHART WITH KDE & NORMAL CURVE OVERLAY
interface HistProps {
  data: WeatherRecord[];
  column: 'temp_max' | 'temp_min' | 'precipitation' | 'windspeed_max';
}

export function DistributionHistogramWithKDE({ data, column }: HistProps) {
  const [containerRef, size] = useElementSize<HTMLDivElement>();

  const values = data.map(r => r[column]).filter(v => !isNaN(v));
  if (values.length === 0) return <div className="text-slate-400 text-center py-6">No numerical distribution to build bounds.</div>;

  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const dSpan = maxVal - minVal || 1;

  // Compile Bins (12 bins selection)
  const numBins = 12;
  const binWidth = dSpan / numBins;
  const binCounts = Array(numBins).fill(0);

  values.forEach(v => {
    let binIdx = Math.floor((v - minVal) / binWidth);
    if (binIdx >= numBins) binIdx = numBins - 1;
    if (binIdx < 0) binIdx = 0;
    binCounts[binIdx]++;
  });

  const maxBinCount = Math.max(...binCounts, 1);

  // Mean and Standard dev parameters for overlay Normal Distribution Curve calculation
  const sum = values.reduce((s, v) => s + v, 0);
  const mean = sum / values.length;
  const sqSum = values.reduce((s, v) => s + Math.pow(v - mean, 2), 0);
  const std = Math.sqrt(sqSum / values.length) || 1;

  const padding = { left: 40, right: 15, top: 40, bottom: 35 };
  const graphWidth = size.width - padding.left - padding.right;
  const graphHeight = size.height - padding.top - padding.bottom;

  const getX = (val: number) => {
    return padding.left + ((val - minVal) / dSpan) * graphWidth;
  };
  const getY = (count: number) => {
    return padding.top + graphHeight - (count / maxBinCount) * graphHeight;
  };

  // Normal distribution curve generator points
  let normalPathData = '';
  // KDE distribution curve generator points (sliding local kernel smoothing window)
  let kdePathData = '';

  const normalPDF = (x: number) => {
    const factor = 1 / (std * Math.sqrt(2 * Math.PI));
    const exponent = Math.exp(-Math.pow(x - mean, 2) / (2 * Math.pow(std, 2)));
    return factor * exponent;
  };

  const kdeKernel = (x: number, dataPoints: number[], hBand: number) => {
    let sum = 0;
    const n = dataPoints.length;
    for (const v of dataPoints) {
      const u = (x - v) / hBand;
      const k = (1 / Math.sqrt(2 * Math.PI)) * Math.exp(-0.5 * u * u);
      sum += k;
    }
    return sum / (n * hBand);
  };

  // Silvermans rule of thumb for bandwidth estimation selection
  const bandwidth = 1.06 * std * Math.pow(values.length, -1 / 5) || 2;

  // Let's sample 40 graph points along X line axis interval
  for (let j = 0; j <= 55; j++) {
    const fractional = j / 55;
    const currentXVal = minVal + fractional * dSpan;
    const xCoord = padding.left + fractional * graphWidth;

    // Normal probability density scaled relative to counts
    // Scaling coefficient adjusts curve boundary height to match empirical bar limits
    const pdfVal = normalPDF(currentXVal);
    // Scale normal curve based on bin height ratio density
    const normalHeightMaxScaled = values.length * binWidth * pdfVal;
    const yNormalCoord = getY(normalHeightMaxScaled);

    const kdeVal = kdeKernel(currentXVal, values, bandwidth);
    const kdeHeightMaxScaled = values.length * binWidth * kdeVal;
    const yKdeCoord = getY(kdeHeightMaxScaled);

    if (j === 0) {
      normalPathData = `M ${xCoord} ${Math.min(padding.top + graphHeight, yNormalCoord)}`;
      kdePathData = `M ${xCoord} ${Math.min(padding.top + graphHeight, yKdeCoord)}`;
    } else {
      normalPathData += ` L ${xCoord} ${Math.min(padding.top + graphHeight, yNormalCoord)}`;
      kdePathData += ` L ${xCoord} ${Math.min(padding.top + graphHeight, yKdeCoord)}`;
    }
  }

  return (
    <div ref={containerRef} className="w-full h-full min-h-[200px] relative">
      <svg width={size.width} height={size.height}>
        {/* Draw actual histogram blocks bar elements */}
        {binCounts.map((count, i) => {
          const lX = padding.left + (i / numBins) * graphWidth + 2;
          const rX = padding.left + ((i + 1) / numBins) * graphWidth - 2;
          const blockWidth = Math.max(2, rX - lX);
          
          const y = getY(count);
          const h = Math.max(1, graphHeight - (y - padding.top));

          return (
            <rect
              key={i}
              x={lX}
              y={y}
              width={blockWidth}
              height={h}
              fill="rgba(56, 189, 248, 0.35)"
              stroke="#38BDF8"
              strokeWidth={1}
              rx={1.5}
            />
          );
        })}

        {/* Normal bell shape overlay - Red dashed line */}
        <path d={normalPathData} fill="none" stroke="#EF4444" strokeWidth={1.5} strokeDasharray="3,3" />

        {/* Empirical density smooth KDE line - Green line */}
        <path d={kdePathData} fill="none" stroke="#22C55E" strokeWidth={2} />

        {/* Scale labels markers */}
        <text x={padding.left + 5} y={size.height - 12} fill="#94A3B8" fontSize={9} className="font-mono">Min: {Math.round(minVal * 10) / 10}</text>
        <text x={size.width - padding.right - 5} y={size.height - 12} fill="#94A3B8" fontSize={9} textAnchor="end" className="font-mono">Max: {Math.round(maxVal * 10) / 10}</text>

        <text x={getX(mean)} y={padding.top - 8} fill="#22C55E" fontSize={9} textAnchor="middle" className="font-mono">Mean: {Math.round(mean * 10) / 10}</text>
      </svg>
    </div>
  );
}
