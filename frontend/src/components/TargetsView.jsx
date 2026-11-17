import React, { useState, useEffect } from 'react';
import { 
  Target, 
  Plus, 
  Sparkles
} from 'lucide-react';

const requestTargets = async () => {
  const response = await fetch('/api/targets');
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || `Target request failed (${response.status})`);
  }
  if (!Array.isArray(data)) {
    throw new Error('The target API returned an invalid response.');
  }
  return data;
};

export default function TargetsView({ onOpenAddTarget, onAskAi, refreshToken }) {
  const [targets, setTargets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    let active = true;
    requestTargets()
      .then(data => {
        if (active) {
          setTargets(data);
          setLoadError('');
        }
      })
      .catch(error => {
        if (active) {
          console.error("Error loading reduction targets:", error);
          setLoadError(error.message);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshToken, retryToken]);

  return (
    <div className="space-y-6 pb-12">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-slate-900 border border-slate-800">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-1">
            <Target className="w-3.5 h-3.5" />
            <span>Database-backed emissions targets</span>
          </div>
          <h1 className="text-2xl font-extrabold text-white">Corporate Emission Reduction Targets</h1>
          <p className="text-xs text-slate-400 mt-1">
            Track recorded reduction goals and their linked decarbonization initiatives.
          </p>
        </div>

        <button
          onClick={onOpenAddTarget}
          className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/20 transition"
        >
          <Plus className="w-4 h-4" />
          <span>Set New Target</span>
        </button>
      </div>

      {/* Target Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {loading ? (
          <p role="status" className="col-span-full py-8 text-center text-sm text-slate-400">Loading reduction targets…</p>
        ) : loadError ? (
          <div role="alert" className="col-span-full rounded-xl border border-rose-500/30 bg-rose-950/30 p-4 text-sm text-rose-200">
            Could not load reduction targets: {loadError}
            <button
              onClick={() => {
                setLoading(true);
                setRetryToken(value => value + 1);
              }}
              className="ml-3 underline"
            >
              Retry
            </button>
          </div>
        ) : targets.length === 0 ? (
          <p className="col-span-full py-8 text-center text-sm text-slate-400">No reduction targets have been recorded.</p>
        ) : targets.map((tgt) => {
          const isOnTrack = tgt.status === 'On Track';
          const neededCut = tgt.baseline_value_tco2e - tgt.target_value_tco2e;
          const currentCut = tgt.baseline_value_tco2e - tgt.current_value_tco2e;
          const progress = tgt.progress_pct ?? (
            neededCut > 0
              ? Math.round(Math.min(100, Math.max(0, currentCut / neededCut * 100)))
              : 0
          );

          return (
            <div 
              key={tgt.id} 
              className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl flex flex-col justify-between relative overflow-hidden"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                    {tgt.scope_target}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                    isOnTrack 
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' 
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                  }`}>
                    {tgt.status}
                  </span>
                </div>

                <h3 className="font-extrabold text-white text-base mt-2.5">{tgt.title}</h3>
                <p className="text-xs text-slate-400 mt-1">{tgt.key_strategy}</p>

                {/* Progress bar */}
                <div className="mt-5 space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Target Progress:</span>
                    <span className="font-bold text-emerald-400">{progress}% Achieved</span>
                  </div>
                  <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full transition-all duration-500 ${isOnTrack ? 'bg-emerald-500' : 'bg-amber-500'}`} 
                      style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} 
                    />
                  </div>
                </div>

                {/* Numbers row */}
                <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-800/80 text-center">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Baseline ({tgt.baseline_year})</span>
                    <span className="text-xs font-bold text-slate-300">{tgt.baseline_value_tco2e} t</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Current</span>
                    <span className="text-xs font-black text-white">{tgt.current_value_tco2e} t</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-emerald-500 block">Target ({tgt.target_year})</span>
                    <span className="text-xs font-black text-emerald-400">{tgt.target_value_tco2e} t</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                <span>Required: -{tgt.target_reduction_pct}%</span>
                <span className="text-emerald-400 font-semibold">{tgt.initiatives?.length || 0} Key Initiatives</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Decarbonization Initiatives Portfolio */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">Decarbonization Initiatives & Recorded Estimates</h2>
            <p className="text-xs text-slate-400">Recorded projects, status, and illustrative financial and emissions estimates</p>
          </div>
          <button
            onClick={() => onAskAi && onAskAi("Give me an action plan to reach our recorded 2030 reduction goals.")}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs font-semibold border border-emerald-500/30 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Roadmap Optimization</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {targets.flatMap(t => t.initiatives || []).map((init) => (
            <div key={init.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {init.category}
                  </span>
                  <h4 className="font-bold text-white text-sm mt-0.5">{init.title}</h4>
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  init.status === 'Completed' 
                    ? 'bg-emerald-500/20 text-emerald-300' 
                    : init.status === 'In Progress' 
                      ? 'bg-cyan-500/20 text-cyan-300' 
                      : 'bg-slate-800 text-slate-400'
                }`}>
                  {init.status}
                </span>
              </div>

              {/* Progress */}
              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Execution:</span>
                  <span className="font-semibold text-white">{init.progress_pct}%</span>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${init.progress_pct}%` }} />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-center text-xs">
                <div>
                  <span className="text-[10px] text-slate-500 block">Abatement</span>
                  <span className="font-extrabold text-emerald-400">-{init.estimated_reduction_tco2e} t</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Capex</span>
                  <span className="font-semibold text-slate-300">${(init.capex_usd / 1000)?.toFixed(0)}k</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Payback</span>
                  <span className="font-semibold text-cyan-400">{init.roi_years} yrs</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
