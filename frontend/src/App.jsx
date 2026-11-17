import React, { lazy, Suspense, useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import { AddSupplierModal, AddShipmentModal, AddFacilityModal } from './components/Modals';
import { Leaf, ShieldCheck } from 'lucide-react';

const DashboardView = lazy(() => import('./components/DashboardView'));
const ProductLifecycleView = lazy(() => import('./components/ProductLifecycleView'));
const SupplyChainView = lazy(() => import('./components/SupplyChainView'));
const SupplierComparisonView = lazy(() => import('./components/SupplierComparisonView'));
const TargetsView = lazy(() => import('./components/TargetsView'));
const AnomalyView = lazy(() => import('./components/AnomalyView'));
const CalculatorView = lazy(() => import('./components/CalculatorView'));
const AiChatView = lazy(() => import('./components/AiChatView'));

const createInitialTargetForm = () => {
  const baselineYear = new Date().getFullYear() - 1;
  return {
    title: '',
    scope_target: 'Scope 1 & 2',
    baseline_year: String(baselineYear),
    baseline_value_tco2e: '',
    current_value_tco2e: '',
    target_year: String(baselineYear + 5),
    target_reduction_pct: '50',
    key_strategy: ''
  };
};

const requestDashboardStats = async () => {
  const response = await fetch('/api/dashboard/stats');
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || `Dashboard request failed (${response.status})`);
  }
  if (!data.kpis) {
    throw new Error('Dashboard response did not contain KPI data.');
  }
  return data;
};

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [dashboardStats, setDashboardStats] = useState(null);
  const [dashboardError, setDashboardError] = useState('');
  const [assetRefreshToken, setAssetRefreshToken] = useState(0);

  // Modals state
  const [isAddSupplierOpen, setIsAddSupplierOpen] = useState(false);
  const [isAddShipmentOpen, setIsAddShipmentOpen] = useState(false);
  const [isAddFacilityOpen, setIsAddFacilityOpen] = useState(false);
  const [isAddTargetOpen, setIsAddTargetOpen] = useState(false);
  const [targetForm, setTargetForm] = useState(createInitialTargetForm);
  const [targetError, setTargetError] = useState('');
  const [savingTarget, setSavingTarget] = useState(false);
  const [targetRefreshToken, setTargetRefreshToken] = useState(0);

  // Cross-view AI prompting
  const [aiPrompt, setAiPrompt] = useState(null);

  const fetchDashboardStats = async () => {
    try {
      const data = await requestDashboardStats();
      setDashboardStats(data);
      setDashboardError('');
    } catch (error) {
      console.error("Error loading dashboard stats:", error);
      setDashboardStats(null);
      setDashboardError(error.message);
    }
  };

  useEffect(() => {
    let active = true;
    requestDashboardStats()
      .then(data => {
        if (active) {
          setDashboardStats(data);
          setDashboardError('');
        }
      })
      .catch(error => {
        if (active) {
          console.error("Error loading dashboard stats:", error);
          setDashboardStats(null);
          setDashboardError(error.message);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleOpenAiWithPrompt = (promptText) => {
    setAiPrompt(promptText);
    setActiveTab('ai_assistant');
  };

  const handleAssetsCreated = () => {
    setAssetRefreshToken(value => value + 1);
    fetchDashboardStats();
  };

  const handleCreateTarget = async (event) => {
    event.preventDefault();
    setTargetError('');
    const baseline = Number(targetForm.baseline_value_tco2e);
    const current = Number(targetForm.current_value_tco2e || targetForm.baseline_value_tco2e);
    const reduction = Number(targetForm.target_reduction_pct);
    const baselineYear = Number(targetForm.baseline_year);
    const targetYear = Number(targetForm.target_year);
    if (!targetForm.title.trim() || !targetForm.key_strategy.trim()
      || !Number.isFinite(baseline) || baseline < 0
      || !Number.isFinite(current) || current < 0
      || !Number.isFinite(reduction) || reduction < 0 || reduction > 100
      || !Number.isInteger(baselineYear) || !Number.isInteger(targetYear)
      || targetYear <= baselineYear) {
      setTargetError('Enter a title, strategy, non-negative emissions values, a 0-100% reduction, and a target year after the baseline year.');
      return;
    }

    setSavingTarget(true);
    try {
      const response = await fetch('/api/targets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...targetForm,
          baseline_year: baselineYear,
          baseline_value_tco2e: baseline,
          current_value_tco2e: current,
          target_year: targetYear,
          target_reduction_pct: reduction,
          target_value_tco2e: baseline * (1 - reduction / 100)
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Target creation failed (${response.status})`);
      setIsAddTargetOpen(false);
      setTargetForm(createInitialTargetForm());
      setTargetRefreshToken(value => value + 1);
      fetchDashboardStats();
    } catch (error) {
      setTargetError(error.message);
    } finally {
      setSavingTarget(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#191c24] text-slate-100 font-sans">
      
      {/* Top Navbar */}
      <Navbar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab}
        dataQualityScore={dashboardStats?.kpis?.data_quality_score}
        openAnomalies={dashboardStats?.kpis?.open_anomalies}
        onRefresh={fetchDashboardStats}
      />

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-[1600px] px-4 pb-8 pt-5 sm:px-6 lg:ml-56 lg:w-[calc(100%-14rem)] lg:px-8">
        <aside role="note" className="mb-5 rounded-md border border-white/5 bg-[#20232c] px-4 py-2.5 text-[11px] leading-5 text-slate-400">
          Demo data notice: seeded records and emission factors are illustrative synthetic assumptions, not verified company disclosures or compliance evidence.
        </aside>
        <Suspense fallback={<p role="status" className="py-8 text-center text-sm text-slate-400">Loading view…</p>}>
          {activeTab === 'dashboard' && (
            <DashboardView
              stats={dashboardStats}
              error={dashboardError}
              onRetry={fetchDashboardStats}
              onNavigate={setActiveTab}
              onOpenCalculator={() => setActiveTab('calculator')}
            />
          )}

          {activeTab === 'lifecycle' && (
            <ProductLifecycleView
              onOpenAiWithPrompt={handleOpenAiWithPrompt}
            />
          )}

          {activeTab === 'supply_chain' && (
            <SupplyChainView
              onOpenAddSupplier={() => setIsAddSupplierOpen(true)}
              onOpenAddShipment={() => setIsAddShipmentOpen(true)}
              onOpenAddFacility={() => setIsAddFacilityOpen(true)}
              refreshToken={assetRefreshToken}
            />
          )}

          {activeTab === 'comparison' && (
            <SupplierComparisonView
              onAskAi={handleOpenAiWithPrompt}
            />
          )}

          {activeTab === 'targets' && (
            <TargetsView
              onOpenAddTarget={() => {
                setTargetError('');
                setIsAddTargetOpen(true);
              }}
              onAskAi={handleOpenAiWithPrompt}
              refreshToken={targetRefreshToken}
            />
          )}

          {activeTab === 'anomalies' && (
            <AnomalyView onRefresh={fetchDashboardStats} />
          )}

          {activeTab === 'calculator' && (
            <CalculatorView />
          )}

          {activeTab === 'ai_assistant' && (
            <AiChatView
              initialPrompt={aiPrompt}
            />
          )}
        </Suspense>
      </main>

      {/* Modals */}
      <AddSupplierModal 
        isOpen={isAddSupplierOpen} 
        onClose={() => setIsAddSupplierOpen(false)}
        onCreated={handleAssetsCreated}
      />

      <AddShipmentModal 
        isOpen={isAddShipmentOpen} 
        onClose={() => setIsAddShipmentOpen(false)}
        onCreated={handleAssetsCreated}
      />

      <AddFacilityModal 
        isOpen={isAddFacilityOpen} 
        onClose={() => setIsAddFacilityOpen(false)}
        onCreated={handleAssetsCreated}
      />

      {isAddTargetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form onSubmit={handleCreateTarget} className="w-full max-w-xl space-y-4 rounded-2xl border border-slate-700 bg-slate-900 p-6">
            <div>
              <h2 className="text-lg font-bold text-white">Create Emission Reduction Target</h2>
              <p className="mt-1 text-xs text-slate-400">Target values are calculated from the baseline and reduction percentage.</p>
            </div>
            <label className="block text-xs text-slate-300">
              Title
              <input required value={targetForm.title} onChange={event => setTargetForm({ ...targetForm, title: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-white" />
            </label>
            <label className="block text-xs text-slate-300">
              Scope
              <select value={targetForm.scope_target} onChange={event => setTargetForm({ ...targetForm, scope_target: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-white">
                <option>Scope 1 &amp; 2</option>
                <option>Scope 3</option>
                <option>Overall Scope 1, 2 &amp; 3</option>
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              {[
                ['baseline_year', 'Baseline year', 'number'],
                ['baseline_value_tco2e', 'Baseline (tCO2e)', 'number'],
                ['current_value_tco2e', 'Current (tCO2e)', 'number'],
                ['target_year', 'Target year', 'number'],
                ['target_reduction_pct', 'Reduction (%)', 'number']
              ].map(([key, label, type]) => (
                <label key={key} className="text-xs text-slate-300">
                  {label}
                  <input type={type} min="0" step={key.includes('value') ? '0.01' : '1'} value={targetForm[key]} onChange={event => setTargetForm({ ...targetForm, [key]: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-white" />
                </label>
              ))}
            </div>
            <label className="block text-xs text-slate-300">
              Strategy
              <textarea required value={targetForm.key_strategy} onChange={event => setTargetForm({ ...targetForm, key_strategy: event.target.value })} rows="2" className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-white" />
            </label>
            {targetError && <p role="alert" className="text-xs text-rose-300">{targetError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setIsAddTargetOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300">Cancel</button>
              <button type="submit" disabled={savingTarget} className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{savingTarget ? 'Saving...' : 'Save target'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-white/5 bg-[#15171e] py-5 lg:ml-56">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-3">
          <div className="flex items-center space-x-2">
            <Leaf className="w-4 h-4 text-emerald-500" />
            <span className="font-semibold text-slate-400">Carbon Footprint & Supply Chain Tracker</span>
            <span>— MySQL-backed Sustainability Demo</span>
          </div>

          <div className="flex items-center space-x-4">
            <span className="flex items-center space-x-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Scope 1-3 and freight tracking</span>
            </span>
            <span>•</span>
            <span>Reduction target tracking</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
