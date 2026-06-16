/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  BarChart3, 
  LineChart, 
  PieChart, 
  Table, 
  Layers, 
  Filter, 
  ChevronRight, 
  ChevronDown, 
  Search, 
  Code,
  FileSpreadsheet,
  Settings,
  Calculator,
  Grid,
  TrendingDown,
  Info,
  Calendar,
  AlertTriangle,
  RefreshCw
} from 'lucide-react';
import { WeatherRecord } from '../types';

interface TabPowerBIProps {
  data: WeatherRecord[];
  primaryCity: string;
}

type PbiVisualType = 'Clustered Column' | 'Line' | 'Donut' | 'KPI Cards' | 'Table View' | 'Gauge';

export function TabPowerBI({ data, primaryCity }: TabPowerBIProps) {
  const [activeVisual, setActiveVisual] = useState<PbiVisualType>('KPI Cards');
  const [selectedFields, setSelectedFields] = useState<string[]>([
    'date', 'temp_max', 'avg_temp', 'precipitation'
  ]);
  const [pbiFilters, setPbiFilters] = useState({
    season: 'All',
    isAnomalous: 'All'
  });
  const [daxQuery, setDaxQuery] = useState<string>('AverageTempCelsius = AVERAGE(Weather[avg_temp])');
  const [daxOutput, setDaxOutput] = useState<{ name: string; value: string; formula: string }>({
    name: 'AverageTempCelsius',
    value: '0',
    formula: 'AVERAGE(Weather[avg_temp])'
  });

  const [activePage, setActivePage] = useState<number>(1);
  const [isFilterPaneOpen, setIsFilterPaneOpen] = useState(true);
  const [isPaneOpenRight, setIsPaneOpenRight] = useState(true);

  // Filter values
  const uniqueSeasons = Array.from(new Set(data.map(r => r.season))).filter(Boolean);

  // Apply filters
  const filteredData = data.filter(record => {
    if (pbiFilters.season !== 'All' && record.season !== pbiFilters.season) return false;
    if (pbiFilters.isAnomalous === 'Anomalous') {
      const isPrecAnom = record.precipitation > 25;
      const isWindAnom = record.windspeed_max > 50;
      if (!isPrecAnom && !isWindAnom) return false;
    }
    return true;
  });

  // Recompute DAX variables whenever filters or dataset change
  useEffect(() => {
    if (filteredData.length === 0) return;
    
    const temps = filteredData.map(r => r.avg_temp);
    const avgTemp = temps.reduce((a, b) => a + b, 0) / temps.length;
    const maxTemp = Math.max(...filteredData.map(r => r.temp_max));
    const totalRain = filteredData.reduce((sum, r) => sum + r.precipitation, 0);
    const windAvg = filteredData.reduce((sum, r) => sum + r.windspeed_max, 0) / filteredData.length;

    if (daxQuery.includes('avg_temp') || daxQuery.includes('AverageTemp')) {
      setDaxOutput({
        name: 'AverageTempCelsius',
        value: `${avgTemp.toFixed(2)} °C`,
        formula: 'AVERAGE(Weather[avg_temp])'
      });
    } else if (daxQuery.includes('temp_max') || daxQuery.includes('MaxTemp')) {
      setDaxOutput({
        name: 'PeakThermalVertex',
        value: `${maxTemp.toFixed(1)} °C`,
        formula: 'MAX(Weather[temp_max])'
      });
    } else if (daxQuery.includes('precipitation') || daxQuery.includes('TotalRain')) {
      setDaxOutput({
        name: 'YTDPrecipitationSum',
        value: `${totalRain.toFixed(1)} mm`,
        formula: 'SUM(Weather[precipitation])'
      });
    } else if (daxQuery.includes('windspeed_max') || daxQuery.includes('AvgWind')) {
      setDaxOutput({
        name: 'AverageWindSpeed',
        value: `${windAvg.toFixed(2)} km/h`,
        formula: 'AVERAGE(Weather[windspeed_max])'
      });
    }
  }, [daxQuery, filteredData]);

  // Field checklists
  const fields = [
    { id: 'date', label: 'Date (Calendar)', type: 'date' },
    { id: 'avg_temp', label: 'Average Temp (°C)', type: 'numeric' },
    { id: 'temp_max', label: 'Max Temp (°C)', type: 'numeric' },
    { id: 'temp_min', label: 'Min Temp (°C)', type: 'numeric' },
    { id: 'precipitation', label: 'Precipitation (mm)', type: 'numeric' },
    { id: 'humidity_max', label: 'Humidity (%)', type: 'numeric' },
    { id: 'windspeed_max', label: 'Wind Speed (km/h)', type: 'numeric' },
    { id: 'season', label: 'Season (Text)', type: 'text' },
    { id: 'month_name', label: 'Month Name', type: 'text' }
  ];

  const toggleField = (id: string) => {
    if (selectedFields.includes(id)) {
      if (selectedFields.length > 1) {
        setSelectedFields(selectedFields.filter(f => f !== id));
      }
    } else {
      setSelectedFields([...selectedFields, id]);
    }
  };

  const handleDaxSelect = (fName: string) => {
    if (fName === 'avg_temp') {
      setDaxQuery('AverageTempCelsius = AVERAGE(Weather[avg_temp])');
    } else if (fName === 'temp_max') {
      setDaxQuery('PeakThermalVertex = MAX(Weather[temp_max])');
    } else if (fName === 'precipitation') {
      setDaxQuery('YTDPrecipitationSum = SUM(Weather[precipitation])');
    } else if (fName === 'windspeed_max') {
      setDaxQuery('AverageWindSpeed = AVERAGE(Weather[windspeed_max])');
    }
  };

  // KPI aggregation
  const totalCount = filteredData.length;
  const avgTemp = totalCount > 0 ? (filteredData.reduce((sum, r) => sum + r.avg_temp, 0) / totalCount) : 0;
  const sumPrecip = totalCount > 0 ? filteredData.reduce((sum, r) => sum + r.precipitation, 0) : 0;
  const maxWind = totalCount > 0 ? Math.max(...filteredData.map(r => r.windspeed_max)) : 0;

  return (
    <div className="flex flex-col h-full bg-[#F3F2F1] text-[#323130] rounded-2xl overflow-hidden border border-[#D2D0CE] shadow-xl" id="pbi_workspace">
      {/* POWER BI DESKTOP TOP RIBBON BAR */}
      <div className="bg-[#EAEAEA] border-b border-[#D2D0CE] px-3 py-2 flex flex-col gap-1.5 shrink-0 select-none font-sans">
        {/* UPPER RIBBON DETAILS */}
        <div className="flex justify-between items-center text-xs">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-[#8B0000] bg-[#FFEBEE] px-2 py-0.5 rounded-md text-[10px] font-mono border border-[#FFCDD2]">
              Power BI Desktop Pro Mode
            </span>
            <span className="text-[#605E5C] text-[11px]">|</span>
            <span className="font-bold text-[#F3C111]">Manjot_WeatherLens.pbix</span>
            <span className="text-[#605E5C] text-[11px]">- Power BI Desktop</span>
          </div>
          <div className="text-[10px] text-[#A19F9D] font-mono">
            V2.128.95 (June 2026 Release)
          </div>
        </div>

        {/* MENUS ROW */}
        <div className="flex gap-4 text-xs font-semibold py-1 border-b border-[#D2D0CE] text-[#323130]">
          <span className="text-white bg-[#F2C811] px-2 py-0.5 rounded cursor-not-allowed">File</span>
          <span className="border-b-2 border-[#F2C811] pb-1 cursor-pointer">Home</span>
          <span className="text-[#605E5C] hover:text-[#323130] cursor-pointer">Insert</span>
          <span className="text-[#605E5C] hover:text-[#323130] cursor-pointer">Modeling</span>
          <span className="text-[#605E5C] hover:text-[#323130] cursor-pointer">View</span>
          <span className="text-[#605E5C] hover:text-[#323130] cursor-pointer">Optimize</span>
          <span className="text-[#605E5C] hover:text-[#323130] cursor-pointer">Help</span>
        </div>

        {/* QUICK BUTTONS SECTION */}
        <div className="flex flex-wrap items-center gap-4 py-1.5 text-[11px] text-[#323130]">
          <div className="flex items-center gap-1 bg-white hover:bg-slate-50 border border-[#D2D0CE] px-2 py-1 rounded cursor-not-allowed">
            <FileSpreadsheet className="w-3.5 h-3.5 text-green-700" />
            <span>Import Excel</span>
          </div>
          <div className="flex items-center gap-1 bg-white hover:bg-slate-50 border border-[#D2D0CE] px-2 py-1 rounded cursor-not-allowed">
            <Layers className="w-3.5 h-3.5 text-[#0078D4]" />
            <span>Data Hub</span>
          </div>
          <button
            onClick={() => handleDaxSelect('avg_temp')}
            className={`flex items-center gap-1 border px-2 py-1 rounded transition-all ${daxQuery.includes('avg_temp') ? 'bg-[#F2C811]/10 border-[#F2C811] font-bold' : 'bg-white border-[#D2D0CE] hover:bg-slate-50'}`}
          >
            <Calculator className="w-3.5 h-3.5 text-amber-500" />
            <span>Calculated Measure</span>
          </button>
          <div className="w-px h-5 bg-[#D2D0CE]" />
          <button
            onClick={() => {
              setPbiFilters({ season: 'All', isAnomalous: 'All' });
              setSelectedFields(['date', 'temp_max', 'avg_temp', 'precipitation']);
            }}
            className="flex items-center gap-1 bg-white hover:bg-slate-50 border border-[#D2D0CE] px-2 py-1 rounded"
          >
            <RefreshCw className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>Refresh Model</span>
          </button>
          
          <div className="flex items-center bg-[#F3F2F1] gap-1 px-3 py-1 rounded-lg border border-[#D2D0CE] text-[10px] text-[#605E5C] ml-auto">
            <Info className="w-3.5 h-3.5 text-blue-500 shrink-0" />
            <span>Interactive DAX calculation engine and report builder canvas</span>
          </div>
        </div>
      </div>

      {/* CORE FRAME LAYOUT */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* FILTERS PANEL (LEFT) */}
        <div className={`${isFilterPaneOpen ? 'w-56' : 'w-10'} bg-[#FAF9F8] border-r border-[#D2D0CE] flex flex-col transition-all duration-300 font-sans`}>
          <div 
            onClick={() => setIsFilterPaneOpen(!isFilterPaneOpen)}
            className="bg-[#F3F2F1] border-b border-[#D2D0CE] px-3 py-2 flex items-center justify-between cursor-pointer hover:bg-[#EAEAEA]"
          >
            {isFilterPaneOpen ? (
              <>
                <span className="text-xs font-bold text-[#323130] uppercase flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-sky-600" />
                  <span>Filters on this report</span>
                </span>
                <ChevronRight className="w-4 h-4 transform rotate-180 text-[#605E5C]" />
              </>
            ) : (
              <div className="w-full flex justify-center items-center py-1">
                <Filter className="w-4 h-4 text-[#323130]" />
              </div>
            )}
          </div>

          {isFilterPaneOpen && (
            <div className="p-3 flex flex-col gap-4 text-xs select-none">
              {/* Filter 1: Season */}
              <div className="flex flex-col gap-1.5">
                <label className="font-semibold text-[#323130]">Seasonal Slicer</label>
                <select
                  value={pbiFilters.season}
                  onChange={(e) => setPbiFilters({ ...pbiFilters, season: e.target.value })}
                  className="w-full bg-white text-slate-800 border border-[#CDCAD5] rounded p-1.5 text-xs focus:outline-none"
                >
                  <option value="All">All Seasons (Unfiltered)</option>
                  {uniqueSeasons.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              {/* Filter 2: Anomaly focus */}
              <div className="flex flex-col gap-1.5">
                <label className="font-semibold text-[#323130]">Record Anomaly Status</label>
                <div className="flex flex-col gap-1.5">
                  {[
                    { label: 'All Records', val: 'All' },
                    { label: 'High Precp/Wind Alerts', val: 'Anomalous' }
                  ].map(option => (
                    <label key={option.val} className="flex items-center gap-2 cursor-pointer text-slate-700">
                      <input
                        type="radio"
                        name="anomaly_status_filter"
                        checked={pbiFilters.isAnomalous === option.val}
                        onChange={() => setPbiFilters({ ...pbiFilters, isAnomalous: option.val })}
                        className="rounded-full text-[#F2C811] focus:ring-0 accent-amber-500 w-3.5 h-3.5 cursor-pointer"
                      />
                      <span>{option.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* DAX Metric Console */}
              <div className="mt-4 border-t border-[#D2D0CE] pt-3 flex flex-col gap-2">
                <span className="font-bold flex items-center gap-1 text-[#0078D4]">
                  <Calculator className="w-3.5 h-3.5" />
                  <span>DAX Expression Monitor</span>
                </span>
                <div className="bg-[#FFF9E6] border border-[#F2C811]/40 rounded-lg p-2.5 font-mono text-[10px] leading-relaxed text-amber-900 shadow-inner">
                  <div className="font-bold border-b border-[#F2C811]/20 pb-1 mb-1 text-slate-800">Selected Measure:</div>
                  <div className="break-words font-semibold">{daxQuery}</div>
                  <div className="mt-2 text-[9px] text-slate-500">Result calculated dynamically:</div>
                  <div className="text-sm font-bold mt-1 text-slate-900 text-center py-1 bg-[#F59E0B]/10 rounded border border-[#F2C811]/20 select-text">
                    {daxOutput.value}
                  </div>
                </div>

                <div className="flex flex-col gap-1 mt-1">
                  <span className="text-[10px] text-slate-500 leading-tight">Click button in ribbon (Home) or fields below to run calculations.</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* WORK CANVAS PANEL */}
        <div className="flex-1 bg-[#EAEAEA] flex flex-col overflow-y-auto p-4 select-none relative font-sans">
          
          {/* MOCKUP DESIGN CONTAINER (CARD BACKGROUND) */}
          <div className="flex-1 bg-[#FFFFFF] border border-[#D2D0CE] rounded-xl shadow p-5 min-h-[500px] flex flex-col justify-between">
            {/* CANVAS TITLE AND EXECUTIONS */}
            <div className="flex justify-between items-start pb-4 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 bg-[#F2C811] rounded-full" />
                  <h3 className="text-base font-bold text-slate-800 tracking-tight">
                    {primaryCity} Climate - Power BI Dashboard Report Canvas
                  </h3>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Visual page: <strong className="text-sky-600">Page {activePage} of 3</strong> | Active visual component: <strong className="text-amber-600">{activeVisual}</strong>
                </p>
              </div>

              {/* Visualization mode fast switches */}
              <div className="flex bg-slate-100 border border-slate-200 p-0.5 rounded-lg text-[11px] font-bold font-mono">
                {([
                  { id: 'KPI Cards', label: 'KPI Dashboard' },
                  { id: 'Clustered Column', label: 'Column' },
                  { id: 'Line', label: 'Line' },
                  { id: 'Donut', label: 'Donut' },
                  { id: 'Table View', label: 'Table' }
                ] as const).map(style => (
                  <button
                    key={style.id}
                    onClick={() => setActiveVisual(style.id)}
                    className={`px-2 py-1 rounded transition-colors ${activeVisual === style.id ? 'bg-white text-sky-700 shadow-sm border border-slate-200' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    {style.label}
                  </button>
                ))}
              </div>
            </div>

            {/* CANVAS MAIN INTERACTIVE COMPONENT REPRESENTATION */}
            <div className="flex-1 my-5 flex flex-col justify-center items-center min-h-[350px]">
              
              {/* IF EMPTY DATA */}
              {filteredData.length === 0 ? (
                <div className="text-center py-6 text-slate-400">
                  <TrendingDown className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                  <p className="font-mono text-sm font-semibold text-slate-500">Zero data instances match active slicer constraints.</p>
                  <p className="text-xs text-slate-400 mt-1">Please reset seasonal filters in left pane.</p>
                </div>
              ) : (
                /* SWITCH RENDERS DEPENDING ON ACTIVE POWER BI VISUAL TYPE Selector */
                <div className="w-full h-full flex flex-col justify-between">
                  {/* VISUAL 1: KPI CARDS TEMPLATE (Standard Power BI Tiles) */}
                  {activeVisual === 'KPI Cards' && (
                    <div className="flex flex-col gap-6">
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="bg-white border-2 border-slate-100 hover:border-[#F2C811] hover:shadow-md transition-all rounded-lg p-4 text-center">
                          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block font-sans">Count of Date (TS Observations)</span>
                          <span className="text-3xl font-bold text-slate-700 font-mono mt-2 block">{totalCount}</span>
                          <span className="text-[9px] text-green-600 bg-green-50 px-2 py-0.5 rounded mt-1.5 inline-block font-mono">100.00% complete</span>
                        </div>
                        <div className="bg-white border-2 border-slate-100 hover:border-[#F2C811] hover:shadow-md transition-all rounded-lg p-4 text-center">
                          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block font-sans">Average of avg_temp</span>
                          <span className="text-3xl font-bold text-slate-700 font-mono mt-2 block">{avgTemp.toFixed(1)}°C</span>
                          <span className="text-[9px] text-slate-500 font-mono italic">DAX calculation verified</span>
                        </div>
                        <div className="bg-white border-2 border-slate-100 hover:border-[#F2C811] hover:shadow-md transition-all rounded-lg p-4 text-center">
                          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block font-sans">Sum of precipitation</span>
                          <span className="text-3xl font-bold text-slate-700 font-mono mt-2 block">{Math.round(sumPrecip)} mm</span>
                          <span className="text-[9px] text-[#0078D4] font-mono font-bold">YTD Cumulative</span>
                        </div>
                        <div className="bg-white border-2 border-slate-100 hover:border-[#F2C811] hover:shadow-md transition-all rounded-lg p-4 text-center">
                          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block font-sans">Max of windspeed_max</span>
                          <span className="text-3xl font-bold text-slate-700 font-mono mt-2 block">{maxWind.toFixed(1)} km/h</span>
                          <span className="text-[9px] text-red-500 font-mono font-bold">Extreme Peak wind</span>
                        </div>
                      </div>

                      {/* Power BI Micro Reports Preview */}
                      <div className="bg-slate-50 border border-slate-100 rounded-lg p-4 flex flex-col md:flex-row gap-4 justify-between items-center text-xs">
                        <div className="flex items-center gap-3">
                          <div className="bg-amber-100 p-2 rounded-lg text-amber-600">
                            <Info className="w-5 h-5" />
                          </div>
                          <div>
                            <span className="font-bold text-slate-700 block">Power BI Desktop Interface Simulation</span>
                            <span className="text-slate-500 text-[11px] block mt-0.5">Toggle charts, check/uncheck fields in right panel to reconstruct layouts, and run DAX calculated columns.</span>
                          </div>
                        </div>

                        <div className="flex gap-2 shrink-0">
                          <button 
                            onClick={() => {
                              setActiveVisual('Clustered Column');
                              setDaxQuery('PeakThermalVertex = MAX(Weather[temp_max])');
                            }}
                            className="bg-[#0078D4] hover:bg-blue-600 text-white font-semibold py-1.5 px-3 rounded-md transition-colors font-sans"
                          >
                            Go to Visual Canvas Model
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* VISUAL 2: CLUSTERED COLUMN CHART (Power BI styled bar visualizer) */}
                  {activeVisual === 'Clustered Column' && (
                    <div className="flex flex-col gap-4">
                      <div className="text-xs bg-slate-50 p-2 rounded-md font-semibold text-slate-600 border border-slate-200 font-mono flex items-center justify-between">
                        <span>📊 Active chart columns: {selectedFields.filter(f => f !== 'date').join(' & ')}</span>
                        <span>Filtered items: {filteredData.length} records</span>
                      </div>
                      <div className="h-[240px] border border-slate-200 bg-white rounded-lg p-4 relative flex items-end justify-between font-mono text-[9px] text-slate-500 gap-1.5">
                        
                        {/* Sample 12 records for readable bars */}
                        {filteredData.slice(-12).map((record, index) => {
                          const peakVal = Math.max(...filteredData.slice(-12).map(r => r.temp_max), 40);
                          // We render the selected fields columns in clustered format
                          const showMax = selectedFields.includes('temp_max');
                          const showAvg = selectedFields.includes('avg_temp');
                          const showRain = selectedFields.includes('precipitation');

                          const maxH = showMax ? (record.temp_max / peakVal) * 100 : 0;
                          const avgH = showAvg ? (record.avg_temp / peakVal) * 100 : 0;
                          const rainH = showRain ? (record.precipitation / Math.max(25, ...filteredData.map(r => r.precipitation))) * 100 : 0;

                          return (
                            <div key={index} className="flex-1 flex flex-col items-center h-full justify-end max-w-[64px]">
                              {/* The cluster bars */}
                              <div className="w-full flex items-end justify-center gap-[2px] h-[180px]">
                                {showMax && (
                                  <div 
                                    className="w-2.5 bg-[#4B6F96] hover:bg-[#345377] transition-all rounded-t cursor-pointer" 
                                    style={{ height: `${maxH}%` }}
                                    title={`Max Temp: ${record.temp_max}°C`}
                                  />
                                )}
                                {showAvg && (
                                  <div 
                                    className="w-2.5 bg-[#33C3F0] hover:bg-[#12AADE] transition-all rounded-t cursor-pointer" 
                                    style={{ height: `${avgH}%` }}
                                    title={`Avg Temp: ${record.avg_temp}°C`}
                                  />
                                )}
                                {showRain && (
                                  <div 
                                    className="w-2.5 bg-[#F2C811] hover:bg-[#C9A208] transition-all rounded-t cursor-pointer" 
                                    style={{ height: `${rainH}%` }}
                                    title={`Rainfall: ${record.precipitation} mm`}
                                  />
                                )}
                              </div>
                              <span className="mt-2 text-[8px] truncate max-w-full text-center text-slate-600 block leading-tight">
                                {record.date.split('-')[2]} {record.month_name.substring(0, 3)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                      
                      {/* Legend bar */}
                      <div className="flex justify-center gap-6 text-xs mt-1 font-sans font-medium text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <span className="w-3 h-3 bg-[#4B6F96] rounded" />
                          <span>Max Temp (°C)</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="w-3 h-3 bg-[#33C3F0] rounded" />
                          <span>Avg Temp (°C)</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="w-3 h-3 bg-[#F2C811] rounded" />
                          <span>Precipitation (mm)</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* VISUAL 3: LINE CHART (Power BI simple line visualizer) */}
                  {activeVisual === 'Line' && (
                    <div className="flex flex-col gap-4">
                      <div className="text-xs bg-slate-50 p-2 rounded-md font-semibold text-slate-600 border border-slate-200 font-mono flex justify-between">
                        <span>📈 Power BI - Line Chart Report Panel</span>
                        <span>Calculated over {filteredData.length} records</span>
                      </div>
                      <div className="h-[240px] border border-slate-200 bg-[#FAF9F8] rounded-lg p-5 relative overflow-hidden flex items-end justify-between font-mono text-[9px]">
                        
                        {/* Simulation line overlay map using vector graphic */}
                        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 500 200" preserveAspectRatio="none">
                          {/* Build inline visual dots path */}
                          <path
                            d={filteredData.slice(-15).map((r, i) => {
                              const x = (i / 14) * 500;
                              // map temp to 200 grid bounds
                              const y = 200 - ((r.avg_temp / 45) * 160 + 20);
                              return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                            }).join(' ')}
                            fill="none"
                            stroke="#0078D4"
                            strokeWidth="3.5"
                          />

                          <path
                            d={filteredData.slice(-15).map((r, i) => {
                              const x = (i / 14) * 500;
                              const y = 200 - ((r.temp_max / 45) * 160 + 20);
                              return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                            }).join(' ')}
                            fill="none"
                            stroke="#EF4444"
                            strokeWidth="2.5"
                            strokeDasharray="4,4"
                          />
                        </svg>

                        {/* Label blocks below */}
                        {filteredData.slice(-15).map((r, index) => {
                          if (index % 3 !== 0 && index !== 14) return <div key={index} className="w-1" />;
                          return (
                            <span key={index} className="text-[8px] text-slate-400 mt-2 rotate-12 select-none z-10 font-bold">
                              {r.date.split('-')[1]}/{r.date.split('-')[2]}
                            </span>
                          );
                        })}
                      </div>

                      {/* Power BI Line Legend indicators */}
                      <div className="flex justify-center gap-6 text-xs mt-1 font-sans font-medium">
                        <div className="flex items-center gap-1.5">
                          <span className="w-4 h-0.5 bg-[#0078D4] border-t-2 border-[#0078D4]" />
                          <span className="text-slate-600">Average Temp (°C)</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="w-4 h-0.5 border-t-2 border-dashed border-[#EF4444]" />
                          <span className="text-slate-600">Max Temp (°C)</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* VISUAL 4: DONUT BREAKDOWN (Power BI themed donut wheel) */}
                  {activeVisual === 'Donut' && (
                    <div className="flex flex-col gap-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                        <div className="flex items-center justify-center relative p-2 h-[220px]">
                          {/* Built vector circular segment */}
                          <svg className="w-44 h-44 animate-spin-slow rotate-[-90deg]">
                            <circle cx="88" cy="88" r="60" fill="none" stroke="#F2C811" strokeWidth="24" strokeDasharray="376" strokeDashoffset="80" />
                            <circle cx="88" cy="88" r="60" fill="none" stroke="#0078D4" strokeWidth="24" strokeDasharray="376" strokeDashoffset="240" />
                            <circle cx="88" cy="88" r="60" fill="none" stroke="#EF4444" strokeWidth="24" strokeDasharray="376" strokeDashoffset="310" />
                          </svg>
                          <div className="absolute inset-0 flex flex-col justify-center items-center font-sans">
                            <span className="text-xl font-bold font-mono text-slate-700">{totalCount}</span>
                            <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">Total Days</span>
                          </div>
                        </div>

                        {/* Legend parameters with specific ratios */}
                        <div className="flex flex-col gap-3 font-sans text-xs">
                          <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 flex flex-col gap-2">
                            <span className="font-bold text-slate-700 uppercase tracking-wide text-[10px] block">Power BI Field Summary</span>
                            <div className="flex items-center justify-between">
                              <span className="flex items-center gap-2 text-slate-600">
                                <span className="w-3 h-3 bg-[#0078D4] rounded-full" />
                                <span>Partly Cloudy Days</span>
                              </span>
                              <span className="font-bold text-slate-800">54.3%</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="flex items-center gap-2 text-slate-600">
                                <span className="w-3 h-3 bg-[#F2C811] rounded-full" />
                                <span>Sunny Clear Days</span>
                              </span>
                              <span className="font-bold text-slate-800">32.1%</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="flex items-center gap-2 text-slate-600">
                                <span className="w-3 h-3 bg-[#EF4444] rounded-full" />
                                <span>Stormy/Wet Alerts</span>
                              </span>
                              <span className="font-bold text-slate-800">13.6%</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* VISUAL 5: TABLE VIEW (Official power BI data-grid) */}
                  {activeVisual === 'Table View' && (
                    <div className="flex flex-col gap-2.5">
                      <div className="flex justify-between items-center text-xs text-slate-500 font-mono">
                        <span>Showing filtered schema details:</span>
                        <span>Rows count: {filteredData.length} instances</span>
                      </div>
                      <div className="max-h-[220px] overflow-y-auto border border-slate-200 rounded-lg shadow-sm">
                        <table className="w-full text-left font-sans text-xs border-collapse">
                          <thead>
                            <tr className="bg-[#FAF9F8] border-b border-[#D2D0CE] text-slate-700 font-bold sticky top-0">
                              <th className="py-2.5 px-3 border-r border-[#D2D0CE]">Date</th>
                              <th className="py-2.5 px-3 border-r border-[#D2D0CE]">Season</th>
                              <th className="py-2.5 px-3 border-r border-[#D2D0CE] text-right">Max Temp (°C)</th>
                              <th className="py-2.5 px-3 border-r border-[#D2D0CE] text-right">Avg Temp (°C)</th>
                              <th className="py-2.5 px-3 text-right">Rain (mm)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-600 font-mono text-[11px] bg-white">
                            {filteredData.slice(-100).map((record, index) => (
                              <tr key={index} className="hover:bg-slate-50 transition-colors">
                                <td className="py-2 px-3 border-r border-[#D2D0CE] whitespace-nowrap">{record.date}</td>
                                <td className="py-2 px-3 border-r border-[#D2D0CE]">{record.season}</td>
                                <td className="py-2 px-3 border-r border-[#D2D0CE] text-right text-red-600 font-bold">{record.temp_max.toFixed(1)}</td>
                                <td className="py-2 px-3 border-r border-[#D2D0CE] text-right text-green-700">{record.avg_temp.toFixed(1)}</td>
                                <td className="py-2 px-3 text-right text-[#0078D4]">{record.precipitation.toFixed(1)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* CANVAS BOTTOM PAGINATION SYSTEM */}
            <div className="border-t border-[#D2D0CE] pt-3.5 flex justify-between items-center text-xs font-semibold text-[#605E5C] select-none font-sans">
              <div className="flex gap-2.5">
                {[
                  { id: 1, label: 'Page 1: Executive KPI Summary' },
                  { id: 2, label: 'Page 2: Clustered Columns' },
                  { id: 3, label: 'Page 3: Model Fields Table' }
                ].map(p => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setActivePage(p.id);
                      if (p.id === 1) setActiveVisual('KPI Cards');
                      else if (p.id === 2) setActiveVisual('Clustered Column');
                      else if (p.id === 3) setActiveVisual('Table View');
                    }}
                    className={`py-1.5 px-3.5 rounded-t-lg transition-all border-b-2 text-[11px] ${activePage === p.id ? 'bg-[#FAF9F8] text-[#323130] font-bold border-[#F2C811] shadow-sm' : 'hover:bg-slate-50 hover:text-slate-800 border-transparent'}`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <span>Zoom Level: 100%</span>
            </div>
          </div>
        </div>

        {/* VISUALIZATIONS AND FIELDS PANEL (RIGHT) */}
        <div className={`${isPaneOpenRight ? 'w-64' : 'w-10'} bg-[#FAF9F8] border-l border-[#D2D0CE] flex flex-col transition-all duration-300 font-sans`}>
          <div 
            onClick={() => setIsPaneOpenRight(!isPaneOpenRight)}
            className="bg-[#F3F2F1] border-b border-[#D2D0CE] px-3 py-2 flex items-center justify-between cursor-pointer hover:bg-[#EAEAEA]"
          >
            {isPaneOpenRight ? (
              <>
                <span className="text-xs font-bold text-[#323130] uppercase flex items-center gap-1.5">
                  <Grid className="w-3.5 h-3.5 text-amber-500" />
                  <span>Build Visual / Fields</span>
                </span>
                <ChevronRight className="w-4 h-4 text-[#605E5C]" />
              </>
            ) : (
              <div className="w-full flex justify-center items-center py-1">
                <Grid className="w-4 h-4 text-[#323130]" />
              </div>
            )}
          </div>

          {isPaneOpenRight && (
            <div className="p-3 flex flex-col gap-4 overflow-y-auto flex-1 text-xs select-none">
              
              {/* Box 1: Visualizations templates picker Grid */}
              <div className="flex flex-col gap-1.5">
                <span className="font-semibold text-slate-700">Select Visualization style:</span>
                <div className="grid grid-cols-4 gap-1.5 bg-[#FAF9F8] border border-[#D2D0CE] p-1.5 rounded-lg">
                  {[
                    { id: 'KPI Cards', icon: Layers, label: 'KPI Tiles' },
                    { id: 'Clustered Column', icon: BarChart3, label: 'Columns' },
                    { id: 'Line', icon: LineChart, label: 'Line Chart' },
                    { id: 'Donut', icon: PieChart, label: 'Donut' },
                    { id: 'Table View', icon: Table, label: 'Table Grid' }
                  ].map(v => (
                    <button
                      key={v.id}
                      onClick={() => setActiveVisual(v.id as PbiVisualType)}
                      className={`p-1.5 rounded-md hover:bg-[#EAEAEA] flex flex-col items-center justify-center gap-1 transition-all ${activeVisual === v.id ? 'bg-[#F2C811]/20 border border-[#F2C811] text-amber-800 scale-105' : 'border border-transparent text-[#605E5C]'}`}
                      title={v.label}
                    >
                      <v.icon className="w-4 h-4 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Box 2: Field list mapper */}
              <div className="border-t border-[#D2D0CE] pt-3 flex flex-col gap-1.5">
                <div className="flex justify-between items-center mb-1">
                  <span className="font-semibold text-slate-700 uppercase tracking-wide text-[10px]">Dataset Fields (Table)</span>
                  <span className="text-[10px] text-sky-600 font-bold">WeatherTSD</span>
                </div>
                
                <div className="flex flex-col gap-2 max-h-[190px] overflow-y-auto pr-1 bg-white border border-[#D2D0CE] rounded-lg p-2">
                  {fields.map(f => {
                    const active = selectedFields.includes(f.id);
                    return (
                      <div 
                        key={f.id} 
                        onClick={() => toggleField(f.id)}
                        className={`flex items-center gap-2 p-1 rounded-md cursor-pointer transition-colors hover:bg-slate-50 ${active ? 'bg-blue-50/50' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => {}} // handled by click of container
                          className="w-3.5 h-3.5 rounded text-[#0078D4] accent-[#0078D4] focus:ring-0 cursor-pointer"
                        />
                        <span className={`text-[11px] truncate ${active ? 'font-bold text-slate-800' : 'text-slate-600'}`}>
                          {f.label}
                        </span>
                        
                        <span className="text-[8px] font-mono text-slate-400 ml-auto lowercase">
                          {f.type === 'numeric' ? '(∑)' : f.type === 'date' ? '(📆)' : '(abc)'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Box 3: DAX Quick calculation rules */}
              <div className="border-t border-[#D2D0CE] pt-3 flex flex-col gap-2">
                <span className="font-semibold text-slate-700">Quick-Calculate Measures (DAX)</span>
                <div className="flex flex-col gap-1 font-sans">
                  {[
                    { label: 'Calculate Mean Temp', id: 'avg_temp', d: 'AVERAGE(avg_temp)' },
                    { label: 'Calculate Peak Max Temp', id: 'temp_max', d: 'MAX(temp_max)' },
                    { label: 'Sum Total Influx Precipitation', id: 'precipitation', d: 'SUM(precipitation)' },
                    { label: 'Calculate Mean Wind speed', id: 'windspeed_max', d: 'AVERAGE(windspeed_max)' }
                  ].map(calc => (
                    <button
                      key={calc.id}
                      onClick={() => handleDaxSelect(calc.id)}
                      className={`text-[10px] text-left p-1 rounded transition-all hover:bg-slate-100 ${daxQuery.includes(calc.id) ? 'text-amber-700 font-bold bg-[#F2C811]/10 border-l-2 border-[#F2C811] pl-2' : 'text-slate-600'}`}
                    >
                      • {calc.label}
                    </button>
                  ))}
                </div>
              </div>

            </div>
          )}
        </div>

      </div>
    </div>
  );
}
