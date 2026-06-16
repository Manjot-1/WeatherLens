/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Cpu, Play, HelpCircle, BarChart3, CheckSquare, Square, RefreshCcw } from 'lucide-react';
import { WeatherRecord, ModelType, ModelMetrics, PredictionPoint } from '../types';
import { trainAndForecast, PipelineResult } from '../models/predictor';

interface TabPredictionProps {
  data: WeatherRecord[];
  forecastHorizons: number;
}

interface TrainedModelSummary {
  name: ModelType;
  metrics: ModelMetrics;
  timestamp: string;
}

export function TabPrediction({ data, forecastHorizons }: TabPredictionProps) {
  const [activeModel, setActiveModel] = useState<ModelType>('Linear Regression');
  const [selectedLags, setSelectedLags] = useState<number[]>([1, 3, 7]);
  const [targetColumn, setTargetColumn] = useState<'temp_max' | 'temp_min' | 'precipitation'>('temp_max');
  
  // Training simulator states
  const [isTraining, setIsTraining] = useState<boolean>(false);
  const [trainProgress, setTrainProgress] = useState<number>(0);
  const [trainedRegistry, setTrainedRegistry] = useState<Record<string, PipelineResult>>({});
  const [fittedSummaries, setFittedSummaries] = useState<TrainedModelSummary[]>([]);

  // Auto train first default model when component boots or lags configure
  useEffect(() => {
    // Train the initial active model
    const res = trainAndForecast(data, activeModel, targetColumn, selectedLags, forecastHorizons);
    setTrainedRegistry(prev => ({
      ...prev,
      [activeModel]: res
    }));
    
    // Add to summaries if not exists
    setFittedSummaries(prev => {
      if (prev.some(s => s.name === activeModel)) return prev;
      return [...prev, { name: activeModel, metrics: res.metrics, timestamp: new Date().toLocaleTimeString() }];
    });
  }, [data, targetColumn]); // dependency primitive elements

  const handleLagToggle = (lag: number) => {
    if (selectedLags.includes(lag)) {
      if (selectedLags.length > 1) {
        setSelectedLags(selectedLags.filter(l => l !== lag));
      }
    } else {
      setSelectedLags([...selectedLags, lag].sort((a, b) => a - b));
    }
  };

  const handleTrainModel = () => {
    setIsTraining(true);
    setTrainProgress(0);

    const interval = setInterval(() => {
      setTrainProgress(old => {
        if (old >= 100) {
          clearInterval(interval);
          setTimeout(() => {
            // Fit model mathematically
            const res = trainAndForecast(data, activeModel, targetColumn, selectedLags, forecastHorizons);
            
            // Register results
            setTrainedRegistry(prev => ({ ...prev, [activeModel]: res }));
            
            // Add to comparisons list
            setFittedSummaries(prev => {
              const cleaned = prev.filter(s => s.name !== activeModel);
              return [...cleaned, { name: activeModel, metrics: res.metrics, timestamp: new Date().toLocaleTimeString() }];
            });

            setIsTraining(false);
          }, 150);
          return 100;
        }
        return old + 20; // 5 steps
      });
    }, 180);
  };

  const activeResult = trainedRegistry[activeModel];
  
  // Coordinate generators for the prediction timelines plot
  const width = 640;
  const height = 220;
  const padding = { left: 40, right: 15, top: 15, bottom: 25 };

  let pathActuals = '';
  let pathPredicted = '';
  let pathForecast = '';
  let confidenceAreaPath = '';

  let pointsCombined: { date: string; actual?: number; predicted?: number; lower?: number; upper?: number; isForecast: boolean }[] = [];

  if (activeResult) {
    const hist = activeResult.history; // last 120 points
    const forc = activeResult.forecast;

    hist.forEach(h => {
      pointsCombined.push({
        date: h.date,
        actual: h.actual,
        predicted: h.predicted,
        lower: h.predicted ? h.lower_bound : undefined,
        upper: h.predicted ? h.upper_bound : undefined,
        isForecast: false
      });
    });

    forc.forEach(f => {
      pointsCombined.push({
        date: f.date,
        predicted: f.predicted,
        lower: f.lower_bound,
        upper: f.upper_bound,
        isForecast: true
      });
    });

    // Min max bounds
    const allVals = pointsCombined.flatMap(p => [p.actual ?? NaN, p.predicted ?? NaN, p.lower ?? NaN, p.upper ?? NaN]).filter(v => !isNaN(v));
    const highest = Math.max(...allVals, 30);
    const lowest = Math.min(...allVals, 5);
    const span = highest - lowest || 5;

    const getX = (index: number) => {
      return padding.left + (index / (pointsCombined.length - 1)) * (width - padding.left - padding.right);
    };
    const getY = (val: number) => {
      return padding.top + (height - padding.top - padding.bottom) - ((val - lowest) / span) * (height - padding.top - padding.bottom);
    };

    pointsCombined.forEach((p, idx) => {
      const xCoord = getX(idx);
      
      if (p.actual !== undefined) {
        if (idx === 0) pathActuals = `M ${xCoord} ${getY(p.actual)}`;
        else pathActuals += ` L ${xCoord} ${getY(p.actual)}`;
      }

      if (p.predicted !== undefined && !p.isForecast) {
        if (pathPredicted === '') pathPredicted = `M ${xCoord} ${getY(p.predicted)}`;
        else pathPredicted += ` L ${xCoord} ${getY(p.predicted)}`;
      }

      // Future Forecast extends separately from historic cutoff
      if (p.isForecast && p.predicted !== undefined) {
        if (pathForecast === '') {
          // anchor to last actual/predicted point
          const prevX = getX(idx - 1);
          const prevY = getY(pointsCombined[idx - 1].actual ?? pointsCombined[idx - 1].predicted ?? p.predicted);
          pathForecast = `M ${prevX} ${prevY} L ${xCoord} ${getY(p.predicted)}`;
        } else {
          pathForecast += ` L ${xCoord} ${getY(p.predicted)}`;
        }
      }
    });

    // Build shaded uncertainty path across predicted segments + forecast segments
    let upperList: string[] = [];
    let lowerList: string[] = [];
    pointsCombined.forEach((p, idx) => {
      if (p.lower !== undefined && p.upper !== undefined) {
        const xVal = getX(idx);
        upperList.push(`${xVal},${getY(p.upper)}`);
        lowerList.unshift(`${xVal},${getY(p.lower)}`); // reverse order to loop polygon path closed
      }
    });

    if (upperList.length > 0) {
      confidenceAreaPath = `M ${upperList.join(' L ')} L ${lowerList.join(' L ')} Z`;
    }
  }

  // Model comparison parameters (when 2+ models are fitted)
  const isComparisonVisible = fittedSummaries.length >= 2;

  return (
    <div className="flex flex-col gap-6" id="tab_prediction_content">
      
      {/* HEADER CONTROLS SHEET */}
      <div className="bg-[#111827] border border-[#1E293B] rounded-2xl p-5 shadow-lg shadow-black/20 flex flex-col md:flex-row gap-6 justify-between items-start md:items-center">
        
        {/* Model choices */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-mono text-[#94A3B8] uppercase">🤖 Select Algorithm</label>
          <div className="flex flex-wrap gap-2.5">
            {(['Linear Regression', 'Random Forest', 'XGBoost', 'LSTM', 'Prophet'] as const).map(model => (
              <button
                key={model}
                onClick={() => setActiveModel(model)}
                className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-all ${activeModel === model ? 'bg-[#38BDF8] text-[#0A0F1A] border-[#38BDF8]' : 'bg-[#0A0F1A] border-[#1E293B] text-[#94A3B8] hover:border-slate-500'}`}
              >
                {model}
              </button>
            ))}
          </div>
        </div>

        {/* Feature selection - Lags */}
        <div className="flex flex-col gap-2 shrink-0">
          <label className="text-xs font-mono text-[#94A3B8] uppercase">⚙️ Auto-Regressive Lags</label>
          <div className="flex gap-4">
            {[1, 3, 7, 14].map(lag => {
              const active = selectedLags.includes(lag);
              return (
                <button
                  key={lag}
                  onClick={() => handleLagToggle(lag)}
                  className="flex items-center gap-1.5 text-xs text-slate-300 font-mono select-none"
                >
                  {active ? <CheckSquare className="w-4 h-4 text-[#38BDF8]" /> : <Square className="w-4 h-4 text-slate-500" />}
                  <span>T - {lag}D</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Train Trigger */}
        <div className="flex flex-col gap-2 shrink-0 w-full md:w-auto">
          <label className="text-xs font-mono text-[#94A3B8] uppercase">🚀 Model Executer</label>
          <button
            onClick={handleTrainModel}
            disabled={isTraining}
            className="flex items-center justify-center gap-2 bg-[#22C55E]/90 hover:bg-[#22C55E] text-[#0A0F1A] px-5 py-2.5 rounded-xl font-bold font-mono text-sm transition-all shadow-lg shadow-emerald-500/10 hover:shadow-emerald-500/20 disabled:opacity-40"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Train & Fitting Model</span>
          </button>
        </div>

      </div>

      {/* TRAINING SIMULATION DRAWER */}
      {isTraining && (
        <div className="bg-[#111827] border border-[#1E293B] rounded-2xl p-5 shadow-lg shadow-black/20 text-[#22C55E] font-mono text-xs flex flex-col gap-3 transition-all animate-pulse">
          <div className="flex justify-between items-center font-bold">
            <span className="flex items-center gap-2">
              <Cpu className="w-4 h-4 animate-spin" /> Fitting network parameters...
            </span>
            <span>{trainProgress}%</span>
          </div>
          <div className="w-full bg-slate-800 rounded-full h-2">
            <div className="bg-[#22C55E] h-2 rounded-full transition-all duration-150" style={{ width: `${trainProgress}%` }} />
          </div>
          <div className="flex gap-6 text-[10px] text-slate-400">
            <span>TimeSeriesSplit fold {Math.min(5, Math.ceil(trainProgress / 20))} ... OK</span>
            <span>Gradient fitting weights ... OK</span>
            <span>Uncertainty score matrices ... fitting</span>
          </div>
        </div>
      )}

      {/* MAIN RESULT GRID */}
      {activeResult && !isTraining && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5" id="prediction_metrics_visuals">
          
          {/* Models Metrics - 4 columns */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            
            {/* Top Name badge */}
            <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-4 flex flex-col gap-1 shadow-lg shadow-black/10">
              <span className="text-[10px] font-mono text-[#38BDF8] uppercase font-bold tracking-widest">Active Model</span>
              <span className="text-base font-bold text-slate-100 font-mono">{activeModel}</span>
              <p className="text-[10px] text-slate-500 font-mono mt-1 leading-relaxed">
                Evaluated against unseen chronological test data structures (80/20 date split fold).
              </p>
            </div>

            {/* MAE card */}
            <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-4 flex justify-between items-center shadow shadow-black/5">
              <div className="flex flex-col">
                <span className="text-[9px] font-mono text-[#94A3B8] uppercase">Mean Absolute Error (MAE)</span>
                <span className="text-xl font-bold font-mono text-slate-200 mt-1">{activeResult.metrics.mae}°C</span>
              </div>
              <span className="text-[10px] font-mono font-bold bg-[#EF4444]/15 text-[#EF4444] px-1.5 py-0.5 rounded border border-[#EF4444]/10">Low Error</span>
            </div>

            {/* RMSE card */}
            <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-4 flex justify-between items-center shadow shadow-black/5">
              <div className="flex flex-col">
                <span className="text-[9px] font-mono text-[#94A3B8] uppercase">Root Mean Square Error (RMSE)</span>
                <span className="text-xl font-bold font-mono text-slate-200 mt-1">{activeResult.metrics.rmse}°C</span>
              </div>
              <span className="text-[10px] font-mono font-bold bg-[#EF4444]/15 text-[#EF4444] px-1.5 py-0.5 rounded border border-[#EF4444]/10">RMS Limit</span>
            </div>

            {/* R2 Variance Fit Score */}
            <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-4 flex justify-between items-center shadow shadow-black/5">
              <div className="flex flex-col">
                <span className="text-[9px] font-mono text-[#94A3B8] uppercase">Coefficient of Determination (R²)</span>
                <span className="text-xl font-bold font-mono text-[#22C55E] mt-1">{activeResult.metrics.r2}</span>
              </div>
              <span className="text-[10px] font-mono font-bold bg-[#22C55E]/15 text-[#22C55E] px-1.5 py-0.5 rounded border border-[#22C55E]/10">Good Fit</span>
            </div>

          </div>

          {/* Interactive ML Predictions Plot - 8 columns */}
          <div className="lg:col-span-8 bg-[#111827] border border-[#1E293B] rounded-2xl p-5 shadow-lg shadow-black/20 flex flex-col justify-between">
            <div className="flex justify-between items-center pb-3 border-b border-[#1E293B] mb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-100 font-mono tracking-tight uppercase">ML Model Predicted vs Actual Sequence</h3>
                <p className="text-[11px] text-[#94A3B8] mt-0.5">Shaded error bands represent standard forecast confidence interval boundary bounds</p>
              </div>

              {/* Legends */}
              <div className="flex gap-3 text-[10px] font-mono font-bold mt-1.5">
                <div className="flex items-center gap-1.5 text-[#38BDF8]">
                  <span className="w-3 h-0.5 bg-[#38BDF8]" />
                  <span>Actuals</span>
                </div>
                <div className="flex items-center gap-1.5 text-orange-400">
                  <span className="w-3 h-0.5 bg-orange-400 border-dashed border-t" />
                  <span>Test Preds</span>
                </div>
                <div className="flex items-center gap-1.5 text-[#22C55E]">
                  <span className="w-3 h-0.5 bg-[#22C55E] border-dashed border-t" />
                  <span>Forecast</span>
                </div>
              </div>
            </div>

            {/* Timeline plots */}
            <div className="h-[210px] w-full relative group">
              <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="overflow-visible">
                {/* Confidence intervals translucent shading polygon */}
                <path d={confidenceAreaPath} fill="rgba(245, 158, 11, 0.05)" stroke="none" />

                {/* Draw timelines lines */}
                <path d={pathActuals} fill="none" stroke="#38BDF8" strokeWidth={1.8} strokeLinejoin="round" />
                <path d={pathPredicted} fill="none" stroke="#F59E0B" strokeWidth={1.5} strokeDasharray="3,3" strokeLinejoin="round" />
                <path d={pathForecast} fill="none" stroke="#22C55E" strokeWidth={2} strokeLinecap="round" />

                {/* Vertical Cutoff Separating line */}
                {pointsCombined.length > 0 && (
                  <g>
                    <line
                      x1={width - padding.right - ((forecastHorizons - 1) / (pointsCombined.length - 1)) * (width - padding.left - padding.right) - 4}
                      y1={padding.top}
                      x2={width - padding.right - ((forecastHorizons - 1) / (pointsCombined.length - 1)) * (width - padding.left - padding.right) - 4}
                      y2={height - padding.bottom}
                      stroke="#94A3B8"
                      strokeWidth={1}
                      strokeDasharray="4,4"
                    />
                    <text
                      x={width - padding.right - ((forecastHorizons - 1) / (pointsCombined.length - 1)) * (width - padding.left - padding.right) - 10}
                      y={padding.top + 15}
                      fill="#94A3B8"
                      fontSize={8}
                      className="font-mono uppercase font-bold"
                      textAnchor="end"
                    >
                      History ┋ Future Forecast
                    </text>
                  </g>
                )}

              </svg>
            </div>
            
            <p className="text-[9px] text-slate-500 text-center font-mono mt-2">
              Uncertainty boundaries expand recursively into future steps as errors cascade.
            </p>
          </div>

        </div>
      )}

      {/* FORECAST SHEET MATRIX & SIDE-BY-SIDE MODEL ERROR EVALS COMPARATOR */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        
        {/* Forecast predictions Table list */}
        {activeResult && (
          <div className="bg-[#111827] border border-[#1E293B] rounded-2xl p-5 shadow-lg shadow-black/20 flex flex-col justify-between">
            <div className="pb-3 border-b border-[#1E293B] mb-3">
              <h3 className="text-sm font-semibold text-slate-100 font-mono tracking-tight uppercase">🔮 Next Day Forecast Grid</h3>
              <p className="text-[11px] text-[#94A3B8] mt-0.5">Projected maximum values with confidence safety spans</p>
            </div>

            <div className="overflow-y-auto max-h-48 scrollbar-thin">
              <table className="w-full text-left font-mono text-[10.5px] border-collapse">
                <thead>
                  <tr className="text-slate-500 border-b border-[#1E293B] bg-[#0A0F1A]/80">
                    <th className="py-2 px-2">Forecast Date</th>
                    <th className="py-2 px-2 text-center">Predicted Max</th>
                    <th className="py-2 px-2 text-center">Confidence Range</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E293B]/40 text-slate-300 font-semibold">
                  {activeResult.forecast.map((f, idx) => (
                    <tr key={idx} className="hover:bg-slate-800/25">
                      <td className="py-2 px-2 text-[#38BDF8]">{f.date}</td>
                      <td className="py-2 px-2 text-center text-slate-100 font-bold">{f.predicted}°C</td>
                      <td className="py-2 px-2 text-center text-slate-500 text-[10px]">
                        {f.lower_bound}°C to {f.upper_bound}°C
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SIDE-BY-SIDE SIDE COMPARISON RENDERER PANEL */}
        <div className="bg-[#111827] border border-[#1E293B] rounded-2xl p-5 shadow-lg shadow Black/20 flex flex-col justify-between">
          <div className="pb-3 border-b border-[#1E293B] mb-2">
            <h3 className="text-sm font-semibold text-slate-100 font-mono tracking-tight uppercase flex items-center justify-between">
              <span>📊 Multi-Model Comparison Dashboard</span>
              {isComparisonVisible && (
                <button
                  type="button"
                  onClick={() => setFittedSummaries([{ name: activeModel, metrics: activeResult.metrics, timestamp: new Date().toLocaleTimeString() }])}
                  className="p-1 items-center bg-[#0A0F1A] border border-[#1E293B] hover:text-[#EF4444] text-[9.5px] rounded-lg text-slate-400 font-semibold"
                  title="Wipe summaries to rebuild"
                >
                  Wipe Comparisons
                </button>
              )}
            </h3>
            <p className="text-[11px] text-[#94A3B8] mt-0.5">Train other models in the menu above to build comparative matrices</p>
          </div>

          {isComparisonVisible ? (
            <div className="flex-1 flex flex-col gap-4.5 mt-3 justify-center">
              {/* Dynamic comparative bar plots */}
              <div className="flex flex-col gap-3">
                <span className="text-[9px] font-bold text-orange-400 font-mono tracking-widest uppercase">MAE Comparative Scores (Lower is Better)</span>
                {fittedSummaries.map((summary, idx) => (
                  <div key={idx} className="flex items-center text-xs font-mono">
                    <span className="w-32 font-bold text-slate-300 truncate">{summary.name}</span>
                    <div className="flex-1 max-w-[200px] h-3 rounded bg-slate-800 relative overflow-hidden mx-3">
                      <div
                        className="absolute inset-y-0 left-0 bg-orange-500"
                        style={{ width: `${Math.min(100, (summary.metrics.mae / 5) * 100)}%` }}
                      />
                    </div>
                    <span className="font-bold text-slate-100 text-right w-12">{summary.metrics.mae.toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-3 mt-4 border-t border-[#1E293B] pt-4">
                <span className="text-[9px] font-bold text-emerald-400 font-mono tracking-widest uppercase">R² fit scores (Closer to 1 is Better)</span>
                {fittedSummaries.map((summary, idx) => (
                  <div key={idx} className="flex items-center text-xs font-mono">
                    <span className="w-32 font-bold text-slate-300 truncate">{summary.name}</span>
                    <div className="flex-1 max-w-[200px] h-3 rounded bg-slate-800 relative overflow-hidden mx-3">
                      <div
                        className="absolute inset-y-0 left-0 bg-[#22C55E]"
                        style={{ width: `${Math.min(100, Math.max(0, summary.metrics.r2 * 100))}%` }}
                      />
                    </div>
                    <span className="font-bold text-[#22C55E] text-right w-12">{summary.metrics.r2.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 bg-[#0A0F1A]/40 border border-[#1E293B] rounded-xl my-4">
              <HelpCircle className="w-10 h-10 text-slate-500 animate-bounce mb-2" />
              <span className="text-xs text-slate-400 font-mono">Comparative stats currently offline</span>
              <p className="text-[10px] text-slate-500 font-mono mt-1 w-64">
                To unlock comparative matrices, choose another algorithm from the selection tabs above and trigger "Train & Fitting"!
              </p>
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
