/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
import { TabOverview } from './components/TabOverview';
import { TabTrends } from './components/TabTrends';
import { TabEDA } from './components/TabEDA';
import { TabPrediction } from './components/TabPrediction';
import { TabAnomalies } from './components/TabAnomalies';
import { PythonCodebase } from './components/PythonCodebase';
import { TabPowerBI } from './components/TabPowerBI';
import { TabExcel } from './components/TabExcel';
import { fetchWeatherData } from './data/api';
import { detectWeatherAnomalies } from './models/anomaly';
import { WeatherRecord } from './types';
import { CloudSun, RefreshCw, AlertTriangle, HelpCircle, GraduationCap } from 'lucide-react';

export default function App() {
  // Sidebar config & inputs
  const [primaryCity, setPrimaryCity] = useState<string>('Delhi');
  const [comparisonCity, setComparisonCity] = useState<string>('Mumbai');
  const [isComparisonActive, setIsComparisonActive] = useState<boolean>(false);
  const [dateRangeDays, setDateRangeDays] = useState<number>(30);
  const [selectedParameters, setSelectedParameters] = useState<string[]>([
    'Temperature', 'Precipitation', 'Humidity', 'Wind Speed'
  ]);
  const [forecastDays, setForecastDays] = useState<number>(7);
  const [chartType, setChartType] = useState<'Line' | 'Bar' | 'Area' | 'Scatter'>('Line');
  
  // Units converters
  const [tempUnit, setTempUnit] = useState<'C' | 'F'>('C');
  const [precUnit, setPrecUnit] = useState<'mm' | 'in'>('mm');
  const [windUnit, setWindUnit] = useState<'kmh' | 'mph'>('kmh');
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);

  // Tab systems
  type ActiveTab = 'Overview' | 'Power BI' | 'Excel Matrix' | 'Trends' | 'EDA' | 'Prediction' | 'Anomalies' | 'Python Code';
  const [activeTab, setActiveTab] = useState<ActiveTab>('Overview');

  // Pipeline states
  const [primaryData, setPrimaryData] = useState<WeatherRecord[]>([]);
  const [comparisonData, setComparisonData] = useState<WeatherRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [lastRefreshed, setLastRefreshed] = useState<string>('');
  const [pipelineSource, setPipelineSource] = useState<'API' | 'Fallback'>('API');

  // Load weather dataset
  const triggerPipelineLoad = useCallback(async () => {
    setIsLoading(true);
    try {
      // 1. Fetch Primary City stream
      const resPrimary = await fetchWeatherData(primaryCity, dateRangeDays);
      setPrimaryData(resPrimary.data);
      setPipelineSource(resPrimary.source);
      
      // 2. Fetch Comparison City stream if active
      if (isComparisonActive && comparisonCity !== primaryCity) {
        const resComparison = await fetchWeatherData(comparisonCity, dateRangeDays);
        setComparisonData(resComparison.data);
      } else {
        setComparisonData([]);
      }
      
      setLastRefreshed(new Date().toLocaleTimeString());
    } catch (err) {
      console.error('Pipeline error fetching coordinates:', err);
    } finally {
      setIsLoading(false);
    }
  }, [primaryCity, comparisonCity, isComparisonActive, dateRangeDays]);

  // Handle load side effects
  useEffect(() => {
    triggerPipelineLoad();
  }, [triggerPipelineLoad]);

  // Periodic pipeline re-runner (10 min)
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      console.log('Automated periodic weather stream refresh executing...');
      triggerPipelineLoad();
    }, 600000); // 10 minutes
    return () => clearInterval(interval);
  }, [autoRefresh, triggerPipelineLoad]);

  // Filter extreme anomalies in the last 7 records for sidebar warnings
  const getRecentAnomalyCount = (): { count: number; latestDate?: string } => {
    if (primaryData.length === 0) return { count: 0 };
    const outlierResult = detectWeatherAnomalies(primaryData, 'IQR Method', 'temp_max');
    const last7Days = outlierResult.allPoints.slice(-7);
    const anomalies = last7Days.filter(p => p.is_anomaly);
    return {
      count: anomalies.length,
      latestDate: anomalies.length > 0 ? anomalies[anomalies.length - 1].date : undefined
    };
  };
  const recentAnomalies = getRecentAnomalyCount();

  // CSV Generator Downloader
  const triggerCsvDownload = () => {
    if (primaryData.length === 0) return;
    const headers = 'Date,City,MaxTemp_C,MinTemp_C,AvgTemp_C,Precipitation_mm,Humidity_Pct,WindSpeed_kmh,Season,DayOfWeek\n';
    const rows = primaryData.map(r => 
      `"${r.date}","${primaryCity}",${r.temp_max},${r.temp_min},${r.avg_temp},${r.precipitation},${r.humidity_max},${r.windspeed_max},"${r.season}","${r.day_of_week}"`
    ).join('\n');
    
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `WeatherLens_${primaryCity}_TSD_Processed.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Weather report exporter summary
  const triggerPdfDownload = () => {
    if (primaryData.length === 0) return;
    
    // Compute descriptive stats for the report
    const temps = primaryData.map(r => r.avg_temp);
    const rain = primaryData.reduce((curr, r) => curr + r.precipitation, 0);
    const maxWind = Math.max(...primaryData.map(r => r.windspeed_max));

    const avgTemp = Math.round((temps.reduce((a, b) => a + b, 0) / temps.length) * 10) / 10;
    const peakTemp = Math.max(...primaryData.map(r => r.temp_max));
    const lowTemp = Math.min(...primaryData.map(r => r.temp_min));

    const outlierResult = detectWeatherAnomalies(primaryData, 'IQR Method', 'temp_max');

    const rawReport = `=====================================================
WEATHERLENS ANALYTICAL PORTFOLIO REPORT
=====================================================
Generated: ${new Date().toLocaleString()}
Target Entity: ${primaryCity} 
Historical Datetime Coordinates: Last ${dateRangeDays} Days
Data Source: ${pipelineSource === 'API' ? 'Open-Meteo REST Pipeline' : 'Synthetic Climate Offline Engine'}
-----------------------------------------------------

1. DESCRIPTIVE STATISTICS METRICS SUMMARY:
   * Observations Count: ${primaryData.length} records
   * Mean Thermal Average: ${avgTemp}°C
   * Peak Thermal Vertex: ${peakTemp}°C
   * Floor Thermal Vertex: ${lowTemp}°C
   * Cumulative Ingestion Rainfall: ${Math.round(rain * 10) / 10} mm
   * Peak Kinetic Wind Velocity: ${maxWind} km/h

2. ANOMALOUS INCIDENT EXCEPTIONS:
   * Algorithm Employed: Interquartile Range (IQR Method)
   * Outliers Detected: ${outlierResult.totalAnomalies} points flagged (${outlierResult.pctFlagged}%)
   * Maximum Deviation Occurrence: ${outlierResult.worstAnomalyEvent.date} (${outlierResult.worstAnomalyEvent.value}°C)
   * Seasonal Hotspot Cluster: ${outlierResult.mostAnomalousMonth}

3. EXTREME METEOROLOGICAL EVENTS SEQUENCE:
${outlierResult.extremeEvents.map(ev => `   - [${ev.date}] ${ev.type}: ${ev.description}`).join('\n') || '   - No severe heatwaves, cold-snaps, or deluges detected.'}

=====================================================
Developer Credits: CS Portfolio Portfolio Edition
Student: Manjot Singh
University: Chandigarh University (CU '26)
=====================================================`;

    const blob = new Blob([rawReport], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `WeatherLens_Analytics_Report_${primaryCity}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-screen bg-[#0A0F1A] text-slate-100 overflow-hidden" id="weatherlens_main_viewport_container">
      
      {/* SIDEBAR CONTAINER */}
      <Sidebar
        primaryCity={primaryCity}
        setPrimaryCity={setPrimaryCity}
        comparisonCity={comparisonCity}
        setComparisonCity={setComparisonCity}
        isComparisonActive={isComparisonActive}
        setIsComparisonActive={setIsComparisonActive}
        dateRangeDays={dateRangeDays}
        setDateRangeDays={setDateRangeDays}
        selectedParameters={selectedParameters}
        setSelectedParameters={setSelectedParameters}
        forecastDays={forecastDays}
        setForecastDays={setForecastDays}
        chartType={chartType}
        setChartType={setChartType}
        tempUnit={tempUnit}
        setTempUnit={setTempUnit}
        precUnit={precUnit}
        setPrecUnit={setPrecUnit}
        windUnit={windUnit}
        setWindUnit={setWindUnit}
        autoRefresh={autoRefresh}
        setAutoRefresh={setAutoRefresh}
        dataSourceInfo={{ source: pipelineSource, cachedAt: lastRefreshed }}
        triggerRefresh={triggerPipelineLoad}
        triggerCsvDownload={triggerCsvDownload}
        triggerPdfDownload={triggerPdfDownload}
        recentAnomalies={recentAnomalies}
      />

      {/* DASHBOARD CONTAINER - Right side */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden" id="weatherlens_main_contents">
        
        {/* HEADER CONTROLS SHEET */}
        <header className="bg-[#111827]/80 backdrop-blur-md border-b border-[#1E293B] px-6 py-4 flex justify-between items-center shrink-0 z-40 select-none">
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-bold text-slate-100 font-mono flex items-center gap-1.5 bg-[#1E293B] border border-slate-700/60 py-1.5 px-3 rounded-lg shadow-sm">
              <GraduationCap className="w-4 h-4 text-[#38BDF8]" />
              <span style={{ fontStyle: 'normal' }}>WeatherLens</span>
            </span>
          </div>

          {/* Core Tab Headers */}
          <div className="flex bg-[#0A0F1A]/80 p-1 border border-[#1E293B] rounded-xl text-xs font-semibold gap-1 font-mono overflow-x-auto max-w-[calc(100vw-360px)] whitespace-nowrap scrollbar-thin">
            {([
              { id: 'Overview', label: 'Dashboard' },
              { id: 'Power BI', label: 'Power BI Reports' },
              { id: 'Excel Matrix', label: 'Excel Worksheet' },
              { id: 'Trends', label: 'Trend Analysis' },
              { id: 'EDA', label: 'Exploratory EDA' },
              { id: 'Prediction', label: 'ML Prediction' },
              { id: 'Anomalies', label: 'Outlier Watch' },
              { id: 'Python Code', label: 'Python Code' }
            ] as const).map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 rounded-lg transition-all ${activeTab === tab.id ? 'bg-[#38BDF8]/10 text-[#38BDF8] border-b-2 border-[#38BDF8] font-bold' : 'text-slate-400 hover:text-slate-200'}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="text-right flex items-center gap-3 font-mono text-[10.5px]">
            <span className="text-slate-500">Pipeline active:</span>
            <span className="text-[#38BDF8] font-bold bg-[#38BDF8]/10 border border-[#38BDF8]/20 px-2 py-0.5 rounded-md flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8] animate-pulse" />
              {lastRefreshed || 'Loading...'}
            </span>
          </div>
        </header>

        {/* LOADING SHIM */}
        {isLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center bg-[#0A0F1A]/95 text-slate-400 font-mono gap-4 select-none">
            <div className="relative">
              <div className="w-12 h-12 rounded-full border-4 border-slate-800 border-t-[#38BDF8] animate-spin" />
              <CloudSun className="w-5 h-5 text-amber-500 absolute inset-0 m-auto animate-pulse" />
            </div>
            <div className="flex flex-col items-center gap-1">
              <span className="text-sm font-bold text-slate-200">Re-compiling WeatherLens pipeline...</span>
              <span className="text-xs text-slate-500">Connecting REST endpoints & computing ML estimates</span>
            </div>
          </div>
        ) : (
          /* WORK AREA VIEWPORTS */
          <main className="flex-1 overflow-y-auto p-6 bg-[#0A0F1A]">
            
            {/* Banner of dynamic alerts if extreme weather was detected today */}
            {recentAnomalies.count > 0 && activeTab === 'Overview' && (
              <div className="bg-red-950/20 border border-red-500/20 text-[#EF4444] rounded-2xl p-4 flex gap-4 items-center mb-6 shadow-md select-none">
                <AlertTriangle className="w-7 h-7 text-red-500 shrink-0 animate-bounce" />
                <div className="flex-1 flex flex-col gap-0.5">
                  <span className="text-sm font-bold font-mono">System Flagged Climate Warnings</span>
                  <span className="text-xs text-slate-300">
                    The active city stream for <strong>{primaryCity}</strong> reports {recentAnomalies.count} anomalous weather events in the last 7 records! Check the <strong>Outlier Watch</strong> tab to review details.
                  </span>
                </div>
              </div>
            )}

            {/* TAB ROUTER CONDITIONAL SWITCHES */}
            {activeTab === 'Overview' && (
              <TabOverview
                data={primaryData}
                comparisonData={comparisonData}
                primaryCity={primaryCity}
                comparisonCity={comparisonCity}
                isComparisonActive={isComparisonActive}
                tempUnit={tempUnit}
                precUnit={precUnit}
                windUnit={windUnit}
              />
            )}

            {activeTab === 'Power BI' && (
              <TabPowerBI data={primaryData} primaryCity={primaryCity} />
            )}

            {activeTab === 'Excel Matrix' && (
              <TabExcel data={primaryData} primaryCity={primaryCity} />
            )}

            {activeTab === 'Trends' && (
              <TabTrends data={primaryData} />
            )}

            {activeTab === 'EDA' && (
              <TabEDA data={primaryData} />
            )}

            {activeTab === 'Prediction' && (
              <TabPrediction data={primaryData} forecastHorizons={forecastDays} />
            )}

            {activeTab === 'Anomalies' && (
              <TabAnomalies data={primaryData} />
            )}

            {activeTab === 'Python Code' && (
              <PythonCodebase />
            )}

          </main>
        )}

      </div>
    </div>
  );
}
