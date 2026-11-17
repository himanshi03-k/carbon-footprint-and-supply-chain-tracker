import os
import sys
import unittest

sys.path.insert(
    0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend"))
)

import calc_engine


class TestCalculationEngine(unittest.TestCase):
    def test_scope1_uses_supplied_database_factor_values(self):
        result = calc_engine.calculate_scope1(
            natural_gas_m3=10,
            emission_factors={
                "natural_gas": {"factor_value": 2, "assumptions": "synthetic"},
                "diesel": {"factor_value": 0, "assumptions": "synthetic"},
                "gasoline": {"factor_value": 0, "assumptions": "synthetic"},
                "r134a": {"factor_value": 0, "assumptions": "synthetic"},
            },
        )
        self.assertEqual(result["natural_gas_kg_co2e"], 20)
        self.assertEqual(result["total_tco2e"], 0.02)

    def test_scope2_applies_renewable_share_and_solar(self):
        result = calc_engine.calculate_scope2(
            electricity_kwh=100,
            emission_factor={
                "factor_value": 0.5,
                "source_name": "synthetic",
                "assumptions": "synthetic",
            },
            renewable_pct=20,
            onsite_solar_kwh=10,
        )
        self.assertEqual(result["total_kg_co2e"], 36)
        self.assertEqual(result["total_tco2e"], 0.036)

    def test_material_substitution_returns_signed_annual_difference(self):
        result = calc_engine.simulate_material_substitution(
            weight_kg=2,
            original_ef=5,
            alternative_ef=1,
            production_volume=100,
        )
        self.assertEqual(result["original_total_tco2e"], 1.0)
        self.assertEqual(result["alternative_total_tco2e"], 0.2)
        self.assertEqual(result["reduction_tco2e"], 0.8)
        self.assertEqual(result["reduction_pct"], 80.0)

    def test_calculation_requires_factor_input(self):
        with self.assertRaises(ValueError):
            calc_engine.calculate_scope1(natural_gas_m3=10)


if __name__ == "__main__":
    unittest.main()
