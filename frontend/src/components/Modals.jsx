import React, { useState } from 'react';
import { X } from 'lucide-react';

// 1. Add Supplier Modal
export function AddSupplierModal({ isOpen, onClose, onCreated }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    country: '',
    city: '',
    tier: 1,
    category: 'Components',
    esg_score: 75,
    carbon_rating: 'A-',
    renewable_energy_pct: 60,
    iso_14001_certified: false,
    annual_emissions_tco2e: 120,
    contact_email: ''
  });

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/suppliers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Supplier creation failed (${response.status})`);
      onCreated();
      onClose();
    } catch (requestError) {
      console.error("Error creating supplier:", requestError);
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="text-base font-bold text-white">Add New Supply Chain Vendor</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-300 font-medium block mb-1">Company Name:</label>
              <input
                required
                type="text"
                value={formData.name}
                onChange={e => setFormData({ ...formData, name: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="text-slate-300 font-medium block mb-1">Supplier Code:</label>
              <input
                required
                type="text"
                placeholder="SUP-XXX-01"
                value={formData.code}
                onChange={e => setFormData({ ...formData, code: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-300 font-medium block mb-1">Country:</label>
              <input
                required
                type="text"
                value={formData.country}
                onChange={e => setFormData({ ...formData, country: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="text-slate-300 font-medium block mb-1">City / Region:</label>
              <input
                type="text"
                value={formData.city}
                onChange={e => setFormData({ ...formData, city: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-slate-300 font-medium block mb-1">Tier:</label>
              <select
                value={formData.tier}
                onChange={e => setFormData({ ...formData, tier: Number(e.target.value) })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-emerald-500"
              >
                <option value={1}>Tier 1</option>
                <option value={2}>Tier 2</option>
                <option value={3}>Tier 3</option>
              </select>
            </div>
            <div>
              <label className="text-slate-300 font-medium block mb-1">Category:</label>
              <select
                value={formData.category}
                onChange={e => setFormData({ ...formData, category: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-emerald-500"
              >
                <option value="Raw Materials">Raw Materials</option>
                <option value="Components">Components</option>
                <option value="Packaging">Packaging</option>
                <option value="Assembly">Assembly</option>
                <option value="Logistics">Logistics</option>
              </select>
            </div>
            <div>
              <label className="text-slate-300 font-medium block mb-1">Carbon Rating:</label>
              <select
                value={formData.carbon_rating}
                onChange={e => setFormData({ ...formData, carbon_rating: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-emerald-500"
              >
                <option value="A+">A+</option>
                <option value="A">A</option>
                <option value="A-">A-</option>
                <option value="B">B</option>
                <option value="C">C</option>
                <option value="D">D</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-300 font-medium block mb-1">Renewable Energy %:</label>
              <input
                type="number"
                value={formData.renewable_energy_pct}
                onChange={e => setFormData({ ...formData, renewable_energy_pct: Number(e.target.value) })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="text-slate-300 font-medium block mb-1">Annual Emissions (tCO2e):</label>
              <input
                type="number"
                value={formData.annual_emissions_tco2e}
                onChange={e => setFormData({ ...formData, annual_emissions_tco2e: Number(e.target.value) })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="flex items-center space-x-2 pt-1">
            <input
              type="checkbox"
              id="iso14001"
              checked={formData.iso_14001_certified}
              onChange={e => setFormData({ ...formData, iso_14001_certified: e.target.checked })}
              className="accent-emerald-500 w-4 h-4"
            />
            <label htmlFor="iso14001" className="text-slate-300 font-medium cursor-pointer">
              Supplier reports an ISO 14001 certification
            </label>
          </div>
          <p className="text-[10px] text-slate-500">The recorded certification status is not independently verified by this application.</p>

          {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
          <div className="pt-3 border-t border-slate-800 flex justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/20 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Supplier'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// 2. Log Shipment Modal
export function AddShipmentModal({ isOpen, onClose, onCreated }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    tracking_number: '',
    origin_city: '',
    origin_country: '',
    dest_city: '',
    dest_country: '',
    transport_mode: 'Sea Container',
    distance_km: 5000,
    weight_tonnes: 10,
    carrier_name: 'Pacific Maritime'
  });

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/shipments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Shipment creation failed (${response.status})`);
      onCreated();
      onClose();
    } catch (requestError) {
      console.error("Error logging shipment:", requestError);
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="text-base font-bold text-white">Log Supply Chain Shipment</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-300 font-medium block mb-1">Tracking Number:</label>
              <input
                required
                type="text"
                placeholder="Enter tracking number"
                value={formData.tracking_number}
                onChange={e => setFormData({ ...formData, tracking_number: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="text-slate-300 font-medium block mb-1">Carrier Name:</label>
              <input
                required
                type="text"
                value={formData.carrier_name}
                onChange={e => setFormData({ ...formData, carrier_name: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-300 font-medium block mb-1">Origin City & Country:</label>
              <input
                required
                type="text"
                placeholder="City, Country"
                value={formData.origin_city}
                onChange={e => {
                  const parts = e.target.value.split(',');
                  setFormData({ ...formData, origin_city: parts[0]?.trim() || '', origin_country: parts[1]?.trim() || '' });
                }}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="text-slate-300 font-medium block mb-1">Destination City & Country:</label>
              <input
                required
                type="text"
                placeholder="City, Country"
                value={formData.dest_city}
                onChange={e => {
                  const parts = e.target.value.split(',');
                  setFormData({ ...formData, dest_city: parts[0]?.trim() || '', dest_country: parts[1]?.trim() || '' });
                }}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-slate-300 font-medium block mb-1">Transport Mode:</label>
              <select
                value={formData.transport_mode}
                onChange={e => setFormData({ ...formData, transport_mode: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-cyan-500"
              >
                <option value="Sea Container">Sea Container</option>
                <option value="Heavy Truck">Heavy Truck</option>
                <option value="Rail Freight">Rail Freight</option>
                <option value="Air Freight">Air Freight</option>
                <option value="EV Van">EV Van</option>
              </select>
            </div>
            <div>
              <label className="text-slate-300 font-medium block mb-1">Weight (Tonnes):</label>
              <input
                required
                type="number"
                value={formData.weight_tonnes}
                onChange={e => setFormData({ ...formData, weight_tonnes: Number(e.target.value) })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="text-slate-300 font-medium block mb-1">Distance (km):</label>
              <input
                required
                type="number"
                value={formData.distance_km}
                onChange={e => setFormData({ ...formData, distance_km: Number(e.target.value) })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
          <div className="pt-3 border-t border-slate-800 flex justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shadow-lg shadow-cyan-600/20 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Log & Compute Footprint'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// 3. Add Facility Modal
export function AddFacilityModal({ isOpen, onClose, onCreated }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    facility_type: 'Factory',
    country: '',
    city: '',
    grid_emission_factor_kg_kwh: 0.38,
    monthly_electricity_kwh: 500000,
    monthly_natural_gas_m3: 15000,
    onsite_solar_kwh: 50000,
    manager_name: ''
  });

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/facilities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Facility creation failed (${response.status})`);
      onCreated();
      onClose();
    } catch (requestError) {
      console.error("Error creating facility:", requestError);
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="text-base font-bold text-white">Add Production Facility / Warehouse</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="text-slate-300 font-medium block mb-1">Facility Name:</label>
            <input
              required
              type="text"
              value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-teal-500"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-slate-300 font-medium block mb-1">Type:</label>
              <select
                value={formData.facility_type}
                onChange={e => setFormData({ ...formData, facility_type: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-teal-500"
              >
                <option value="Factory">Factory</option>
                <option value="Warehouse">Warehouse</option>
                <option value="R&D Lab">R&D Lab</option>
                <option value="HQ">Corporate HQ</option>
              </select>
            </div>
            <div>
              <label className="text-slate-300 font-medium block mb-1">City:</label>
              <input
                required
                type="text"
                value={formData.city}
                onChange={e => setFormData({ ...formData, city: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-teal-500"
              />
            </div>
            <div>
              <label className="text-slate-300 font-medium block mb-1">Country:</label>
              <input
                required
                type="text"
                value={formData.country}
                onChange={e => setFormData({ ...formData, country: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-teal-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-300 font-medium block mb-1">Monthly Power (kWh):</label>
              <input
                required
                type="number"
                value={formData.monthly_electricity_kwh}
                onChange={e => setFormData({ ...formData, monthly_electricity_kwh: Number(e.target.value) })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-teal-500"
              />
            </div>
            <div>
              <label className="text-slate-300 font-medium block mb-1">Monthly Gas (m³):</label>
              <input
                required
                type="number"
                value={formData.monthly_natural_gas_m3}
                onChange={e => setFormData({ ...formData, monthly_natural_gas_m3: Number(e.target.value) })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-teal-500"
              />
            </div>
          </div>

          {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
          <div className="pt-3 border-t border-slate-800 flex justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-lg shadow-teal-600/20 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Facility'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
