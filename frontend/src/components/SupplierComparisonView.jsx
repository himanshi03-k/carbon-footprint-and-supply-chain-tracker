import React, { useState, useEffect } from 'react';
import { 
  GitCompare, 
  CheckCircle2, 
  XCircle, 
  Sparkles, 
  ArrowRight
} from 'lucide-react';
import { 
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, 
  ResponsiveContainer, Legend, Tooltip 
} from 'recharts';

export default function SupplierComparisonView({ onAskAi }) {
  const [allSuppliers, setAllSuppliers] = useState([]);
  const [selectedIds, setSelectedIds] = useState([1, 3]); // Nordic Green vs ShenZhen Microchips default
  const [comparisonData, setComparisonData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [supplierError, setSupplierError] = useState('');
  const [comparisonError, setComparisonError] = useState('');

  // Fetch all suppliers for selection
  useEffect(() => {
    const fetchSuppliers = async () => {
      try {
        const response = await fetch('/api/suppliers');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || `Supplier request failed (${response.status})`);
        if (!Array.isArray(data)) throw new Error('The supplier API returned an invalid list.');
        setAllSuppliers(data);
        setSupplierError('');
      } catch (error) {
        console.error("Error fetching suppliers:", error);
        setSupplierError(error.message);
      }
    };
    fetchSuppliers();
  }, []);

  // Fetch comparison data when selectedIds changes
  useEffect(() => {
    if (selectedIds.length === 0) return;
    const idsParam = selectedIds.join(',');
    fetch(`/api/suppliers/compare?ids=${idsParam}`)
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || `Comparison request failed (${response.status})`);
        if (!Array.isArray(data.suppliers) || !Array.isArray(data.radar_data)) {
          throw new Error('The supplier comparison API returned an invalid response.');
        }
        setComparisonData(data);
      })
      .catch(err => {
        console.error("Error fetching comparison data:", err);
        setComparisonError(err.message);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [selectedIds]);

  const toggleSelectSupplier = (id) => {
    setLoading(true);
    setComparisonError('');
    if (selectedIds.includes(id)) {
      if (selectedIds.length > 1) {
        setSelectedIds(selectedIds.filter(x => x !== id));
      }
    } else {
      if (selectedIds.length < 3) {
        setSelectedIds([...selectedIds, id]);
      } else {
        // Replace oldest
        setSelectedIds([selectedIds[1], selectedIds[2], id]);
      }
    }
  };

  const sups = comparisonData?.suppliers || [];
  const radarData = comparisonData?.radar_data || [];

  const RADAR_COLORS = ['#10b981', '#06b6d4', '#f59e0b'];

  return (
    <div className="space-y-6 pb-12">
      
      {/* Header */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800">
        <div className="flex items-center space-x-2 text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-1">
          <GitCompare className="w-3.5 h-3.5" />
          <span>Multi-Criteria Vendor ESG Benchmarking</span>
        </div>
        <h1 className="text-2xl font-extrabold text-white">Supplier Sustainability Comparison</h1>
        <p className="text-xs text-slate-400 mt-1">
          Compare recorded supplier metrics. Certification and disclosure fields are database flags, not independently verified evidence.
        </p>

        {/* Supplier Selector Pills */}
        <div className="mt-4 pt-4 border-t border-slate-800">
          <p className="text-xs font-semibold text-slate-300 mb-2">Select up to 3 suppliers to compare:</p>
          <div className="flex flex-wrap gap-2">
            {allSuppliers.map((s) => {
              const isSelected = selectedIds.includes(s.id);
              return (
                <button
                  key={s.id}
                  onClick={() => toggleSelectSupplier(s.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition border flex items-center space-x-2 ${
                    isSelected
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-sm'
                      : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:text-white'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${isSelected ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                  <span>{s.name}</span>
                  <span className="text-[10px] text-slate-500">({s.carbon_rating})</span>
                </button>
              );
            })}
            {allSuppliers.length === 0 && !supplierError && (
              <p className="text-xs text-slate-400">No supplier records are available.</p>
            )}
          </div>
        </div>
      </div>

      {supplierError && (
        <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-4 py-2 text-xs text-rose-200">
          Could not load suppliers: {supplierError}
        </p>
      )}
      {comparisonError && (
        <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-4 py-2 text-xs text-rose-200">
          Could not load the supplier comparison: {comparisonError}
        </p>
      )}
      {loading && <p role="status" className="py-2 text-center text-sm text-slate-400">Loading supplier comparison…</p>}
      {!loading && !comparisonError && sups.length === 0 && (
        <p className="py-2 text-center text-sm text-slate-400">Select suppliers with recorded data to compare.</p>
      )}

      {/* Main Comparison Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Radar Chart (1 Column) */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-white">Multi-Dimensional ESG Radar</h2>
            <p className="text-xs text-slate-400 mt-0.5">5-axis comparative sustainability matrix</p>
          </div>

          <div className="h-72 my-2">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="75%" data={radarData}>
                <PolarGrid stroke="#334155" />
                <PolarAngleAxis dataKey="metric" stroke="#94a3b8" fontSize={10} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#475569" fontSize={9} />
                
                {sups.map((s, idx) => (
                  <Radar
                    key={s.id}
                    name={s.name}
                    dataKey={s.name}
                    stroke={RADAR_COLORS[idx % RADAR_COLORS.length]}
                    fill={RADAR_COLORS[idx % RADAR_COLORS.length]}
                    fillOpacity={0.3}
                  />
                ))}
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '11px' }}
                />
                <Legend 
                  wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-[11px] text-slate-400">
            Higher values indicate lower emissions intensity and greater renewable adoption.
          </div>
        </div>

        {/* Detailed Side-by-Side Table (2 Columns) */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-base font-bold text-white">Side-by-Side ESG Metric Comparison</h2>
              <span className="text-xs text-emerald-400 font-semibold">
                {sups.length} Suppliers Active
              </span>
            </div>

            <div className="overflow-x-auto mt-4">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-[11px]">
                    <th className="py-2.5 px-3">Metric / Indicator</th>
                    {sups.map((s, idx) => (
                      <th key={s.id} className="py-2.5 px-3 font-bold" style={{ color: RADAR_COLORS[idx] }}>
                        {s.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  
                  <tr>
                    <td className="py-2.5 px-3 text-slate-400 font-medium">Country / Origin</td>
                    {sups.map(s => (
                      <td key={s.id} className="py-2.5 px-3 font-semibold text-white">
                        {s.country}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-2.5 px-3 text-slate-400 font-medium">Supply Chain Tier</td>
                    {sups.map(s => (
                      <td key={s.id} className="py-2.5 px-3 text-slate-200">
                        Tier {s.tier} ({s.category})
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-2.5 px-3 text-slate-400 font-medium">Carbon Rating</td>
                    {sups.map(s => (
                      <td key={s.id} className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded text-xs font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          {s.carbon_rating}
                        </span>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-2.5 px-3 text-slate-400 font-medium">Overall ESG Score</td>
                    {sups.map(s => (
                      <td key={s.id} className="py-2.5 px-3 font-extrabold text-white text-sm">
                        {s.esg_score} / 100
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-2.5 px-3 text-slate-400 font-medium">Renewable Energy %</td>
                    {sups.map(s => (
                      <td key={s.id} className="py-2.5 px-3 font-bold text-emerald-400">
                        {s.renewable_energy_pct}%
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-2.5 px-3 text-slate-400 font-medium">ISO 14001 Flag (Recorded)</td>
                    {sups.map(s => (
                      <td key={s.id} className="py-2.5 px-3">
                        {s.iso_14001_certified ? (
                          <span className="flex items-center space-x-1 text-emerald-400 font-semibold">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Reported</span>
                          </span>
                        ) : (
                          <span className="flex items-center space-x-1 text-rose-400 font-semibold">
                            <XCircle className="w-4 h-4" />
                            <span>Not Reported</span>
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-2.5 px-3 text-slate-400 font-medium">Annual Footprint</td>
                    {sups.map(s => (
                      <td key={s.id} className="py-2.5 px-3 font-black text-white">
                        {s.annual_emissions_tco2e} tCO2e
                      </td>
                    ))}
                  </tr>

                </tbody>
              </table>
            </div>
          </div>

          {/* AI Recommendation Box */}
          <div className="mt-5 p-4 rounded-xl bg-gradient-to-r from-emerald-950/40 via-slate-900 to-teal-950/30 border border-emerald-500/30">
            <div className="flex items-start space-x-3">
              <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 mt-0.5">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-white">Recorded Supplier Metrics:</p>
                <p className="text-xs text-slate-300">
                  {sups[0]?.name} has a recorded ESG score of {sups[0]?.esg_score}/100, carbon rating {sups[0]?.carbon_rating}, and renewable-energy share of {sups[0]?.renewable_energy_pct}%. Validate these records and assess cost, capacity, and boundaries before procurement decisions.
                </p>
                <button
                  onClick={() => onAskAi && onAskAi(`Compare ${sups.map(s=>s.name).join(' vs ')} in detail`)}
                  className="text-xs font-bold text-emerald-400 hover:text-emerald-300 inline-flex items-center space-x-1 pt-1"
                >
                  <span>Ask AI for Contract Optimization Details</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
