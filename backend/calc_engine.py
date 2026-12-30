"""
GHG Protocol & GLEC Framework Carbon Emission Calculation Engine
Provides transparent, auditable calculations for Scope 1, Scope 2, and Scope 3 emissions,
as well as decarbonization what-if scenario simulations.
"""

def calculate_scope1(
    natural_gas_m3=0.0,
    diesel_liters=0.0,
    gasoline_liters=0.0,
    refrigerant_leakage_kg=0.0,
    emission_factors=None,
):
    """
    Direct greenhouse gas emissions from company-owned or controlled assets.
    Returns: dict with breakdowns and total tCO2e
    """
    if emission_factors is None:
        raise ValueError("Database emission factors are required for Scope 1 calculations.")
    gas_emissions = natural_gas_m3 * float(emission_factors["natural_gas"]["factor_value"])
    diesel_emissions = diesel_liters * float(emission_factors["diesel"]["factor_value"])
    petrol_emissions = gasoline_liters * float(emission_factors["gasoline"]["factor_value"])
    refrigerant_emissions = (
        refrigerant_leakage_kg * float(emission_factors["r134a"]["factor_value"])
    )

    total_kg = gas_emissions + diesel_emissions + petrol_emissions + refrigerant_emissions
    total_tco2e = total_kg / 1000.0

    return {
        "scope": "Scope 1 (Direct)",
        "natural_gas_kg_co2e": round(gas_emissions, 2),
        "diesel_kg_co2e": round(diesel_emissions, 2),
        "petrol_kg_co2e": round(petrol_emissions, 2),
        "refrigerant_kg_co2e": round(refrigerant_emissions, 2),
        "total_kg_co2e": round(total_kg, 2),
        "total_tco2e": round(total_tco2e, 4),
        "factor_assumptions": {
            key: value["assumptions"] for key, value in emission_factors.items()
        },
        "formula": "Sum(Activity Data * Fuel Specific Emission Factor) / 1000"
    }

def calculate_scope2(
    electricity_kwh,
    emission_factor,
    renewable_pct=0.0,
    onsite_solar_kwh=0.0,
):
    """
    Indirect emissions from the generation of purchased electricity, steam, heating and cooling.
    Accounts for on-site solar self-consumption and green energy tariffs.
    """
    grid_factor_kg_kwh = float(emission_factor["factor_value"])
    net_grid_kwh = max(0.0, electricity_kwh - onsite_solar_kwh)
    effective_fossil_kwh = net_grid_kwh * (1.0 - (renewable_pct / 100.0))
    total_kg = effective_fossil_kwh * grid_factor_kg_kwh
    total_tco2e = total_kg / 1000.0

    gross_unmitigated_kg = electricity_kwh * grid_factor_kg_kwh
    mitigated_tco2e = (gross_unmitigated_kg - total_kg) / 1000.0

    return {
        "scope": "Scope 2 (Indirect Electricity)",
        "gross_electricity_kwh": electricity_kwh,
        "onsite_solar_kwh": onsite_solar_kwh,
        "net_grid_kwh": round(net_grid_kwh, 1),
        "renewable_pct": renewable_pct,
        "grid_factor_kg_kwh": grid_factor_kg_kwh,
        "factor_source": emission_factor["source_name"],
        "factor_assumptions": emission_factor["assumptions"],
        "total_kg_co2e": round(total_kg, 2),
        "total_tco2e": round(total_tco2e, 4),
        "avoided_emissions_tco2e": round(max(0.0, mitigated_tco2e), 4),
        "formula": "(Electricity kWh - Solar kWh) * (1 - Renewable%) * Grid EF / 1000"
    }

def calculate_freight(weight_tonnes, distance_km, transport_mode, emission_factor):
    """
    Scope 3 Category 4 (Upstream Freight) & Category 9 (Downstream Freight) using GLEC Framework
    """
    factor = float(emission_factor["factor_value"])
    
    # tonne-kilometers
    tkm = weight_tonnes * distance_km
    total_kg = tkm * factor
    total_tco2e = total_kg / 1000.0

    return {
        "transport_mode": transport_mode,
        "mode_label": transport_mode,
        "weight_tonnes": weight_tonnes,
        "distance_km": distance_km,
        "tonne_km": round(tkm, 2),
        "emission_factor_kg_tkm": factor,
        "total_kg_co2e": round(total_kg, 2),
        "total_tco2e": round(total_tco2e, 4),
        "factor_unit": emission_factor["unit"],
        "factor_source": emission_factor["source_name"],
        "factor_assumptions": emission_factor["assumptions"],
        "formula": "Weight (t) * Distance (km) * Mode EF (kg CO2e/tkm) / 1000"
    }

def calculate_material_carbon(weight_kg, emission_factor_kg_per_kg):
    """
    Scope 3 Category 1: Purchased Goods & Services
    Cradle-to-gate embodied carbon
    """
    total_kg_co2e = weight_kg * emission_factor_kg_per_kg
    return {
        "weight_kg": weight_kg,
        "emission_factor": emission_factor_kg_per_kg,
        "total_kg_co2e": round(total_kg_co2e, 2),
        "total_tco2e": round(total_kg_co2e / 1000.0, 4)
    }

def simulate_modal_shift(
    weight_tonnes, distance_km, current_mode, target_mode, emission_factors
):
    """
    Simulates the carbon savings of shifting logistics modes (e.g. Air to Ocean/Rail)
    """
    current_calc = calculate_freight(
        weight_tonnes, distance_km, current_mode, emission_factors[current_mode]
    )
    target_calc = calculate_freight(
        weight_tonnes, distance_km, target_mode, emission_factors[target_mode]
    )

    saved_tco2e = current_calc["total_tco2e"] - target_calc["total_tco2e"]
    pct_reduction = (saved_tco2e / current_calc["total_tco2e"] * 100.0) if current_calc["total_tco2e"] > 0 else 0

    return {
        "current_mode": current_mode,
        "current_tco2e": current_calc["total_tco2e"],
        "target_mode": target_mode,
        "target_tco2e": target_calc["total_tco2e"],
        "reduction_tco2e": round(saved_tco2e, 4),
        "reduction_pct": round(pct_reduction, 1),
        "factor_assumptions": {
            current_mode: emission_factors[current_mode]["assumptions"],
            target_mode: emission_factors[target_mode]["assumptions"],
        },
        "equivalent_trees_planted_per_year": round(saved_tco2e * 45), # ~45 urban trees absorb 1 tCO2e/yr
        "equivalent_car_miles_avoided": round(saved_tco2e * 2480)
    }

def simulate_material_substitution(weight_kg, original_ef, alternative_ef, production_volume=1):
    """
    Simulates carbon savings of substituting high-carbon raw material with circular/recycled material
    """
    original_total = (weight_kg * original_ef * production_volume) / 1000.0
    alternative_total = (weight_kg * alternative_ef * production_volume) / 1000.0
    saved_tco2e = original_total - alternative_total
    pct_saved = (saved_tco2e / original_total * 100.0) if original_total > 0 else 0

    return {
        "unit_weight_kg": weight_kg,
        "volume": production_volume,
        "original_total_tco2e": round(original_total, 3),
        "alternative_total_tco2e": round(alternative_total, 3),
        "reduction_tco2e": round(saved_tco2e, 3),
        "reduction_pct": round(pct_saved, 1)
    }
