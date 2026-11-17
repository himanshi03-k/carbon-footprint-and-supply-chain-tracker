import React, { useState } from 'react';
import { 
  TrendingDown, 
  AlertTriangle, 
  Factory, 
  Zap, 
  Truck, 
  ArrowUpRight, 
  Sliders, 
  Sparkles,
  ChevronRight,
  Target,
  Leaf
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  BarChart, Bar, PieChart, Pie, Cell, Line 
} from 'recharts';

export default function DashboardView({ stats, error, onRetry, onNavigate, onOpenCalculator }) {
  const [sliderRenewable, setSliderRenewable] = useState(65);
  const [sliderModalShift, setSliderModalShift] = useState(50);

  if ((!stats || !stats.kpis) && error) {
    return (
      <div role="alert" className="flex min-h-72 flex-col items-center justify-center gap-3 text-center">
        <p className="text-sm text-rose-300">Dashboard data could not be loaded: {error}</p>
        <button onClick={onRetry} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200">
          Retry
        </button>
      </div>
    );
  }

  if (!stats || !stats.kpis) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-slate-400 text-sm">Aggregating live supply chain carbon inventory...</p>
        </div>
      </div>
    );
  }

  const { company, kpis, monthly_trends, stage_breakdown, transport_breakdown, scenario_factors } = stats;

  // Colors
  const COLORS = ['#10b981', '#06b6d4', '#f59e0b', '#ec4899', '#8b5cf6'];
  const TRANSPORT_COLORS = {
    'Air Freight': '#f43f5e',
    'Heavy Truck': '#f97316',
    'Rail Freight': '#3b82f6',
    'Sea Container': '#10b981',
    'EV Van': '#06b6d4'
  };

  // What-If Simulation calculations
  const baselineScope2 = kpis.scope2_tco2e || 0;
  const currentScope2Savings = baselineScope2 * (sliderRenewable / 100);
  const airFreightEmissions = transport_breakdown.find(t => t.mode === 'Air Freight')?.tco2e || 0;
  const modalShiftSavings = airFreightEmissions
    * (sliderModalShift / 100)
    * (scenario_factors?.modal_shift_reduction_ratio || 0);
  const totalSimulatedSavings = currentScope2Savings + modalShiftSavings;
  const baselineChangePct = Number(kpis.baseline_reduction_pct || 0);
  const baselineBarPct = Math.min(100, Math.max(0, baselineChangePct));

  return (
    <div className="space-y-6 pb-12">
      
      {/* Top Banner */}
      <div className="relative overflow-hidden rounded-lg border border-[#d33a83] bg-[#af1763] p-5 shadow-lg md:p-6">
        <div className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="mb-1 flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-pink-100">
              <Leaf className="w-3.5 h-3.5" />
              <span>Database-backed Sustainability Overview</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Welcome back, {company.name || 'Company'}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-pink-100/90">
              Your recorded carbon inventory, supply-chain activity, and reduction targets at a glance.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={() => onNavigate('ai_assistant')}
              className="flex items-center space-x-2 rounded-md bg-white px-4 py-2.5 text-xs font-bold text-[#8d0f4e] shadow transition hover:bg-pink-50"
            >
              <Sparkles className="w-4 h-4" />
              <span>Ask EcoPulse AI</span>
            </button>
            <button
              onClick={() => onNavigate('anomalies')}
              className="flex items-center space-x-2 rounded-md border border-white/30 bg-[#870d4a]/40 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#870d4a]/60"
            >
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>{kpis.open_anomalies} Open Alerts</span>
            </button>
          </div>
        </div>
      </div>

      {/* Critical Alert Ribbon if any */}
      {kpis.critical_anomalies > 0 && (
        <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/30 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-red-500/20 text-red-400">
              <AlertTriangle className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <p className="text-sm font-bold text-red-200">
                {kpis.critical_anomalies} Critical Anomaly Detected in Value Chain
              </p>
              <p className="text-xs text-red-400/90">
                Review the open critical alerts for their recorded details and recommended actions.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('anomalies')}
            className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 text-xs font-semibold transition border border-red-500/30"
          >
            <span>Inspect Alerts</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Total Emissions Card */}
        <div className="group relative overflow-hidden rounded-lg border border-white/5 bg-[#20232c] p-4 transition hover:border-white/10">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Total Value Chain Carbon</span>
            <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <Leaf className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-white tracking-tight">
              {kpis.total_emissions_tco2e?.toLocaleString()}
            </span>
            <span className="text-xs text-slate-400 font-medium">tCO2e</span>
          </div>
          <div className="mt-3 flex items-center space-x-1.5 text-xs text-emerald-400 font-medium">
            <TrendingDown className="w-3.5 h-3.5" />
            <span className={baselineChangePct >= 0 ? 'text-emerald-400' : 'text-amber-400'}>
              {baselineChangePct >= 0 ? `${baselineChangePct}% below` : `${Math.abs(baselineChangePct)}% above`} recorded baseline
            </span>
          </div>
          <div className="mt-2 w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
            <div className={`h-full rounded-full ${baselineChangePct >= 0 ? 'bg-emerald-500' : 'bg-amber-500'}`} style={{ width: `${baselineBarPct}%` }} />
          </div>
        </div>

        {/* Scope 1 Direct */}
        <div className="rounded-lg border border-white/5 bg-[#20232c] p-4 transition hover:border-white/10">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Scope 1 (Direct Operations)</span>
            <span className="p-1.5 rounded-lg bg-teal-500/10 text-teal-400">
              <Factory className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-white tracking-tight">
              {kpis.scope1_tco2e?.toLocaleString()}
            </span>
            <span className="text-xs text-slate-400 font-medium">tCO2e</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
            <span>Natural gas & fleet fuels</span>
            <span className="font-bold text-teal-400">{kpis.scope1_pct}% of total</span>
          </div>
          <div className="mt-2 w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
            <div className="bg-teal-500 h-full rounded-full" style={{ width: `${kpis.scope1_pct}%` }} />
          </div>
        </div>

        {/* Scope 2 Electricity */}
        <div className="rounded-lg border border-white/5 bg-[#20232c] p-4 transition hover:border-white/10">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Scope 2 (Purchased Power)</span>
            <span className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400">
              <Zap className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-white tracking-tight">
              {kpis.scope2_tco2e?.toLocaleString()}
            </span>
            <span className="text-xs text-slate-400 font-medium">tCO2e</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
            <span>Purchased grid electricity</span>
            <span className="font-bold text-cyan-400">{kpis.scope2_pct}% of total</span>
          </div>
          <div className="mt-2 w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
            <div className="bg-cyan-500 h-full rounded-full" style={{ width: `${kpis.scope2_pct}%` }} />
          </div>
        </div>

        {/* Scope 3 Value Chain */}
        <div className="rounded-lg border border-white/5 bg-[#20232c] p-4 transition hover:border-white/10">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Scope 3 (Supply Chain & Freight)</span>
            <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
              <Truck className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-white tracking-tight">
              {kpis.scope3_tco2e?.toLocaleString()}
            </span>
            <span className="text-xs text-slate-400 font-medium">tCO2e</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
            <span title="Supplier annual emissions plus shipment emissions; potential overlap is not removed.">Suppliers + Logistics*</span>
            <span className="font-bold text-amber-400">{kpis.scope3_pct}% of total</span>
          </div>
          <p className="mt-1 text-[10px] text-slate-500">*App aggregation; overlap is not validated.</p>
          <div className="mt-2 w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
            <div className="bg-amber-500 h-full rounded-full" style={{ width: `${kpis.scope3_pct}%` }} />
          </div>
        </div>

      </div>

      {/* Secondary Status Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        {/* Supplier Network Health */}
        <div className="flex cursor-pointer items-center justify-between rounded-lg border border-white/5 bg-[#20232c] p-4 hover:border-white/10" onClick={() => onNavigate('supply_chain')}>
          <div className="space-y-1">
            <p className="text-xs text-slate-400 font-medium">Monitored Suppliers</p>
            <p className="text-xl font-bold text-white">{kpis.supplier_count} Active Partners</p>
            <p className="text-xs text-emerald-400">
              {kpis.supplier_count ? Math.round(kpis.audited_supplier_count / kpis.supplier_count * 100) : 0}% with ISO 14001 recorded
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-800 text-slate-300">
            <ArrowUpRight className="w-5 h-5" />
          </div>
        </div>

        {/* Configured reduction targets */}
        <div className="flex cursor-pointer items-center justify-between rounded-lg border border-white/5 bg-[#20232c] p-4 hover:border-white/10" onClick={() => onNavigate('targets')}>
          <div className="space-y-1">
            <p className="text-xs text-slate-400 font-medium">Reduction Targets</p>
            <p className="text-xl font-bold text-white">{kpis.target_count} Configured Goals</p>
            <p className="text-xs text-emerald-400">View recorded target progress</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-800 text-emerald-400">
            <Target className="w-5 h-5" />
          </div>
        </div>

        {/* Alert-weighted data quality indicator */}
        <div className="flex cursor-pointer items-center justify-between rounded-lg border border-white/5 bg-[#20232c] p-4 hover:border-white/10" onClick={() => onNavigate('anomalies')}>
          <div className="space-y-1">
            <p className="text-xs text-slate-400 font-medium">Alert-weighted Data Quality</p>
            <p className="text-xl font-bold text-white">{kpis.data_quality_score}/100</p>
            <p className="text-xs text-cyan-400">{kpis.open_anomalies} Open · {kpis.in_review_anomalies} In Review · {kpis.resolved_anomalies} Resolved</p>
            <p className="text-[10px] text-slate-500">Score uses active alert severity, not audit assurance.</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-800 text-cyan-400">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Monthly Emissions Trend (2 Columns) */}
        <div className="rounded-lg border border-white/5 bg-[#20232c] p-5 shadow-lg lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-800 gap-2">
            <div>
              <h2 className="text-base font-bold text-white">Monthly Emissions and Target Trajectory</h2>
              <p className="text-xs text-slate-400">Recorded monthly Scope 1, 2, and 3 values alongside stored target values</p>
            </div>
            <div className="flex items-center space-x-3 text-xs">
              <span className="flex items-center space-x-1.5 text-slate-400">
                <span className="w-2.5 h-2.5 rounded-full bg-teal-500" />
                <span>Scope 1</span>
              </span>
              <span className="flex items-center space-x-1.5 text-slate-400">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-500" />
                <span>Scope 2</span>
              </span>
              <span className="flex items-center space-x-1.5 text-slate-400">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <span>Scope 3</span>
              </span>
              <span className="flex items-center space-x-1.5 text-slate-400">
                <span className="w-2 h-0.5 bg-emerald-400" />
                <span>Recorded Target Trajectory</span>
              </span>
            </div>
          </div>

          <div className="h-72 mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthly_trends} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="scope1Grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.6}/>
                    <stop offset="95%" stopColor="#14b8a6" stopOpacity={0.0}/>
                  </linearGradient>
                  <linearGradient id="scope2Grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.6}/>
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0}/>
                  </linearGradient>
                  <linearGradient id="scope3Grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.6}/>
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '12px' }} 
                  itemStyle={{ color: '#f1f5f9' }}
                />
                <Area type="monotone" dataKey="scope1_tco2e" stackId="1" stroke="#14b8a6" fill="url(#scope1Grad)" name="Scope 1 (Direct)" />
                <Area type="monotone" dataKey="scope2_tco2e" stackId="1" stroke="#06b6d4" fill="url(#scope2Grad)" name="Scope 2 (Electricity)" />
                <Area type="monotone" dataKey="scope3_tco2e" stackId="1" stroke="#f59e0b" fill="url(#scope3Grad)" name="Scope 3 (Value Chain)" />
                <Line type="monotone" dataKey="target_trajectory_tco2e" stroke="#10b981" strokeWidth={2.5} strokeDasharray="5 5" dot={false} name="Target Cap" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Freight Mode Breakdown (1 Column) */}
        <div className="flex flex-col justify-between rounded-lg border border-white/5 bg-[#20232c] p-5 shadow-lg">
          <div>
            <h2 className="text-base font-bold text-white">Freight Logistics Carbon by Mode</h2>
            <p className="text-xs text-slate-400 mt-0.5">Recorded shipment emissions by transport mode</p>
          </div>

          <div className="h-52 my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={transport_breakdown}
                  dataKey="tco2e"
                  nameKey="mode"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={75}
                  paddingAngle={4}
                >
                  {transport_breakdown.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={TRANSPORT_COLORS[entry.mode] || COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-slate-800 text-xs">
            {transport_breakdown.map((t) => (
              <div key={t.mode} className="flex items-center justify-between text-slate-300">
                <span className="flex items-center space-x-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: TRANSPORT_COLORS[t.mode] || '#94a3b8' }} />
                  <span>{t.mode} ({t.count})</span>
                </span>
                <span className="font-semibold text-white">{t.tco2e} tCO2e</span>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Stage Breakdown & What-If Interactive Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Stage Breakdown Bar Chart */}
        <div className="rounded-lg border border-white/5 bg-[#20232c] p-5 shadow-lg">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div>
              <h2 className="text-base font-bold text-white">Carbon Footprint by Lifecycle Stage</h2>
              <p className="text-xs text-slate-400">Recorded stage emissions across products (kg CO2e)</p>
            </div>
            <button
              onClick={() => onNavigate('lifecycle')}
              className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center space-x-1"
            >
              <span>Explore Pipeline</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-4 h-[360px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stage_breakdown} layout="vertical" margin={{ top: 5, right: 16, left: 8, bottom: 5 }}>
                <XAxis type="number" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis
                  dataKey="stage"
                  type="category"
                  stroke="#94a3b8"
                  fontSize={10}
                  tickLine={false}
                  width={145}
                  interval={0}
                  tickFormatter={stage => stage.length > 18 ? `${stage.slice(0, 16)}…` : stage}
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '12px' }}
                  labelFormatter={stage => stage}
                />
                <Bar dataKey="emissions_kg" fill="#10b981" radius={[0, 6, 6, 0]} name="Emissions (kg CO2e)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Decarbonization What-If Simulator Widget */}
        <div className="flex flex-col justify-between rounded-lg border border-white/5 bg-[#20232c] p-5 shadow-lg">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2">
                <Sliders className="w-4 h-4 text-emerald-400" />
                <h2 className="text-base font-bold text-white">Decarbonization Scenario Simulator</h2>
              </div>
              <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30 text-[11px] font-semibold">
                Illustrative scenario
              </span>
            </div>

            <p className="text-xs text-slate-400 mt-3">
              Scenario estimates use current database totals and registered freight factors. Renewable share assumes the selected share of recorded Scope 2 emissions is avoided.
            </p>

            <div className="space-y-4 mt-4">
              {/* Slider 1: Renewable Power */}
              <div>
                <div className="flex justify-between text-xs font-medium text-slate-300 mb-1.5">
                  <span>Factory Renewable Grid Contracts:</span>
                  <span className="font-bold text-emerald-400">{sliderRenewable}% Share</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="100"
                  value={sliderRenewable}
                  onChange={(e) => setSliderRenewable(Number(e.target.value))}
                  className="w-full accent-emerald-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              {/* Slider 2: Modal Shift */}
              <div>
                <div className="flex justify-between text-xs font-medium text-slate-300 mb-1.5">
                  <span>Air-to-Ocean Freight Shift:</span>
                  <span className="font-bold text-cyan-400">{sliderModalShift}% Shift</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={sliderModalShift}
                  onChange={(e) => setSliderModalShift(Number(e.target.value))}
                  className="w-full accent-cyan-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Simulated Impact Box */}
          <div className="mt-5 p-4 rounded-xl bg-slate-950/70 border border-emerald-500/30">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400">Total Abatement Potential:</p>
                <p className="text-2xl font-black text-emerald-400 tracking-tight">
                  -{totalSimulatedSavings.toLocaleString(undefined, { maximumFractionDigits: 1 })} <span className="text-sm font-semibold text-emerald-300">tCO2e / year</span>
                </p>
              </div>
              <p className="text-[11px] text-slate-500 text-right max-w-40">
                Synthetic demo data and factors are illustrative, not verified emissions data.
              </p>
            </div>

            <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">Ready to test custom product calculations?</span>
              <button
                onClick={onOpenCalculator}
                className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center space-x-1"
              >
                <span>Launch Full Calculator</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
