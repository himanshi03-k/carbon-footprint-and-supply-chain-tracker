import React from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';

// Custom clean SVG map marker generator
const createCustomIcon = (order) => {
  return L.divIcon({
    className: 'custom-map-marker',
    html: `
      <div style="
        background: #10b981; 
        color: white; 
        width: 28px; 
        height: 28px; 
        border-radius: 50%; 
        display: flex; 
        align-items: center; 
        justify-content: center; 
        font-size: 12px; 
        font-weight: 800; 
        border: 2px solid #0f172a; 
        box-shadow: 0 0 10px rgba(16,185,129,0.7);
      ">
        ${order}
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14]
  });
};

const MODE_COLORS = {
  'Air Freight': '#f43f5e',
  'Heavy Truck': '#f97316',
  'Rail Freight': '#3b82f6',
  'Sea Container': '#10b981',
  'Ocean Container': '#10b981',
  'EV Van': '#06b6d4',
  'None': '#94a3b8'
};

export default function GlobalMap({ stages = [] }) {
  if (!stages || stages.length === 0) {
    return (
      <div className="h-96 rounded-xl bg-slate-900 flex items-center justify-center border border-slate-800 text-slate-500 text-sm">
        No geographic supply chain coordinates available for this product.
      </div>
    );
  }

  // Filter valid stages with lat/long
  const validStages = stages.filter(s => s.latitude && s.longitude);
  const defaultCenter = validStages.length > 0 ? [validStages[0].latitude, validStages[0].longitude] : [30, 10];

  // Create polyline segments connecting stage i to stage i+1
  const routeSegments = [];
  for (let i = 0; i < validStages.length - 1; i++) {
    const current = validStages[i];
    const next = validStages[i + 1];
    const mode = current.transport_mode_to_next || 'Heavy Truck';
    routeSegments.push({
      positions: [
        [current.latitude, current.longitude],
        [next.latitude, next.longitude]
      ],
      color: MODE_COLORS[mode] || '#10b981',
      mode: mode,
      distance: current.distance_to_next_km,
      from: current.location,
      to: next.location
    });
  }

  return (
    <div className="relative w-full h-[450px] rounded-2xl overflow-hidden border border-slate-800 shadow-xl">
      <MapContainer 
        center={defaultCenter} 
        zoom={2} 
        minZoom={1.5}
        maxZoom={10}
        scrollWheelZoom={false}
        className="w-full h-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Polylines for transport routes */}
        {routeSegments.map((segment, idx) => (
          <Polyline
            key={`route-${idx}`}
            positions={segment.positions}
            pathOptions={{
              color: segment.color,
              weight: 3.5,
              dashArray: segment.mode === 'Air Freight' ? '6, 8' : undefined,
              opacity: 0.85
            }}
          >
            <Popup>
              <div className="text-xs text-slate-900 font-sans">
                <p className="font-bold text-sm text-slate-950">{segment.mode}</p>
                <p className="text-slate-600">{segment.from} → {segment.to}</p>
                <p className="font-semibold text-emerald-700 mt-1">Distance: {segment.distance?.toLocaleString()} km</p>
              </div>
            </Popup>
          </Polyline>
        ))}

        {/* Markers for each stage */}
        {validStages.map((stage) => (
          <Marker
            key={stage.id}
            position={[stage.latitude, stage.longitude]}
            icon={createCustomIcon(stage.stage_order)}
          >
            <Popup>
              <div className="text-xs text-slate-900 font-sans p-1">
                <div className="flex items-center space-x-1 mb-1">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white font-bold text-[10px]">
                    Stage {stage.stage_order}
                  </span>
                  <span className="font-bold text-slate-900">{stage.scope_category}</span>
                </div>
                <h4 className="font-extrabold text-sm text-slate-950">{stage.stage_name}</h4>
                <p className="text-slate-700 font-medium">{stage.facility_or_supplier_name}</p>
                <p className="text-slate-500">{stage.location}</p>
                <div className="mt-2 pt-1 border-t border-slate-200">
                  <p className="text-emerald-700 font-bold">
                    Footprint: {stage.stage_emissions_kg_co2e} kg CO2e / unit
                  </p>
                  <p className="text-slate-600 text-[11px] mt-0.5">{stage.description}</p>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {/* Map Legend Overlay */}
      <div className="absolute bottom-3 left-3 z-[1000] p-3 rounded-xl bg-slate-900/90 backdrop-blur-md border border-slate-800 text-[11px] text-slate-300 shadow-xl space-y-1">
        <p className="font-bold text-white text-xs mb-1">Transport Route Legend</p>
        <div className="flex items-center space-x-2">
          <span className="w-4 h-1 rounded bg-[#f43f5e]" />
          <span>Air Freight (High Carbon)</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-4 h-1 rounded bg-[#f97316]" />
          <span>Heavy Diesel Truck</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-4 h-1 rounded bg-[#3b82f6]" />
          <span>Intermodal / Rail Freight</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-4 h-1 rounded bg-[#10b981]" />
          <span>Maritime Container Vessel</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-4 h-1 rounded bg-[#06b6d4]" />
          <span>Last-Mile EV Van</span>
        </div>
      </div>
    </div>
  );
}
