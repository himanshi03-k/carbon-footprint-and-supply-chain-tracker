import React, { useState, useEffect } from 'react';
import { 
  Layers, 
  MapPin, 
  Truck, 
  Clock, 
  Sparkles, 
  ChevronDown
} from 'lucide-react';
import GlobalMap from './GlobalMap';

export default function ProductLifecycleView({ onOpenAiWithPrompt }) {
  const [products, setProducts] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState(null);
  const [lifecycleData, setLifecycleData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [originalMaterialId, setOriginalMaterialId] = useState('');
  const [alternativeMaterialId, setAlternativeMaterialId] = useState('');
  const [materialMassKg, setMaterialMassKg] = useState('');
  const [simulation, setSimulation] = useState(null);
  const [simulationError, setSimulationError] = useState('');
  const [simulating, setSimulating] = useState(false);

  // Fetch product list
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await fetch('/api/products');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || `Product request failed (${response.status})`);
        if (!Array.isArray(data)) throw new Error('The product API returned an invalid list.');
        setProducts(data);
        if (data.length > 0) {
          setSelectedProductId(data[0].id);
        } else {
          setLoading(false);
        }
        setLoadError('');
      } catch (error) {
        console.error("Error loading products:", error);
        setLoadError(error.message);
        setLoading(false);
      }
    };
    fetchProducts();
  }, []);

  useEffect(() => {
    fetch('/api/materials')
      .then(res => {
        if (!res.ok) throw new Error(`Materials request failed (${res.status})`);
        return res.json();
      })
      .then(data => {
        if (!Array.isArray(data)) throw new Error('The material API returned an invalid list.');
        setMaterials(data);
      })
      .catch(err => {
        console.error("Error loading materials:", err);
        setLoadError(err.message);
      });
  }, []);

  // Fetch selected product lifecycle stages
  useEffect(() => {
    if (!selectedProductId) return;
    fetch(`/api/products/${selectedProductId}/lifecycle`)
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || `Lifecycle request failed (${response.status})`);
        setLifecycleData(data);
        setLoadError('');
        setLoading(false);
      })
      .catch(err => {
        console.error("Error loading lifecycle stages:", err);
        setLoadError(err.message);
        setLoading(false);
      });
  }, [selectedProductId]);

  if (!products.length && loading) {
    return (
      <div role="status" className="flex items-center justify-center h-80 gap-3 text-sm text-slate-400">
        <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        Loading product records…
      </div>
    );
  }

  if (!products.length) {
    return (
      <div role={loadError ? 'alert' : 'status'} className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-300">
        {loadError ? `Product records could not be loaded: ${loadError}` : 'No product records are available.'}
      </div>
    );
  }

  const selectedProduct = products.find(p => p.id === selectedProductId) || {};
  const stages = lifecycleData?.stages || [];
  const baselineFootprint = Number(selectedProduct.total_footprint_kg_co2e_per_unit) || 0;
  const displayedOriginalMaterialId = originalMaterialId || String(materials[0]?.id || '');
  const displayedAlternativeMaterialId = alternativeMaterialId || String(materials[1]?.id || '');

  const simulateMaterialSubstitution = async () => {
    setSimulationError('');
    setSimulation(null);
    setSimulating(true);
    try {
      const response = await fetch('/api/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'material_substitution',
          original_material_id: Number(displayedOriginalMaterialId),
          alternative_material_id: Number(displayedAlternativeMaterialId),
          weight_kg: Number(materialMassKg),
          production_volume: Number(selectedProduct.annual_production_volume)
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Calculation failed (${response.status})`);
      setSimulation(result);
    } catch (err) {
      setSimulationError(err.message);
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      
      {/* Header and Product Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-slate-900 border border-slate-800">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-1">
            <Layers className="w-3.5 h-3.5" />
            <span>Product Lifecycle Carbon Records</span>
          </div>
          <h1 className="text-2xl font-extrabold text-white">Supply Chain Traceability & Footprint</h1>
          <p className="text-xs text-slate-400 mt-1">
            Review recorded lifecycle stages, supplier/facility links, and transport data for each product.
          </p>
        </div>

        {/* Product Dropdown Selector */}
        <div className="flex items-center space-x-3">
          <div className="relative min-w-[240px]">
            <select
              value={selectedProductId || ''}
              onChange={(e) => {
                setLoading(true);
                setLifecycleData(null);
                setSelectedProductId(Number(e.target.value));
              }}
              className="w-full bg-slate-800 border border-slate-700 text-white text-xs font-semibold rounded-xl px-4 py-2.5 appearance-none focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              {products.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Product Summary Header Card */}
      {loadError && <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-4 py-2 text-xs text-rose-200">{loadError}</p>}
      {selectedProduct && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          
          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
            <p className="text-xs text-slate-400">Current Unit Carbon Footprint</p>
            <div className="flex items-baseline space-x-1.5 mt-1">
              <span className="text-2xl font-black text-white">{selectedProduct.total_footprint_kg_co2e_per_unit ?? '—'}</span>
              <span className="text-xs text-slate-400 font-medium">kg CO2e / unit</span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
            <p className="text-xs text-slate-400">Target Benchmark Footprint</p>
            <div className="flex items-baseline space-x-1.5 mt-1">
              <span className="text-2xl font-black text-emerald-400">{selectedProduct.target_footprint_kg_co2e_per_unit ?? '—'}</span>
              <span className="text-xs text-slate-400 font-medium">kg CO2e / unit</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Recorded product target</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
            <p className="text-xs text-slate-400">Annual Production Volume</p>
            <div className="flex items-baseline space-x-1.5 mt-1">
              <span className="text-2xl font-black text-white">
                {selectedProduct.annual_production_volume?.toLocaleString()}
              </span>
              <span className="text-xs text-slate-400 font-medium">units / yr</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Unit Weight: {selectedProduct.unit_weight_kg} kg</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
            <p className="text-xs text-slate-400">Recorded Lifecycle Stages</p>
            <div className="flex items-baseline space-x-1.5 mt-1">
              <span className="text-2xl font-black text-cyan-400">{stages.length}</span>
              <span className="text-xs text-slate-400 font-medium">Global Stages</span>
            </div>
            <p className="text-[11px] text-slate-500">Stages with recorded data</p>
          </div>

        </div>
      )}

      {/* Material Innovation Simulator Banner (Interactive Feature) */}
      {(
        <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950/40 via-slate-900 to-teal-950/30 border border-emerald-500/30 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">
                Material Substitution Scenario
              </p>
              <p className="text-xs text-slate-400">
                Compare registered material emission factors for this product's annual production volume.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <select
              value={displayedOriginalMaterialId}
              onChange={event => setOriginalMaterialId(event.target.value)}
              aria-label="Original material"
              className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-2 py-2"
            >
              {materials.map(material => <option key={material.id} value={material.id}>{material.name}</option>)}
            </select>
            <select
              value={displayedAlternativeMaterialId}
              onChange={event => setAlternativeMaterialId(event.target.value)}
              aria-label="Alternative material"
              className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-2 py-2"
            >
              {materials.map(material => <option key={material.id} value={material.id}>{material.name}</option>)}
            </select>
            <label className="flex items-center gap-1 text-xs text-slate-400">
              kg/unit
              <input
                type="number"
                min="0.001"
                step="0.001"
                value={materialMassKg}
                onChange={event => setMaterialMassKg(event.target.value)}
                className="w-20 bg-slate-800 border border-slate-700 text-white rounded-lg px-2 py-2"
              />
            </label>
            <button
              onClick={simulateMaterialSubstitution}
              disabled={simulating || materials.length < 2 || !materialMassKg || !selectedProduct.annual_production_volume}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white transition"
            >
              {simulating ? 'Calculating...' : 'Calculate scenario'}
            </button>
            <button
              onClick={() => onOpenAiWithPrompt && onOpenAiWithPrompt(`How can we reduce emissions for ${selectedProduct.name || 'this product'}?`)}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs font-semibold border border-emerald-500/30 transition"
            >
              Ask AI
            </button>
          </div>
          {(simulation || simulationError) && (
            <div className="basis-full text-xs text-slate-300">
              {simulation && (
                <span>
                  {simulation.reduction_tco2e >= 0 ? 'Estimated annual reduction' : 'Estimated annual increase'}: {Math.abs(simulation.reduction_tco2e)} tCO2e ({Math.abs(simulation.reduction_pct)}%). Factors and records are illustrative demo data.
                </span>
              )}
              {simulationError && <span className="text-rose-300">{simulationError}</span>}
            </div>
          )}
        </div>
      )}

      {/* Global Interactive Supply Chain Map */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">Supply Chain Trajectory</h2>
            <p className="text-xs text-slate-400">Recorded lifecycle locations and transport stages</p>
          </div>
          <span className="text-xs text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-1 rounded border border-emerald-500/20">
            Interactive Leaflet Map
          </span>
        </div>

        <GlobalMap stages={stages} />
      </div>

      {/* Stage-by-Stage Detailed Timeline Cards */}
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-white">Recorded Lifecycle Stage Breakdown</h2>
          <p className="text-xs text-slate-400">Granular carbon emission attribution per lifecycle phase</p>
        </div>

        <div className="space-y-3">
          {stages.map((stage) => {
            const isHighEmissions = stage.stage_emissions_kg_co2e > 10;
            return (
              <div 
                key={stage.id} 
                className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-slate-700 transition relative group"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  
                  {/* Left: Stage info */}
                  <div className="flex items-start space-x-4">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center font-bold text-emerald-400 text-sm flex-shrink-0">
                      {stage.stage_order}
                    </div>
                    <div>
                      <div className="flex items-center space-x-2">
                        <h3 className="font-bold text-white text-base">{stage.stage_name}</h3>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                          {stage.scope_category}
                        </span>
                        {isHighEmissions && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            High Carbon Intensity
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-emerald-400 mt-0.5">
                        {stage.facility_or_supplier_name}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">{stage.description}</p>
                    </div>
                  </div>

                  {/* Middle: Location & Transport */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs lg:border-l lg:border-slate-800 lg:pl-6">
                    <div>
                      <span className="text-slate-500 block">Location:</span>
                      <span className="font-semibold text-slate-200 flex items-center space-x-1 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span>{stage.location}</span>
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-500 block">Transport to Next:</span>
                      <span className="font-semibold text-slate-200 flex items-center space-x-1 mt-0.5">
                        <Truck className="w-3.5 h-3.5 text-cyan-400" />
                        <span>{stage.transport_mode_to_next} ({stage.distance_to_next_km?.toLocaleString()} km)</span>
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-500 block">Lead Time:</span>
                      <span className="font-semibold text-slate-200 flex items-center space-x-1 mt-0.5">
                        <Clock className="w-3.5 h-3.5 text-amber-400" />
                        <span>{stage.duration_days} Days</span>
                      </span>
                    </div>
                  </div>

                  {/* Right: Emissions Footprint */}
                  <div className="text-right lg:border-l lg:border-slate-800 lg:pl-6 min-w-[140px]">
                    <span className="text-xs text-slate-500 block">Stage Carbon:</span>
                    <span className="text-xl font-black text-white mt-0.5 block">
                      {stage.stage_emissions_kg_co2e} <span className="text-xs font-normal text-slate-400">kg CO2e</span>
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {baselineFootprint > 0
                        ? `${Math.round((stage.stage_emissions_kg_co2e / baselineFootprint) * 100)}% of product`
                        : 'Product footprint unavailable'}
                    </span>
                  </div>

                </div>
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
}
