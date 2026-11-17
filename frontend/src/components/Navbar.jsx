import React from 'react';
import {
  AlertTriangle,
  BarChart3,
  Calculator,
  GitCompare,
  Layers,
  Leaf,
  RefreshCw,
  Sparkles,
  Target,
  Truck,
} from 'lucide-react';

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { id: 'lifecycle', label: 'Product Lifecycle', icon: Layers },
  { id: 'supply_chain', label: 'Supply Chain', icon: Truck },
  { id: 'comparison', label: 'Supplier Benchmark', icon: GitCompare },
  { id: 'targets', label: 'Reduction Targets', icon: Target },
  { id: 'anomalies', label: 'Anomaly Engine', icon: AlertTriangle },
  { id: 'calculator', label: 'GHG Calculator', icon: Calculator },
  { id: 'ai_assistant', label: 'EcoPulse AI', icon: Sparkles },
];

export default function Navbar({ activeTab, setActiveTab, dataQualityScore, openAnomalies, onRefresh }) {
  const activeItem = navItems.find(item => item.id === activeTab) || navItems[0];

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-56 flex-col border-r border-white/5 bg-[#15171e] text-slate-300 lg:flex">
        <button
          type="button"
          aria-label="EcoPulse dashboard"
          onClick={() => setActiveTab('dashboard')}
          className="flex h-[68px] items-center gap-3 border-b border-white/5 px-5 text-left"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#af1763] text-white">
            <Leaf className="h-4 w-4" />
          </span>
          <span>
            <span className="block text-xs font-extrabold tracking-[0.2em] text-white">ECOPULSE</span>
            <span className="mt-0.5 block text-[9px] text-slate-500">CARBON WORKSPACE</span>
          </span>
        </button>

        <div className="px-4 pb-2 pt-5 text-[9px] font-bold uppercase tracking-[0.18em] text-slate-500">
          Workspace
        </div>
        <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-2">
          {navItems.map(({ id, label, icon: Icon }) => {
            const selected = id === activeTab;
            return (
              <button
                key={id}
                type="button"
                aria-current={selected ? 'page' : undefined}
                onClick={() => setActiveTab(id)}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-xs transition ${
                  selected
                    ? 'bg-[#af1763]/15 font-semibold text-white ring-1 ring-inset ring-[#af1763]/30'
                    : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${selected ? 'text-[#e65b9a]' : 'text-slate-500'}`} />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {id === 'anomalies' && openAnomalies > 0 && (
                  <span className="rounded bg-[#ab2e3c]/20 px-1.5 py-0.5 text-[9px] font-bold text-rose-300">
                    {openAnomalies}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="m-3 rounded-lg border border-white/5 bg-[#191c24] p-3">
          <p className="text-[10px] font-semibold text-slate-300">Data Quality</p>
          <p className="mt-1 text-lg font-bold text-white">
            {dataQualityScore == null ? '—' : dataQualityScore}
            <span className="ml-1 text-[10px] font-medium text-slate-500">/ 100</span>
          </p>
          <p className="mt-1 text-[9px] leading-4 text-slate-500">Alert-weighted indicator</p>
        </div>
        <div className="border-t border-white/5 px-5 py-3 text-[9px] text-slate-600">Synthetic demo workspace</div>
      </aside>

      <header className="sticky top-0 z-30 border-b border-white/5 bg-[#191c24]/95 backdrop-blur lg:ml-56">
        <div className="flex h-[68px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#af1763] text-white lg:hidden">
              <Leaf className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-500">Workspace / Overview</p>
              <p className="truncate text-sm font-semibold text-white">{activeItem.label}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <div className="hidden items-center gap-2 rounded-md border border-white/5 bg-[#15171e] px-3 py-2 text-[10px] sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#198754]" />
              <span className="text-slate-400">MySQL connected</span>
              <span className="mx-1 h-3 border-l border-white/10" />
              <span className="text-slate-300">Quality</span>
              <span className="font-bold text-[#20c997]">{dataQualityScore == null ? '—' : `${dataQualityScore}/100`}</span>
            </div>
            <button
              type="button"
              onClick={onRefresh}
              aria-label="Refresh dashboard data"
              title="Refresh live data"
              className="rounded-md border border-white/10 bg-[#22252e] p-2 text-slate-300 transition hover:border-[#af1763]/50 hover:text-white"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>
        <nav aria-label="Mobile primary navigation" className="border-t border-white/5 px-4 py-2 lg:hidden">
          <label className="sr-only" htmlFor="mobile-section-navigation">Go to section</label>
          <select
            id="mobile-section-navigation"
            value={activeTab}
            onChange={event => setActiveTab(event.target.value)}
            className="w-full rounded-md border border-white/10 bg-[#22252e] px-3 py-2 text-sm text-slate-100"
          >
            {navItems.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </nav>
      </header>
    </>
  );
}
