import React, { useState, useEffect } from 'react';
import { 
  Truck, 
  Users, 
  Box, 
  Factory, 
  Plus, 
  Search, 
  Zap,
  Leaf,
  CheckCircle2,
  XCircle
} from 'lucide-react';

export default function SupplyChainView({ onOpenAddSupplier, onOpenAddShipment, onOpenAddFacility, refreshToken }) {
  const [activeSubTab, setActiveSubTab] = useState('suppliers');
  
  const [suppliers, setSuppliers] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [shipments, setShipments] = useState([]);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    const endpoints = ['/api/suppliers', '/api/materials', '/api/facilities', '/api/shipments'];
    Promise.all(endpoints.map(async endpoint => {
      const response = await fetch(endpoint);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `Supply chain request failed (${response.status})`);
      }
      if (!Array.isArray(data)) {
        throw new Error('A supply chain API returned an invalid list.');
      }
      return data;
    }))
      .then(([sups, mats, facs, ships]) => {
        if (active) {
          setSuppliers(sups);
          setMaterials(mats);
          setFacilities(facs);
          setShipments(ships);
          setLoadError('');
        }
      })
      .catch(error => {
        if (active) {
          console.error("Error loading supply chain data:", error);
          setLoadError(error.message);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshToken]);

  // Filtered suppliers
  const filteredSuppliers = suppliers.filter(s => {
    const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          s.country.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          s.code.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTier = tierFilter === 'ALL' || s.tier.toString() === tierFilter;
    return matchesSearch && matchesTier;
  });

  const getRatingBadge = (rating) => {
    switch (rating) {
      case 'A+':
      case 'A':
      case 'A-':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
      case 'B':
      case 'B+':
      case 'B-':
        return 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40';
      case 'C':
      case 'C+':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
      default:
        return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
    }
  };

  return (
    <div className="space-y-6 pb-12">
      
      {/* Sub-navigation & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-slate-900 border border-slate-800">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Supply Chain Asset Directory</h1>
          <p className="text-xs text-slate-400 mt-1">
            Manage global vendors, materials, processing facilities, and freight logistics legs.
          </p>
        </div>

        {/* Action Button based on sub-tab */}
        <div className="flex items-center space-x-2">
          {activeSubTab === 'suppliers' && (
            <button
              onClick={onOpenAddSupplier}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add Supplier</span>
            </button>
          )}
          {activeSubTab === 'facilities' && (
            <button
              onClick={onOpenAddFacility}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-lg shadow-teal-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add Facility</span>
            </button>
          )}
          {activeSubTab === 'shipments' && (
            <button
              onClick={onOpenAddShipment}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shadow-lg shadow-cyan-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Log Shipment</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-tabs pills */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveSubTab('suppliers')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeSubTab === 'suppliers' 
              ? 'bg-slate-800 text-emerald-400 border border-emerald-500/40 shadow-sm' 
              : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Suppliers ({suppliers.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('materials')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeSubTab === 'materials' 
              ? 'bg-slate-800 text-emerald-400 border border-emerald-500/40 shadow-sm' 
              : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
          }`}
        >
          <Box className="w-4 h-4" />
          <span>Materials & Factors ({materials.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('facilities')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeSubTab === 'facilities' 
              ? 'bg-slate-800 text-emerald-400 border border-emerald-500/40 shadow-sm' 
              : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
          }`}
        >
          <Factory className="w-4 h-4" />
          <span>Factories & Facilities ({facilities.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('shipments')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeSubTab === 'shipments' 
              ? 'bg-slate-800 text-emerald-400 border border-emerald-500/40 shadow-sm' 
              : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
          }`}
        >
          <Truck className="w-4 h-4" />
          <span>Logistics & Shipments ({shipments.length})</span>
        </button>
      </div>

      {loading && <p role="status" className="py-6 text-center text-sm text-slate-400">Loading supply chain records…</p>}
      {loadError && (
        <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-4 text-sm text-rose-200">
          Could not load supply chain records: {loadError}
          <button onClick={loadAllData} className="ml-3 underline">Retry</button>
        </div>
      )}

      {/* 1. SUPPLIERS VIEW */}
      {!loading && !loadError && activeSubTab === 'suppliers' && (
        <div className="space-y-4">
          
          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row gap-3 justify-between items-center bg-slate-900/60 p-3 rounded-xl border border-slate-800">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
              <input
                type="text"
                placeholder="Search suppliers by name, code, country..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-xs rounded-lg pl-9 pr-4 py-2 text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center space-x-2 w-full sm:w-auto">
              <span className="text-xs text-slate-400">Tier:</span>
              <select
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value)}
                className="bg-slate-800 border border-slate-700 text-xs text-white rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500"
              >
                <option value="ALL">All Tiers</option>
                <option value="1">Tier 1 (Direct)</option>
                <option value="2">Tier 2 (Sub-tier)</option>
                <option value="3">Tier 3 (Raw Minerals)</option>
              </select>
            </div>
          </div>

          {/* Suppliers Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/80 shadow-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-800/60 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-3.5 px-4 font-bold">Supplier Details</th>
                  <th className="py-3.5 px-3 font-bold">Tier & Category</th>
                  <th className="py-3.5 px-3 font-bold">ESG Score</th>
                  <th className="py-3.5 px-3 font-bold">Carbon Rating</th>
                  <th className="py-3.5 px-3 font-bold">Renewable Power</th>
                  <th className="py-3.5 px-3 font-bold">Recorded Certification</th>
                  <th className="py-3.5 px-4 font-bold text-right">Annual tCO2e</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredSuppliers.length === 0 ? (
                  <tr><td colSpan="7" className="py-8 text-center text-slate-400">No suppliers match the current filters.</td></tr>
                ) : filteredSuppliers.map((sup) => (
                  <tr key={sup.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-white text-sm">{sup.name}</div>
                      <div className="text-[11px] text-slate-400">{sup.code} • {sup.city}, {sup.country}</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                        Tier {sup.tier}
                      </span>
                      <div className="text-[11px] text-slate-400 mt-0.5">{sup.category}</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-extrabold text-white text-sm">{sup.esg_score}/100</div>
                      <div className="w-16 bg-slate-800 h-1.5 rounded-full mt-1 overflow-hidden">
                        <div 
                          className={`h-full rounded-full ${sup.esg_score > 80 ? 'bg-emerald-500' : sup.esg_score > 60 ? 'bg-cyan-500' : 'bg-rose-500'}`} 
                          style={{ width: `${sup.esg_score}%` }} 
                        />
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className={`px-2.5 py-1 rounded-md text-xs font-black border ${getRatingBadge(sup.carbon_rating)}`}>
                        {sup.carbon_rating}
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-semibold text-emerald-400">{sup.renewable_energy_pct}%</div>
                      <div className="text-[10px] text-slate-500">Green grid/PPA</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center space-x-1.5">
                        {sup.iso_14001_certified ? (
                          <span className="flex items-center space-x-1 text-emerald-400 text-[11px] font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Reported ISO 14001</span>
                          </span>
                        ) : (
                          <span className="flex items-center space-x-1 text-amber-400 text-[11px] font-medium">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>No ISO Cert</span>
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">Recorded audit date: {sup.last_audit_date}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="font-black text-white text-sm">{sup.annual_emissions_tco2e}</div>
                      <div className="text-[10px] text-slate-500">Scope 3 upstream</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. MATERIALS VIEW */}
      {!loading && !loadError && activeSubTab === 'materials' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-white text-sm">Cradle-to-Gate Material Emission Factor Database</h3>
              <p className="text-xs text-slate-400">Embodied carbon benchmarks for primary materials vs low-carbon substitutes</p>
            </div>
            <span className="text-xs font-semibold px-2 py-1 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
              Synthetic demo factors
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {materials.length === 0 && <p className="col-span-full py-8 text-center text-sm text-slate-400">No material records are available.</p>}
            {materials.map((m) => (
              <div 
                key={m.id} 
                className={`p-5 rounded-2xl border transition ${
                  m.is_greener_alternative 
                    ? 'bg-emerald-950/20 border-emerald-500/40' 
                    : 'bg-slate-900/80 border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {m.category}
                    </span>
                    <h4 className="font-extrabold text-white text-base mt-0.5">{m.name}</h4>
                    <p className="text-xs text-slate-400 mt-1">{m.notes}</p>
                  </div>
                  {m.is_greener_alternative ? (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center space-x-1">
                      <Leaf className="w-3 h-3" />
                      <span>Greener Alternative</span>
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-400 border border-slate-700">
                      Baseline Material
                    </span>
                  )}
                </div>

                <div className="mt-4 pt-4 border-t border-slate-800/80 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-slate-500 block">Carbon Intensity:</span>
                    <span className={`text-xl font-black ${m.is_greener_alternative ? 'text-emerald-400' : 'text-white'}`}>
                      {m.emission_factor_kg_co2e_per_kg} <span className="text-xs font-normal text-slate-400">kg CO2e / kg</span>
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-xs text-slate-500 block">Recycled Content:</span>
                    <span className="text-sm font-bold text-white">{m.recycled_content_pct}%</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. FACILITIES VIEW */}
      {!loading && !loadError && activeSubTab === 'facilities' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {facilities.length === 0 && <p className="col-span-full py-8 text-center text-sm text-slate-400">No facility records are available.</p>}
          {facilities.map((fac) => {
            const totalFacEmissions = Math.round((fac.scope1_annual_tco2e + fac.scope2_annual_tco2e) * 10) / 10;
            return (
              <div key={fac.id} className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {fac.facility_type} • {fac.city}, {fac.country}
                    </span>
                    <h3 className="font-extrabold text-white text-base mt-0.5">{fac.name}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Manager: {fac.manager_name}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-slate-500 block">Annual Total:</span>
                    <span className="text-xl font-black text-white">{totalFacEmissions} tCO2e</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs">
                  <div>
                    <span className="text-slate-500 block">Scope 1 Direct (Gas):</span>
                    <span className="font-bold text-teal-400 text-sm">{fac.scope1_annual_tco2e} tCO2e</span>
                    <span className="text-[10px] text-slate-500 block mt-0.5">{fac.monthly_natural_gas_m3?.toLocaleString()} m3/mo</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Scope 2 (Electricity):</span>
                    <span className="font-bold text-cyan-400 text-sm">{fac.scope2_annual_tco2e} tCO2e</span>
                    <span className="text-[10px] text-slate-500 block mt-0.5">{fac.monthly_electricity_kwh?.toLocaleString()} kWh/mo</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-slate-400 flex items-center space-x-1">
                    <Zap className="w-3.5 h-3.5 text-amber-400" />
                    <span>Onsite Solar: {fac.onsite_solar_kwh?.toLocaleString()} kWh</span>
                  </span>
                  <span className="text-slate-400">Grid EF: {fac.grid_emission_factor_kg_kwh} kg/kWh</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. SHIPMENTS VIEW */}
      {!loading && !loadError && activeSubTab === 'shipments' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/80 shadow-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-800/60 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3.5 px-4 font-bold">Tracking / Carrier</th>
                <th className="py-3.5 px-3 font-bold">Corridor (Origin → Dest)</th>
                <th className="py-3.5 px-3 font-bold">Mode</th>
                <th className="py-3.5 px-3 font-bold">Weight & Distance</th>
                <th className="py-3.5 px-3 font-bold">Status</th>
                <th className="py-3.5 px-4 font-bold text-right">Emissions (tCO2e)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {shipments.length === 0 ? (
                <tr><td colSpan="6" className="py-8 text-center text-slate-400">No shipment records are available.</td></tr>
              ) : shipments.map((sh) => {
                const isAir = sh.transport_mode === 'Air Freight';
                return (
                  <tr key={sh.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-white text-sm">{sh.tracking_number}</div>
                      <div className="text-[11px] text-slate-400">{sh.carrier_name}</div>
                    </td>
                    <td className="py-3.5 px-3 font-medium text-slate-200">
                      {sh.origin_city}, {sh.origin_country} → {sh.dest_city}, {sh.dest_country}
                    </td>
                    <td className="py-3.5 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                        isAir ? 'bg-red-500/20 text-red-300 border-red-500/40' : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}>
                        {sh.transport_mode}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-slate-300">
                      <div>{sh.weight_tonnes} Tonnes</div>
                      <div className="text-[10px] text-slate-500">{sh.distance_km?.toLocaleString()} km</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        sh.status === 'Delivered' 
                          ? 'bg-emerald-500/10 text-emerald-400' 
                          : 'bg-cyan-500/10 text-cyan-400'
                      }`}>
                        {sh.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <span className={`font-black text-sm ${isAir ? 'text-red-400' : 'text-white'}`}>
                        {sh.total_emissions_tco2e} tCO2e
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

    </div>
  );
}
