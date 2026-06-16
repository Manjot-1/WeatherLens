/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  FileSpreadsheet, 
  Search, 
  ArrowUpDown, 
  HelpCircle, 
  Download, 
  Play, 
  Check, 
  Grid, 
  Plus, 
  Trash2, 
  Filter,
  TrendingUp,
  Sliders
} from 'lucide-react';
import { WeatherRecord } from '../types';

interface TabExcelProps {
  data: WeatherRecord[];
  primaryCity: string;
}

interface ExcelFormula {
  code: string;
  label: string;
  desc: string;
  evaluator: (arr: WeatherRecord[]) => string;
}

export function TabExcel({ data, primaryCity }: TabExcelProps) {
  const [activeCell, setActiveCell] = useState<string>('C2');
  const [clickedCoords, setClickedCoords] = useState<{ row: number; col: string }>({ row: 2, col: 'C' });
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [simulatedFormula, setSimulatedFormula] = useState<string>('=AVERAGE(E2:E31)');
  const [formulaResult, setFormulaResult] = useState<string>('Calculating...');
  const [selectedColumnHighlight, setSelectedColumnHighlight] = useState<string>('E'); 
  const [activeSheet, setActiveSheet] = useState<string>('Sheet1');
  const [sortedColumn, setSortedColumn] = useState<string>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Multi-column layout mapping to alphabet headers
  const colHeaders = [
    { label: 'A', field: 'date', name: 'Date' },
    { label: 'B', field: 'city', name: 'City' },
    { label: 'C', field: 'temp_max', name: 'Max_Temp' },
    { label: 'D', field: 'temp_min', name: 'Min_Temp' },
    { label: 'E', field: 'avg_temp', name: 'Avg_Temp' },
    { label: 'F', field: 'precipitation', name: 'Rainfall' },
    { label: 'G', field: 'humidity_max', name: 'Humidity' },
    { label: 'H', field: 'windspeed_max', name: 'Wind_Speed' },
    { label: 'I', field: 'season', name: 'Season' }
  ];

  // Excel predefined formulas list
  const formulas: ExcelFormula[] = [
    {
      code: '=AVERAGE(E2:E31)',
      label: 'Average Avg_Temp',
      desc: 'Computes the statistical average of average temperatures of the loaded dataset.',
      evaluator: (arr) => {
        const vals = arr.map(r => r.avg_temp);
        return `${(vals.reduce((a, b) => a + b, 0) / vals.length || 0).toFixed(2)} °C`;
      }
    },
    {
      code: '=MAX(C2:C31)',
      label: 'Max Temperature Peak',
      desc: 'Retrieves the absolute maximum thermal vertex recorded across all observations.',
      evaluator: (arr) => `${Math.max(...arr.map(r => r.temp_max), 0).toFixed(1)} °C`
    },
    {
      code: '=MIN(D2:D31)',
      label: 'Min Temperature Floor',
      desc: 'Retrieves the extreme cold floor value within the observations timeline.',
      evaluator: (arr) => `${Math.min(...arr.map(r => r.temp_min), 50).toFixed(1)} °C`
    },
    {
      code: '=SUM(F2:F31)',
      label: 'Total Rainfall Accumulated',
      desc: 'Sums the total precipitation amount dumped across the ingestion limit.',
      evaluator: (arr) => `${arr.reduce((sum, r) => sum + r.precipitation, 0).toFixed(1)} mm`
    },
    {
      code: '=COUNTIF(F2:F31, ">5")',
      label: 'Count Wet Days',
      desc: 'Counts total days where precipitation bounds exceeded 5.0 mm limits.',
      evaluator: (arr) => `${arr.filter(r => r.precipitation > 5).length} Days`
    },
    {
      code: '=STDEV.P(E2:E31)',
      label: 'Temp Standard Deviation',
      desc: 'Measures the standard deviation representing climate thermal variations.',
      evaluator: (arr) => {
        const vals = arr.map(r => r.avg_temp);
        const mean = vals.reduce((a, b) => a + b, 0) / vals.length || 0;
        const squareDiffs = vals.map(v => Math.pow(v - mean, 2));
        const avgSqDiff = squareDiffs.reduce((a, b) => a + b, 0) / squareDiffs.length || 1;
        return `${Math.sqrt(avgSqDiff).toFixed(3)}`;
      }
    }
  ];

  // Evaluate formula result dynamically
  useEffect(() => {
    const matched = formulas.find(f => f.code === simulatedFormula);
    if (matched && data.length > 0) {
      setFormulaResult(matched.evaluator(data));
      // Link the column highlight to make it visually correspond to Excel's target
      if (simulatedFormula.includes('E2:E31') || simulatedFormula.includes('avg_temp')) {
        setSelectedColumnHighlight('E');
      } else if (simulatedFormula.includes('C2:C31')) {
        setSelectedColumnHighlight('C');
      } else if (simulatedFormula.includes('D2:D31')) {
        setSelectedColumnHighlight('D');
      } else if (simulatedFormula.includes('F2:F31')) {
        setSelectedColumnHighlight('F');
      } else {
        setSelectedColumnHighlight('');
      }
    } else {
      setFormulaResult('#NAME?');
    }
  }, [simulatedFormula, data]);

  // Handle spreadsheet sorting
  const handleSort = (field: string) => {
    if (sortedColumn === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortedColumn(field);
      setSortOrder('asc');
    }
  };

  // Build spreadsheet records
  let sheetRecords = [...data];
  if (searchQuery) {
    sheetRecords = sheetRecords.filter(r => 
      r.date.includes(searchQuery) ||
      r.season.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.month_name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }

  // Perform sort
  sheetRecords.sort((a, b) => {
    const aVal = a[sortedColumn as keyof WeatherRecord];
    const bVal = b[sortedColumn as keyof WeatherRecord];
    if (typeof aVal === 'number' && typeof bVal === 'number') {
      return sortOrder === 'asc' ? aVal - bVal : bVal - aVal;
    }
    return sortOrder === 'asc' 
      ? String(aVal).localeCompare(String(bVal)) 
      : String(bVal).localeCompare(String(aVal));
  });

  const handleCellClick = (rowIdx: number, colLetter: string) => {
    setClickedCoords({ row: rowIdx, col: colLetter });
    setActiveCell(`${colLetter}${rowIdx}`);
    // If clicking thermal columns or rain columns, adapt formulas interactively
    if (colLetter === 'E') {
      setSimulatedFormula('=AVERAGE(E2:E31)');
    } else if (colLetter === 'C') {
      setSimulatedFormula('=MAX(C2:C31)');
    } else if (colLetter === 'D') {
      setSimulatedFormula('=MIN(D2:D31)');
    } else if (colLetter === 'F') {
      setSimulatedFormula('=SUM(F2:F31)');
    }
  };

  const handleExportCSV = () => {
    if (data.length === 0) return;
    const headers = colHeaders.map(h => h.name).join(',') + '\n';
    const rows = data.map(r => 
      `"${r.date}","${primaryCity}",${r.temp_max},${r.temp_min},${r.avg_temp},${r.precipitation},${r.humidity_max},${r.windspeed_max},"${r.season}"`
    ).join('\n');
    
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Excel_Analysis_${primaryCity}_TSD.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-full bg-[#F3F2F1] text-[#323130] rounded-2xl overflow-hidden border border-[#D2D0CE] shadow-xl font-sans" id="excel_workspace">
      {/* EXCEL TOP DARK GREEN NAV BAR */}
      <div className="bg-[#107C41] text-white px-3.5 py-2.5 flex justify-between items-center select-none font-sans shrink-0">
        <div className="flex items-center gap-3">
          <div className="bg-white p-1 rounded">
            <FileSpreadsheet className="w-5 h-5 text-[#107C41]" />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-wide">Microsoft Excel Simulator</h3>
            <span className="text-[10px] text-green-100 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-green-300 animate-ping" />
              Dataset: {primaryCity}_Ingested_TSD.xlsx (Saved to OneDrive)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="font-mono text-[10px] bg-green-800 border border-green-600 px-2 py-0.5 rounded text-green-200">
            Engine: Live React Matrix
          </span>
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1 bg-green-700 hover:bg-green-600 border border-green-500 rounded py-1 px-3 text-white transition-all font-semibold"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Export CSV Sheet</span>
          </button>
        </div>
      </div>

      {/* LOWER EXCEL RIBBON & ACTIONS GRID */}
      <div className="bg-[#FAF9F8] border-b border-[#D2D0CE] px-3 py-2 flex flex-col gap-2 shrink-0 select-none">
        
        {/* SUB MENUS ROW */}
        <div className="flex gap-4 text-xs font-semibold text-[#605E5C] border-b border-[#E1DFDD] pb-1.5">
          <span className="text-[#107C41] border-b-2 border-[#107C41] pb-1">File</span>
          <span className="text-[#323130] font-bold">Sheet Home</span>
          <span>Insert</span>
          <span>Formulas Panel</span>
          <span>Data Audit</span>
          <span>Review</span>
          <span>View Layout</span>
        </div>

        {/* QUICK SHUTTLES RIGID BAR */}
        <div className="flex flex-wrap items-center gap-4 text-xs py-1 text-slate-700">
          {/* Clipboard mock */}
          <div className="flex items-center gap-2 border bg-white border-[#D2D0CE] px-2 py-1 rounded-md text-[11px]">
            <span className="font-bold text-slate-400">Font:</span>
            <span className="font-semibold text-slate-800 bg-slate-100 px-1.5 rounded">Calibri</span>
            <span>11</span>
          </div>

          <div className="w-px h-5 bg-[#D2D0CE]" />

          {/* Core Sort & Search inputs */}
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2" />
            <input
              type="text"
              placeholder="Filter worksheet (date/season)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-7 pr-3 py-1 text-[11px] bg-white text-slate-800 border border-[#D2D0CE] rounded-md focus:outline-none focus:border-[#107C41] w-56 font-mono"
            />
          </div>

          <div className="w-px h-5 bg-[#D2D0CE]" />

          {/* Quick instructions indicator */}
          <div className="flex items-center gap-1 text-[10px] text-[#605E5C] bg-[#F3F2F1] border border-slate-200 py-1 px-2.5 rounded-lg ml-auto">
            <Sliders className="w-3.5 h-3.5 text-[#107C41] shrink-0" />
            <span>Click any cell row/column to update formula analysis boundaries.</span>
          </div>
        </div>
      </div>

      {/* FORMULAS BAR COMPONENT (Crucial authentic element) */}
      <div className="bg-white border-b border-[#D2D0CE] flex items-center shrink-0 h-9 px-3 text-xs select-none">
        
        {/* Active Cell Reference Coordinate indicator */}
        <div className="w-16 font-mono text-[#107C41] font-bold border-r border-[#CDCAD5] pr-2 text-center bg-slate-50 py-1 rounded">
          {activeCell}
        </div>

        {/* Math fx icon */}
        <div className="px-3.5 italic text-slate-400 font-mono font-bold font-serif select-none">
          fx
        </div>

        {/* Selected Formula Expression value selector box */}
        <div className="flex-1 flex gap-2 items-center font-mono">
          <select
            value={simulatedFormula}
            onChange={(e) => setSimulatedFormula(e.target.value)}
            className="bg-slate-50 text-slate-800 border border-[#FAF9F8] rounded px-2.5 py-1 text-[11px] font-semibold w-80 truncate focus:outline-none focus:bg-white focus:border-[#107C41]"
          >
            {formulas.map(f => (
              <option key={f.code} value={f.code}>{f.code} ({f.label})</option>
            ))}
          </select>

          {/* Equal status indicator */}
          <span className="text-[#107C41] font-bold text-sm select-none">=</span>

          {/* Evaluated Formula Output value box */}
          <div className="bg-[#EFFFFA] border border-green-200 text-[#107C41] font-bold px-3 py-1 rounded text-xs leading-none select-all min-w-[120px] text-center shadow-inner">
            {formulaResult}
          </div>
        </div>
      </div>

      {/* TWIN WORK SPACE AND FORMULA DESCRIPTION BOARD */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* EXCEL SHEET GRID (Main space on Left) */}
        <div className="flex-1 flex flex-col bg-[#FAF9F8] overflow-hidden">
          
          {/* SPREADSHEET TABLE GRID CONTAINER */}
          <div className="flex-1 overflow-auto bg-white border-b border-[#D2D0CE] relative">
            <table className="border-collapse style-excel text-left text-[11px] leading-tight select-none">
              
              {/* Column Alphabet Headers */}
              <thead className="sticky top-0 bg-[#FAF9F8] z-30 font-semibold text-[#605E5C]">
                <tr>
                  {/* Empty index helper */}
                  <th className="w-9 text-center bg-[#F3F2F1] border border-[#D2D0CE] py-1.5 sticky left-0 z-40"></th>
                  {colHeaders.map(col => {
                    const isColHighlighted = selectedColumnHighlight === col.label;
                    return (
                      <th 
                        key={col.label}
                        onClick={() => {
                          setSelectedColumnHighlight(col.label);
                          // Suggest custom formula matches
                          if (col.label === 'E') setSimulatedFormula('=AVERAGE(E2:E31)');
                          else if (col.label === 'C') setSimulatedFormula('=MAX(C2:C31)');
                          else if (col.label === 'D') setSimulatedFormula('=MIN(D2:D31)');
                          else if (col.label === 'F') setSimulatedFormula('=SUM(F2:F31)');
                        }}
                        className={`w-32 border border-[#D2D0CE] text-center py-1 bg-[#F3F2F1] hover:bg-[#EAEAEA] cursor-pointer transition-colors px-1 sticky top-0 ${isColHighlighted ? 'bg-green-100 hover:bg-green-200 text-[#107C41] font-bold border-b-2 border-b-[#107C41]' : ''}`}
                      >
                        <div className="font-bold flex flex-col mt-0.5">
                          <span>{col.label}</span>
                          <span className="text-[9px] font-normal font-sans text-slate-500 lowercase mt-0.5 bg-slate-100/50 py-0.5 rounded border border-slate-200/40 truncate">{col.name}</span>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              {/* Data rows values */}
              <tbody className="divide-y divide-slate-100 font-mono text-[#323130]">
                {sheetRecords.slice(0, 50).map((record, rIdx) => {
                  const rNum = rIdx + 2; // Offset to start Excel row numbers from index 2
                  const isRowSelected = clickedCoords.row === rNum;

                  return (
                    <tr key={record.date} className={`hover:bg-slate-50/50 transition-all ${isRowSelected ? 'bg-slate-100/25' : ''}`}>
                      
                      {/* Row coordinate column index */}
                      <td className={`w-9 text-center bg-[#F3F2F1] font-bold text-[#605E5C] border border-[#D2D0CE] py-1 sticky left-0 z-20 ${isRowSelected ? 'bg-green-100 font-bold text-[#107C41]' : ''}`}>
                        {rNum}
                      </td>

                      {/* Map cell contents values */}
                      {colHeaders.map(col => {
                        const cellVal = record[col.field as keyof WeatherRecord];
                        const isColHighlighted = selectedColumnHighlight === col.label;
                        const isCellSelected = activeCell === `${col.label}${rNum}`;

                        return (
                          <td
                            key={col.label}
                            onClick={() => handleCellClick(rNum, col.label)}
                            className={`px-3 py-1.5 border border-[#E1DFDD] font-mono whitespace-nowrap text-[11.5px] cursor-pointer transition-colors ${
                              isCellSelected 
                                ? 'bg-[#EFFFFA] ring-2 ring-[#107C41] ring-inset font-bold text-slate-900 border-2 border-[#107C41]' 
                                : isColHighlighted 
                                ? 'bg-green-50/20' 
                                : ''
                            }`}
                          >
                            {typeof cellVal === 'number' ? cellVal.toFixed(1) : cellVal}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* SHEET TABS CHANGER ROW (Standard Microsoft Excel bottom footer) */}
          <div className="h-8 bg-[#EFEEED] border-t border-[#D2D0CE] flex items-center justify-between text-xs px-3 font-semibold text-[#605E5C] select-none shrink-0 font-sans">
            <div className="flex gap-1 h-full items-end">
              {[
                { id: 'Sheet1', label: 'Sheet1 - Climate Timeseries' },
                { id: 'Sheet2', label: 'Sheet2 - Pivot Matrix Stats' }
              ].map(sheet => (
                <button
                  key={sheet.id}
                  onClick={() => setActiveSheet(sheet.id)}
                  className={`h-[26px] px-3.5 rounded-t-lg transition-all border border-b-0 border-[#D2D0CE] text-[11px] ${activeSheet === sheet.id ? 'bg-white text-[#107C41] font-bold pt-1 z-10' : 'bg-[#EAEAEA] hover:bg-slate-100'}`}
                >
                  {sheet.label}
                </button>
              ))}
              <button className="p-0.5 hover:bg-slate-300 rounded mb-1.5 ml-1">
                <Plus className="w-3.5 h-3.5 text-slate-500" />
              </button>
            </div>

            <div className="text-[10px] text-zinc-500 flex items-center gap-1.5">
              <span>Ready</span>
              <span className="w-1.5 h-1.5 bg-green-500 rounded-full" />
            </div>
          </div>
        </div>

        {/* STATS PIVOT INSIGHTS BOARD (Right Column) */}
        <div className="w-72 bg-[#FAF9F8] border-l border-[#D2D0CE] p-4 flex flex-col gap-4 select-none shrink-0 font-sans overflow-y-auto">
          
          {/* Formula metadata info block */}
          <div className="flex flex-col gap-2 bg-white border border-[#D2D0CE] rounded-lg p-3">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <Plus className="w-4 h-4 text-green-700 shrink-0" />
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Formula Documentation</span>
            </div>
            
            <p className="font-semibold text-slate-800 text-[11.5px] mt-1">
              {formulas.find(f => f.code === simulatedFormula)?.label || 'Cell Formula'}
            </p>
            <p className="text-[10px] text-[#605E5C] leading-normal font-sans pt-0.5">
              {formulas.find(f => f.code === simulatedFormula)?.desc || 'Displays data calculation metrics.'}
            </p>

            <div className="bg-[#FAF9F8] border border-slate-200 mt-2 rounded p-2.5 font-mono text-[10px] leading-relaxed text-slate-500 shadow-inner">
              <div className="font-bold text-slate-700">Audit Code Line:</div>
              <div className="text-[#107C41] mt-1 break-all select-all font-semibold">{simulatedFormula}</div>
              <div className="font-bold text-slate-700 mt-2">Returned Output:</div>
              <div className="text-slate-800 font-bold bg-[#EFFFFA] text-center border mt-1 py-1 rounded select-text text-sm">
                {formulaResult}
              </div>
            </div>
          </div>

          {/* Quick spreadsheet summary data card */}
          <div className="flex flex-col gap-2 bg-white border border-[#D2D0CE] rounded-lg p-3">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <TrendingUp className="w-4 h-4 text-green-700 shrink-0 animate-pulse" />
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Spreadsheet Meta</span>
            </div>

            <div className="flex flex-col gap-2 text-xs text-slate-600 font-mono mt-1">
              <div className="flex justify-between border-b border-slate-50 pb-1">
                <span>Row count:</span>
                <span className="font-bold text-slate-800">{data.length} records</span>
              </div>
              <div className="flex justify-between border-b border-slate-50 pb-1">
                <span>Cols count:</span>
                <span className="font-bold text-slate-800">9 dimensions</span>
              </div>
              <div className="flex justify-between border-b border-slate-50 pb-1">
                <span>Cells count:</span>
                <span className="font-bold text-slate-800">{(data.length * 9).toLocaleString()} items</span>
              </div>
              <div className="flex justify-between">
                <span>Active cells:</span>
                <span className="font-bold text-[#107C41]">{activeCell}</span>
              </div>
            </div>
          </div>

          {/* Informative block showing Pandas correlations */}
          <div className="rounded-lg bg-green-50/40 border border-green-200 p-3 select-text select-none">
            <h4 className="text-[11px] font-bold text-green-800 uppercase tracking-wider flex items-center gap-1.5">
              <Check className="w-4 h-4" />
              <span>Resume Tool Correlation</span>
            </h4>
            <p className="text-[10px] text-green-700 mt-1 leading-normal font-sans">
              Performing Excel formulas like `=AVERAGE()` and `=SUM()` here works off the exact same cleaned in-memory array processed by your resume's <strong>Pandas & NumPy</strong> logic.
            </p>
          </div>

        </div>

      </div>
    </div>
  );
}
