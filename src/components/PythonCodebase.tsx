/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Copy, Check, FileCode, HardDriveDownload, BookOpen } from 'lucide-react';
import { PYTHON_PROJECT_FILES } from './PythonSources';

export function PythonCodebase() {
  const [activeFile, setActiveFile] = useState<string>('app.py');
  const [copied, setCopied] = useState<boolean>(false);

  const fileData = PYTHON_PROJECT_FILES.find(f => f.path === activeFile) || PYTHON_PROJECT_FILES[0];

  const handleCopyCode = () => {
    navigator.clipboard.writeText(fileData.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const triggerZipDownload = () => {
    // Generate simple blob and download raw portfolio package zip/tar
    const rawContent = PYTHON_PROJECT_FILES.map(f => `--- ${f.path} ---\n${f.content}\n\n`).join('');
    const blob = new Blob([rawContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `weatherlens_python_pipeline_bundle.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-[#111827] border border-[#1E293B] rounded-2xl p-5 shadow-lg shadow-black/20 flex flex-col md:flex-row gap-5 h-[620px]" id="python_codebase_archiver">
      
      {/* File Explorer rail - 30% width */}
      <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-[#1E293B] pb-4 md:pb-0 md:pr-4 flex flex-col justify-between shrink-0 select-none">
        <div className="flex flex-col gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-100 font-mono tracking-tight uppercase">Python Source Archive</h3>
            <p className="text-[10px] text-[#94A3B8] mt-0.5">Deployable directly on Streamlit Cloud portals</p>
          </div>

          <div className="flex flex-col gap-1.5 font-mono text-xs">
            {PYTHON_PROJECT_FILES.map((file, idx) => {
              const active = file.path === activeFile;
              const isConfig = file.path.endsWith('.txt') || file.path.endsWith('.md');
              
              return (
                <button
                  key={idx}
                  onClick={() => setActiveFile(file.path)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition-all ${active ? 'bg-[#38BDF8]/10 text-[#38BDF8] border-[#38BDF8]/35 font-bold' : 'bg-[#0A0F1A]/40 border-transparent text-[#94A3B8] hover:bg-[#0A0F1A]'}`}
                >
                  {isConfig ? (
                    <BookOpen className="w-4 h-4 shrink-0 text-[#22C55E]" />
                  ) : (
                    <FileCode className="w-4 h-4 shrink-0 text-amber-500" />
                  )}
                  <span className="truncate">{file.path}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Download Portfolio Bundle */}
        <div className="pt-4 border-t border-[#1E293B] mt-4 font-mono">
          <button
            onClick={triggerZipDownload}
            className="w-full flex items-center justify-center gap-2 bg-[#22C55E]/10 hover:bg-[#22C55E]/15 border border-[#22C55E]/20 hover:border-[#22C55E]/40 text-[#22C55E] py-2 px-4 rounded-xl text-xs font-bold transition-all"
          >
            <HardDriveDownload className="w-4 h-4 shrink-0" />
            <span>Export Python Bundle</span>
          </button>
        </div>
      </div>

      {/* Code window - 70% width */}
      <div className="flex-1 flex flex-col justify-between h-full bg-[#0A0F1A] border border-[#1E293B] rounded-xl overflow-hidden relative">
        {/* Terminal Header */}
        <div className="bg-[#111827]/80 border-b border-[#1E293B] px-4 py-2.5 flex justify-between items-center select-none font-mono">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-red-400" />
            <span className="w-3 h-3 rounded-full bg-yellow-400" />
            <span className="w-3 h-3 rounded-full bg-green-400" />
            <span className="text-[10px] text-slate-500 ml-2">manjot@weatherlens:~/{activeFile}</span>
          </div>

          <button
            onClick={handleCopyCode}
            className="flex items-center gap-2 text-[10.5px] border border-[#1E293B] bg-[#0A0F1A] hover:bg-slate-800 text-slate-300 py-1 px-2.5 rounded-lg transition-colors font-bold"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-green-400" />
                <span className="text-green-400">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Code</span>
              </>
            )}
          </button>
        </div>

        {/* Code body scrolling context */}
        <div className="flex-1 overflow-auto p-4 font-mono text-[11px] leading-relaxed select-text text-slate-300">
          <pre className="whitespace-pre">{fileData.content}</pre>
        </div>

        {/* Console line indicator */}
        <div className="bg-[#111827]/40 border-t border-[#1E293B] px-4 py-1.5 text-[9.5px] text-[#566275] font-mono text-end uppercase select-none">
          Encoding: UTF-8 ┋ Language: {activeFile.endsWith('.py') ? 'Python 3.x' : 'Plain Text'}
        </div>
      </div>

    </div>
  );
}
