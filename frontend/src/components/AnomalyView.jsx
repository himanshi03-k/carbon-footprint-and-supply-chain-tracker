import React, { useState, useEffect } from 'react';
import { 
  AlertTriangle, 
  RefreshCw
} from 'lucide-react';

export default function AnomalyView({ onRefresh }) {
  const [anomalies, setAnomalies] = useState([]);
  const [filterSeverity, setFilterSeverity] = useState('ALL');
  const [scanning, setScanning] = useState(false);
  const [loading, setLoading] = useState(true);
  const [scanResult, setScanResult] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [updatingAlertId, setUpdatingAlertId] = useState(null);

  const fetchAnomalies = async () => {
    try {
      const [alertsResponse, summaryResponse] = await Promise.all([
        fetch('/api/anomalies'),
        fetch('/api/anomalies/summary')
      ]);
      const [alerts, summaryData] = await Promise.all([
        alertsResponse.json(),
        summaryResponse.json()
      ]);
      if (!alertsResponse.ok || !summaryResponse.ok) {
        throw new Error(alerts.error || summaryData.error || 'Unable to load anomaly data.');
      }
      if (!Array.isArray(alerts)) {
        throw new Error('The anomaly API returned an invalid alert list.');
      }
      setAnomalies(alerts);
      setSummary(summaryData);
      setLoadError('');
    } catch (error) {
      console.error("Error loading anomalies:", error);
      setLoadError(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/anomalies'),
      fetch('/api/anomalies/summary')
    ])
      .then(async ([alertsResponse, summaryResponse]) => {
        const [alerts, summaryData] = await Promise.all([
          alertsResponse.json(),
          summaryResponse.json()
        ]);
        if (!alertsResponse.ok || !summaryResponse.ok) {
          throw new Error(alerts.error || summaryData.error || 'Unable to load anomaly data.');
        }
        if (!Array.isArray(alerts)) {
          throw new Error('The anomaly API returned an invalid alert list.');
        }
        if (active) {
          setAnomalies(alerts);
          setSummary(summaryData);
          setLoadError('');
        }
      })
      .catch(error => {
        if (active) {
          console.error("Error loading anomalies:", error);
          setLoadError(error.message);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRunScan = async () => {
    setScanning(true);
    setActionError('');
    try {
      const response = await fetch('/api/anomalies/scan', { method: 'POST' });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || `Anomaly scan failed (${response.status})`);
      }
      setScanResult(result);
      await fetchAnomalies();
      onRefresh?.();
    } catch (error) {
      console.error("Error running anomaly scan:", error);
      setActionError(error.message);
    } finally {
      setScanning(false);
    }
  };

  const handleUpdateStatus = async (id, newStatus) => {
    setUpdatingAlertId(id);
    setActionError('');
    try {
      const response = await fetch(`/api/anomalies/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || `Alert update failed (${response.status})`);
      }
      await fetchAnomalies();
      onRefresh?.();
    } catch (error) {
      console.error("Error updating status:", error);
      setActionError(error.message);
    } finally {
      setUpdatingAlertId(null);
    }
  };

  const filtered = anomalies.filter(a => {
    if (filterSeverity === 'ALL') return true;
    if (filterSeverity === 'OPEN') return a.status === 'Open';
    if (filterSeverity === 'IN_REVIEW') return a.status === 'In Review';
    if (filterSeverity === 'RESOLVED') return a.status === 'Resolved';
    return a.severity === filterSeverity;
  });

  const criticalCount = summary?.critical_issues ?? 0;
  const warningCount = summary?.warnings ?? 0;

  return (
    <div className="space-y-6 pb-12">
      
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-slate-900 border border-slate-800">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-1">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Database-backed Anomaly Checks</span>
          </div>
          <h1 className="text-2xl font-extrabold text-white">Emission Spikes & Data Quality Engine</h1>
          <p className="text-xs text-slate-400 mt-1">
            Rule-based scans flag high-emission freight, selected facility thresholds, and missing supplier or product records. They are not independent audits.
          </p>
        </div>

        <button
          onClick={handleRunScan}
          disabled={scanning}
          className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white text-xs font-bold shadow-lg shadow-emerald-600/20 transition disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
          <span>{scanning ? 'Running checks...' : 'Run Anomaly Checks'}</span>
        </button>
      </div>

      {actionError && <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-4 py-2 text-xs text-rose-200">{actionError}</p>}
      {scanResult && (
        <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-4 py-2 text-xs text-emerald-200">
          Scan complete. Alert-weighted data quality: {scanResult.data_quality_score}/100.
        </p>
      )}

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <p className="text-xs text-slate-400" title={summary?.data_quality_formula}>Alert-weighted Data Quality</p>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-3xl font-black text-emerald-400">{summary?.data_quality_score ?? '—'}</span>
            <span className="text-xs text-slate-400">/ 100</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1 font-medium">Heuristic only; not a compliance certification.</p>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <p className="text-xs text-slate-400">Active Critical Alerts</p>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-3xl font-black text-rose-400">{criticalCount}</span>
            <span className="text-xs text-slate-400">Active</span>
          </div>
          <p className="text-[11px] text-rose-400 mt-1">High carbon freight & power spikes</p>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <p className="text-xs text-slate-400">Active Data Warnings</p>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-3xl font-black text-amber-400">{warningCount}</span>
            <span className="text-xs text-slate-400">Warnings</span>
          </div>
          <p className="text-[11px] text-amber-400 mt-1">Expired audits & missing stages</p>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <p className="text-xs text-slate-400">Estimated Potential Reduction</p>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-3xl font-black text-cyan-400">
              {anomalies.reduce((acc, curr) => acc + (curr.potential_reduction_impact_tco2e || 0), 0).toFixed(0)}
            </span>
            <span className="text-xs text-slate-400">tCO2e</span>
          </div>
          <p className="text-[11px] text-cyan-400 mt-1">Modeled opportunity; not an achieved reduction</p>
        </div>

      </div>

      <p className="text-xs text-slate-400">
        {summary?.total_anomalies ?? anomalies.length} total alerts:
        {' '}{summary?.open_anomalies ?? 0} Open · {summary?.in_review_anomalies ?? 0} In Review · {summary?.resolved_anomalies ?? 0} Resolved.
        {' '}{summary?.data_quality_formula}
      </p>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {[
          { id: 'ALL', label: `All Alerts (${summary?.total_anomalies ?? anomalies.length})` },
          { id: 'Critical', label: `Critical (${anomalies.filter(a => a.severity === 'Critical').length})` },
          { id: 'Warning', label: `Warnings (${anomalies.filter(a => a.severity === 'Warning').length})` },
          { id: 'OPEN', label: `Open (${summary?.open_anomalies ?? 0})` },
          { id: 'IN_REVIEW', label: `In Review (${summary?.in_review_anomalies ?? 0})` },
          { id: 'RESOLVED', label: `Resolved (${summary?.resolved_anomalies ?? 0})` }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setFilterSeverity(tab.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
              filterSeverity === tab.id 
                ? 'bg-slate-800 text-emerald-400 border border-emerald-500/40' 
                : 'text-slate-400 hover:text-white bg-slate-900/50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Anomaly Cards List */}
      <div className="space-y-4">
        {loading ? (
          <p role="status" className="py-8 text-center text-sm text-slate-400">Loading alerts and summary…</p>
        ) : loadError ? (
          <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-4 text-sm text-rose-200">
            Could not load alerts: {loadError}
            <button onClick={fetchAnomalies} className="ml-3 underline">Retry</button>
          </div>
        ) : filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">No alerts match this filter.</p>
        ) : filtered.map((alert) => {
          const isCritical = alert.severity === 'Critical';
          const isWarning = alert.severity === 'Warning';
          const isOpen = alert.status === 'Open';
          const isActive = alert.status !== 'Resolved';

          return (
            <div 
              key={alert.id}
              className={`p-5 rounded-2xl border transition ${
                isCritical && isActive
                  ? 'bg-rose-950/20 border-rose-500/40'
                  : isWarning && isActive
                    ? 'bg-amber-950/20 border-amber-500/40'
                    : 'bg-slate-900/80 border-slate-800'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                
                {/* Left Info */}
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-black border ${
                      isCritical ? 'bg-rose-500/20 text-rose-300 border-rose-500/40' :
                      isWarning ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' :
                      'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                    }`}>
                      {alert.severity}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                      {alert.type}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Entity: <span className="font-semibold text-white">{alert.affected_entity_type} #{alert.affected_entity_id}</span>
                    </span>
                    <span className="text-[11px] text-slate-500">• Detected {alert.detected_at}</span>
                  </div>

                  <h3 className="font-extrabold text-white text-base">{alert.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed max-w-3xl">{alert.description}</p>

                  {alert.recommended_action && (
                    <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 text-xs">
                      <span className="font-bold text-emerald-400 block mb-0.5">Recommended Remediation:</span>
                      <span className="text-slate-300">{alert.recommended_action}</span>
                    </div>
                  )}
                </div>

                {/* Right Action & Impact */}
                <div className="text-right flex flex-col justify-between items-end min-w-[160px] space-y-3">
                  <div>
                    {alert.potential_reduction_impact_tco2e > 0 && (
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 block">Abatement Potential:</span>
                        <span className="text-base font-black text-emerald-400">
                          -{alert.potential_reduction_impact_tco2e} tCO2e
                        </span>
                      </div>
                    )}
                    <div className="mt-1">
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                        isActive ? 'bg-amber-500/10 text-amber-300' : 'bg-emerald-500/10 text-emerald-300'
                      }`}>
                        Status: {alert.status}
                      </span>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center space-x-2">
                    {isOpen ? (
                      <>
                        <button
                          disabled={updatingAlertId === alert.id}
                          onClick={() => handleUpdateStatus(alert.id, 'In Review')}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition disabled:opacity-50"
                        >
                          Review
                        </button>
                        <button
                          disabled={updatingAlertId === alert.id}
                          onClick={() => handleUpdateStatus(alert.id, 'Resolved')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-sm disabled:opacity-50"
                        >
                          Resolve
                        </button>
                      </>
                    ) : (
                      <>
                        {alert.status === 'In Review' && (
                          <button
                            disabled={updatingAlertId === alert.id}
                            onClick={() => handleUpdateStatus(alert.id, 'Resolved')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition disabled:opacity-50"
                          >
                            Resolve
                          </button>
                        )}
                        <button
                          disabled={updatingAlertId === alert.id}
                          onClick={() => handleUpdateStatus(alert.id, 'Open')}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 text-xs transition disabled:opacity-50"
                        >
                          Reopen
                        </button>
                      </>
                    )}
                  </div>
                </div>

              </div>
            </div>
          );
        })}
      </div>

    </div>
  );
}
