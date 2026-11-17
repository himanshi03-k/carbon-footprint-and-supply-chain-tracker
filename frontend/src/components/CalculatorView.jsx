import React, { useEffect, useState } from 'react';
import { 
  Calculator, 
  Truck, 
  Zap, 
  Flame, 
  ArrowRightLeft, 
  Box, 
  TreePine,
  Car
} from 'lucide-react';

export default function CalculatorView() {
  const [activeTab, setActiveTab] = useState('freight');
  const [emissionFactors, setEmissionFactors] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [factorError, setFactorError] = useState('');
  const [calculationError, setCalculationError] = useState('');

  // Freight form
  const [freightWeight, setFreightWeight] = useState(15);
  const [freightDistance, setFreightDistance] = useState(4500);
  const [freightMode, setFreightMode] = useState('Heavy Truck');
  const [freightResult, setFreightResult] = useState(null);

  // Scope 2 form
  const [elecKwh, setElecKwh] = useState(250000);
  const [elecCountry, setElecCountry] = useState('Germany');
  const [elecSolar, setElecSolar] = useState(35000);
  const [elecRenewablePct, setElecRenewablePct] = useState(40);
  const [elecResult, setElecResult] = useState(null);

  // Scope 1 form
  const [gasM3, setGasM3] = useState(8500);
  const [dieselL, setDieselL] = useState(3200);
  const [gasResult, setGasResult] = useState(null);

  // Modal Shift form
  const [shiftWeight, setShiftWeight] = useState(20);
  const [shiftDistance, setShiftDistance] = useState(8500);
  const [currentMode, setCurrentMode] = useState('Air Freight');
  const [targetMode, setTargetMode] = useState('Sea Container');
  const [shiftResult, setShiftResult] = useState(null);

  // Material Substitution form
  const [matWeight, setMatWeight] = useState(2.5);
  const [originalMaterialId, setOriginalMaterialId] = useState('');
  const [alternativeMaterialId, setAlternativeMaterialId] = useState('');
  const [matVol, setMatVol] = useState(50000);
  const [matResult, setMatResult] = useState(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/emission-factors').then(response => {
        if (!response.ok) throw new Error('Unable to load database emission factors');
        return response.json();
      }),
      fetch('/api/materials').then(response => {
        if (!response.ok) throw new Error('Unable to load database materials');
        return response.json();
      })
    ])
      .then(([factors, materialRows]) => {
        setEmissionFactors(factors);
        setMaterials(materialRows);
        const gridFactor = factors.find(factor =>
          factor.factor_category === 'grid'
          && factor.geography === 'Global Average'
        ) || factors.find(factor => factor.factor_category === 'grid');
        if (gridFactor) setElecCountry(gridFactor.geography);
        const original = materialRows.find(material =>
          material.name.toLowerCase().includes('virgin primary aluminum')
        );
        const alternative = original && materialRows.find(material =>
          material.alternative_for_id === original.id
        );
        if (original) setOriginalMaterialId(String(original.id));
        if (alternative) setAlternativeMaterialId(String(alternative.id));
        setFactorError('');
      })
      .catch(error => setFactorError(error.message));
  }, []);

  const transportFactors = emissionFactors.filter(
    factor => factor.factor_category === 'transport'
  );
  const gridFactors = emissionFactors.filter(
    factor => factor.factor_category === 'grid'
  );

  const runCalculation = async (payload, setResult) => {
    setCalculationError('');
    try {
      const response = await fetch('/api/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Calculation failed (${response.status})`);
      setResult(result);
    } catch (error) {
      setCalculationError(error.message);
    }
  };

  // Handler functions
  const handleCalcFreight = () => runCalculation({
    type: 'freight',
    weight_tonnes: freightWeight,
    distance_km: freightDistance,
    transport_mode: freightMode
  }, setFreightResult);

  const handleCalcScope2 = () => runCalculation({
    type: 'scope2',
    electricity_kwh: elecKwh,
    geography: elecCountry,
    renewable_pct: elecRenewablePct,
    onsite_solar_kwh: elecSolar
  }, setElecResult);

  const handleCalcScope1 = () => runCalculation({
    type: 'scope1',
    natural_gas_m3: gasM3,
    diesel_liters: dieselL
  }, setGasResult);

  const handleCalcModalShift = () => runCalculation({
    type: 'modal_shift',
    weight_tonnes: shiftWeight,
    distance_km: shiftDistance,
    current_mode: currentMode,
    target_mode: targetMode
  }, setShiftResult);

  const handleCalcMaterial = () => runCalculation({
    type: 'material_substitution',
    weight_kg: matWeight,
    original_material_id: Number(originalMaterialId),
    alternative_material_id: Number(alternativeMaterialId),
    production_volume: matVol
  }, setMatResult);

  return (
    <div className="space-y-6 pb-12">
      
      {/* Header */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800">
        <div className="flex items-center space-x-2 text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-1">
          <Calculator className="w-3.5 h-3.5" />
          <span>GHG Protocol Corporate Standard & GLEC Logistics Engine</span>
        </div>
        <h1 className="text-2xl font-extrabold text-white">Interactive Carbon Emissions Calculator</h1>
        <p className="text-xs text-slate-400 mt-1">
          Perform auditable, on-demand carbon accounting for logistics freight, factory power, stationary gas, and material substitutions.
        </p>
        {factorError && (
          <p role="alert" className="text-xs text-rose-300 mt-2">{factorError}</p>
        )}
        {calculationError && (
          <p role="alert" className="text-xs text-rose-300 mt-2">{calculationError}</p>
        )}
        <p className="text-[10px] text-amber-300 mt-2">
          Seed factors and example data are synthetic assumptions, not verified reporting values.
        </p>

        {/* Tab pills */}
        <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-slate-800">
          {[
            { id: 'freight', label: 'Freight Transport (GLEC)', icon: Truck },
            { id: 'scope2', label: 'Electricity & Grid (Scope 2)', icon: Zap },
            { id: 'scope1', label: 'Stationary & Fleet (Scope 1)', icon: Flame },
            { id: 'modal', label: 'Modal Shift Simulator', icon: ArrowRightLeft },
            { id: 'material', label: 'Material Substitution', icon: Box }
          ].map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                  activeTab === tab.id
                    ? 'bg-slate-800 text-emerald-400 border border-emerald-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-white bg-slate-900/60 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. FREIGHT CALCULATOR */}
      {activeTab === 'freight' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <h2 className="font-bold text-white text-base">Freight Logistics Parameters</h2>
            
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-medium block mb-1">Cargo Weight (Metric Tonnes):</label>
                <input 
                  type="number" 
                  value={freightWeight} 
                  onChange={e => setFreightWeight(Number(e.target.value))} 
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-slate-300 font-medium block mb-1">Travel Distance (Kilometers):</label>
                <input 
                  type="number" 
                  value={freightDistance} 
                  onChange={e => setFreightDistance(Number(e.target.value))} 
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-slate-300 font-medium block mb-1">Transport Mode:</label>
                <select
                  value={freightMode}
                  onChange={e => setFreightMode(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-emerald-500 outline-none"
                >
                  {transportFactors.map(factor => (
                    <option key={factor.geography} value={factor.geography}>
                      {factor.geography} ({factor.factor_value} {factor.unit})
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={handleCalcFreight}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg shadow-emerald-600/20 transition mt-2"
              >
                Compute Freight Footprint
              </button>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between">
            <h2 className="font-bold text-white text-base">GLEC Calculation Output</h2>

            {freightResult ? (
              <div className="space-y-4 my-auto">
                <div className="p-4 rounded-xl bg-slate-950/80 border border-emerald-500/30">
                  <span className="text-xs text-slate-400 block">Total Carbon Emissions:</span>
                  <span className="text-3xl font-black text-emerald-400">
                    {freightResult.total_tco2e} <span className="text-sm font-normal text-emerald-300">tCO2e</span>
                  </span>
                  <span className="text-xs text-slate-400 block mt-1 font-mono">
                    ({freightResult.total_kg_co2e?.toLocaleString()} kg CO2e)
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-800/60 border border-slate-700">
                    <span className="text-slate-500 block">Activity Metric:</span>
                    <span className="font-bold text-white">{freightResult.tonne_km?.toLocaleString()} Tonne-km</span>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-800/60 border border-slate-700">
                    <span className="text-slate-500 block">Emission Factor:</span>
                    <span className="font-bold text-cyan-400">{freightResult.emission_factor_kg_tkm} kg/tkm</span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 font-mono bg-slate-950 p-2.5 rounded border border-slate-800">
                  Formula: {freightResult.formula}
                </p>
              </div>
            ) : (
              <div className="text-center py-12 text-slate-500 text-xs">
                Enter shipment parameters and click compute to evaluate logistics carbon footprint.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. SCOPE 2 CALCULATOR */}
      {activeTab === 'scope2' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <h2 className="font-bold text-white text-base">Facility Electricity Parameters</h2>
            
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-medium block mb-1">Total Purchased Electricity (kWh):</label>
                <input 
                  type="number" 
                  value={elecKwh} 
                  onChange={e => setElecKwh(Number(e.target.value))} 
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-slate-300 font-medium block mb-1">Country Grid Region:</label>
                <select
                  value={elecCountry}
                  onChange={e => setElecCountry(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-emerald-500 outline-none"
                >
                  {gridFactors.map(factor => (
                    <option key={factor.geography} value={factor.geography}>
                      {factor.geography} ({factor.factor_value} {factor.unit})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-slate-300 font-medium block mb-1">On-Site Solar Generation (kWh):</label>
                <input 
                  type="number" 
                  value={elecSolar} 
                  onChange={e => setElecSolar(Number(e.target.value))} 
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-slate-300 font-medium block mb-1">Renewable PPA / Green Tariff (%):</label>
                <input 
                  type="number" 
                  value={elecRenewablePct} 
                  onChange={e => setElecRenewablePct(Number(e.target.value))} 
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-emerald-500 outline-none"
                />
              </div>

              <button
                onClick={handleCalcScope2}
                className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow-lg shadow-cyan-600/20 transition mt-2"
              >
                Compute Scope 2 Footprint
              </button>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between">
            <h2 className="font-bold text-white text-base">Scope 2 Accounting Result</h2>

            {elecResult ? (
              <div className="space-y-4 my-auto">
                <div className="p-4 rounded-xl bg-slate-950/80 border border-cyan-500/30">
                  <span className="text-xs text-slate-400 block">Market-Based Scope 2 Emissions:</span>
                  <span className="text-3xl font-black text-cyan-400">
                    {elecResult.total_tco2e} <span className="text-sm font-normal text-cyan-300">tCO2e</span>
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-500/30">
                  <span className="text-xs text-slate-400 block">Avoided / Clean Energy Abatement:</span>
                  <span className="text-2xl font-black text-emerald-400">
                    -{elecResult.avoided_emissions_tco2e} <span className="text-xs font-normal text-emerald-300">tCO2e saved</span>
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 font-mono bg-slate-950 p-2.5 rounded border border-slate-800">
                  Formula: {elecResult.formula}
                </p>
              </div>
            ) : (
              <div className="text-center py-12 text-slate-500 text-xs">
                Click compute to calculate Scope 2 market-based electricity emissions.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. SCOPE 1 CALCULATOR */}
      {activeTab === 'scope1' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <h2 className="font-bold text-white text-base">Direct Combustion Activity</h2>
            
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-medium block mb-1">Natural Gas Consumption (m³):</label>
                <input 
                  type="number" 
                  value={gasM3} 
                  onChange={e => setGasM3(Number(e.target.value))} 
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-slate-300 font-medium block mb-1">Diesel Consumption - Fleet & Gensets (Liters):</label>
                <input 
                  type="number" 
                  value={dieselL} 
                  onChange={e => setDieselL(Number(e.target.value))} 
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-emerald-500 outline-none"
                />
              </div>

              <button
                onClick={handleCalcScope1}
                className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs shadow-lg shadow-teal-600/20 transition mt-2"
              >
                Compute Scope 1 Direct Emissions
              </button>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between">
            <h2 className="font-bold text-white text-base">Scope 1 Summary</h2>

            {gasResult ? (
              <div className="space-y-4 my-auto">
                <div className="p-4 rounded-xl bg-slate-950/80 border border-teal-500/30">
                  <span className="text-xs text-slate-400 block">Total Scope 1 Emissions:</span>
                  <span className="text-3xl font-black text-teal-400">
                    {gasResult.total_tco2e} <span className="text-sm font-normal text-teal-300">tCO2e</span>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-800/60 border border-slate-700">
                    <span className="text-slate-500 block">Natural Gas:</span>
                    <span className="font-bold text-white">{gasResult.natural_gas_kg_co2e} kg CO2e</span>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-800/60 border border-slate-700">
                    <span className="text-slate-500 block">Diesel Fleet:</span>
                    <span className="font-bold text-white">{gasResult.diesel_kg_co2e} kg CO2e</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-slate-500 text-xs">
                Enter fuel activity data and calculate direct combustion emissions.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. MODAL SHIFT SIMULATOR */}
      {activeTab === 'modal' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <h2 className="font-bold text-white text-base">Modal Shift Strategy Simulator</h2>
            
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-medium block mb-1">Cargo Weight (Tonnes):</label>
                <input 
                  type="number" 
                  value={shiftWeight} 
                  onChange={e => setShiftWeight(Number(e.target.value))} 
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-slate-300 font-medium block mb-1">Route Distance (km):</label>
                <input 
                  type="number" 
                  value={shiftDistance} 
                  onChange={e => setShiftDistance(Number(e.target.value))} 
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-medium block mb-1">Current Mode:</label>
                  <select
                    value={currentMode}
                    onChange={e => setCurrentMode(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-emerald-500 outline-none"
                  >
                    {transportFactors.map(factor => (
                      <option key={factor.geography} value={factor.geography}>
                        {factor.geography}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-slate-300 font-medium block mb-1">Target Shift Mode:</label>
                  <select
                    value={targetMode}
                    onChange={e => setTargetMode(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-emerald-500 outline-none"
                  >
                    {transportFactors.map(factor => (
                      <option key={factor.geography} value={factor.geography}>
                        {factor.geography}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                onClick={handleCalcModalShift}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg shadow-emerald-600/20 transition mt-2"
              >
                Simulate Modal Shift Savings
              </button>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between">
            <h2 className="font-bold text-white text-base">Modal Decarbonization Payoff</h2>

            {shiftResult ? (
              <div className="space-y-4 my-auto">
                <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/40">
                  <span className="text-xs text-slate-400 block">Carbon Reduction Achieved:</span>
                  <span className="text-3xl font-black text-emerald-400">
                    -{shiftResult.reduction_tco2e} <span className="text-sm font-normal text-emerald-300">tCO2e</span>
                  </span>
                  <span className="text-sm font-bold text-emerald-300 block mt-1">
                    ({shiftResult.reduction_pct}% Net Reduction!)
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-800/60 border border-slate-700 flex items-center space-x-2">
                    <TreePine className="w-5 h-5 text-emerald-400" />
                    <div>
                      <span className="text-slate-400 text-[10px] block">Urban Trees Equiv:</span>
                      <span className="font-bold text-white">+{shiftResult.equivalent_trees_planted_per_year} Trees</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-800/60 border border-slate-700 flex items-center space-x-2">
                    <Car className="w-5 h-5 text-cyan-400" />
                    <div>
                      <span className="text-slate-400 text-[10px] block">Car Miles Avoided:</span>
                      <span className="font-bold text-white">-{shiftResult.equivalent_car_miles_avoided?.toLocaleString()} mi</span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-slate-500 text-xs">
                Simulate shifting intercontinental air cargo to ocean or rail freight corridors.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. MATERIAL SUBSTITUTION */}
      {activeTab === 'material' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <h2 className="font-bold text-white text-base">Material Circularity Parameters</h2>
            
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-medium block mb-1">Material Mass per Unit (kg):</label>
                <input 
                  type="number" 
                  value={matWeight} 
                  onChange={e => setMatWeight(Number(e.target.value))} 
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-medium block mb-1">Baseline material:</label>
                  <select
                    value={originalMaterialId}
                    onChange={e => setOriginalMaterialId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-emerald-500 outline-none"
                  >
                    {materials.map(material => (
                      <option key={material.id} value={material.id}>
                        {material.name} ({material.emission_factor_kg_co2e_per_kg} kg CO2e/kg)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-slate-300 font-medium block mb-1">Alternative material:</label>
                  <select
                    value={alternativeMaterialId}
                    onChange={e => setAlternativeMaterialId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-emerald-500 outline-none"
                  >
                    {materials
                      .filter(material => material.is_greener_alternative)
                      .map(material => (
                        <option key={material.id} value={material.id}>
                          {material.name} ({material.emission_factor_kg_co2e_per_kg} kg CO2e/kg)
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-medium block mb-1">Annual Product Units:</label>
                <input 
                  type="number" 
                  value={matVol} 
                  onChange={e => setMatVol(Number(e.target.value))} 
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-emerald-500 outline-none"
                />
              </div>

              <button
                onClick={handleCalcMaterial}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg shadow-emerald-600/20 transition mt-2"
              >
                Compute Circular Material Abatement
              </button>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between">
            <h2 className="font-bold text-white text-base">Material Abatement Potential</h2>

            {matResult ? (
              <div className="space-y-4 my-auto">
                <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/40">
                  <span className="text-xs text-slate-400 block">Annual Carbon Avoided:</span>
                  <span className="text-3xl font-black text-emerald-400">
                    -{matResult.reduction_tco2e?.toLocaleString()} <span className="text-sm font-normal text-emerald-300">tCO2e / yr</span>
                  </span>
                  <span className="text-sm font-bold text-emerald-300 block mt-1">
                    ({matResult.reduction_pct}% lower material footprint)
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-800/60 border border-slate-700">
                    <span className="text-slate-500 block">Baseline Total:</span>
                    <span className="font-bold text-rose-400">{matResult.original_total_tco2e?.toLocaleString()} tCO2e</span>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-800/60 border border-slate-700">
                    <span className="text-slate-500 block">New Substitute Total:</span>
                    <span className="font-bold text-emerald-400">{matResult.alternative_total_tco2e?.toLocaleString()} tCO2e</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-slate-500 text-xs">
                Calculate the product portfolio impact of substituting high-emission primary raw materials.
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
