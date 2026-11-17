"""
End-to-End Verification Test Suite for
Carbon Footprint & Supply Chain Tracker - AI-Powered Sustainability Platform
"""

import unittest
import sys
import os
import json
import pymysql

# Add backend directory to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend")))

import app as flask_app
import database
import calc_engine
import anomaly_engine
import ai_advisor

class TestSustainabilityPlatform(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        database.init_db()
        cls.client = flask_app.app.test_client()

    def test_01_health_check(self):
        """Verify API health endpoint responds with 200 OK."""
        res = self.client.get('/api/health')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data["status"], "healthy")
        self.assertIn("active_engine", data)

    def test_01b_db_status(self):
        """Verify database status endpoint returns engine and table counts."""
        res = self.client.get('/api/db/status')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data["active_engine"], "mysql")
        self.assertIn("tables_status", data)
        self.assertGreater(data["tables_status"]["suppliers"], 0)

    def test_01c_schema_metadata_seed_idempotency_and_self_alternative_rule(self):
        expected_tables = database.TABLES
        expected_views = {"v_product_carbon_breakdown", "v_supplier_leaderboard"}
        connection = database.get_db()
        try:
            cursor = connection.cursor()
            cursor.execute(
                """
                SELECT TABLE_NAME AS table_name, TABLE_TYPE AS table_type
                FROM information_schema.tables
                WHERE table_schema = DATABASE()
                """
            )
            object_types = {
                row["table_name"]: row["table_type"] for row in cursor.fetchall()
            }
            self.assertTrue(
                all(object_types.get(name) == "BASE TABLE" for name in expected_tables)
            )
            self.assertTrue(
                all(object_types.get(name) == "VIEW" for name in expected_views)
            )
            before_counts = {}
            for table in expected_tables:
                cursor.execute(f"SELECT COUNT(*) AS row_count FROM `{table}`")
                before_counts[table] = cursor.fetchone()["row_count"]

            cursor.execute(
                """
                SELECT TRIGGER_NAME AS trigger_name
                FROM information_schema.triggers
                WHERE trigger_schema = DATABASE()
                """
            )
            trigger_names = {row["trigger_name"] for row in cursor.fetchall()}
            self.assertIn("trg_materials_no_self_alternative_insert", trigger_names)
            self.assertIn("trg_materials_no_self_alternative_update", trigger_names)
            self.assertIn(
                "trg_product_stages_exclusive_entity_insert", trigger_names
            )
            self.assertIn(
                "trg_product_stages_exclusive_entity_update", trigger_names
            )
        finally:
            connection.close()

        database.init_db()
        connection = database.get_db()
        try:
            cursor = connection.cursor()
            for table, before_count in before_counts.items():
                cursor.execute(f"SELECT COUNT(*) AS row_count FROM `{table}`")
                self.assertEqual(cursor.fetchone()["row_count"], before_count)
        finally:
            connection.close()

        try:
            with database.transaction() as connection:
                cursor = connection.cursor()
                cursor.execute(
                    """
                    INSERT INTO materials
                        (id, name, category, emission_factor_kg_co2e_per_kg,
                         alternative_for_id)
                    VALUES (999999, 'Invalid self alternative', 'Test', 1, 999999)
                    """
                )
        except pymysql.MySQLError as error:
            self.assertEqual(error.args[0], 1644)
        else:
            self.fail("Insert trigger allowed a material to be its own alternative")

        try:
            with database.transaction() as connection:
                cursor = connection.cursor()
                cursor.execute(
                    "UPDATE materials SET alternative_for_id = id WHERE id = 1"
                )
        except pymysql.MySQLError as error:
            self.assertEqual(error.args[0], 1644)
        else:
            self.fail("Update trigger allowed a material to be its own alternative")

        try:
            with database.transaction() as connection:
                cursor = connection.cursor()
                cursor.execute(
                    """
                    INSERT INTO product_stages
                        (product_id, stage_order, stage_name,
                         facility_or_supplier_name, location, supplier_id,
                         facility_id, scope_category)
                    VALUES
                        (1, 999999, 'Invalid dual link', 'Test', 'Test',
                         1, 1, 'Scope 3')
                    """
                )
        except pymysql.MySQLError as error:
            self.assertEqual(error.args[0], 1644)
        else:
            self.fail("Insert trigger allowed a stage to link supplier and facility")

        try:
            with database.transaction() as connection:
                cursor = connection.cursor()
                cursor.execute(
                    """
                    UPDATE product_stages
                    SET supplier_id = 1, facility_id = 1
                    WHERE id = 1
                    """
                )
        except pymysql.MySQLError as error:
            self.assertEqual(error.args[0], 1644)
        else:
            self.fail("Update trigger allowed a stage to link supplier and facility")

    def test_02_dashboard_kpis_and_trends(self):
        """Verify dashboard statistics return Scope 1, 2, 3 emissions and trends."""
        res = self.client.get('/api/dashboard/stats')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn("kpis", data)
        self.assertGreater(data["kpis"]["total_emissions_tco2e"], 0)
        self.assertGreater(data["kpis"]["scope1_tco2e"], 0)
        self.assertGreater(data["kpis"]["scope2_tco2e"], 0)
        self.assertGreater(data["kpis"]["scope3_tco2e"], 0)
        self.assertIn("monthly_trends", data)
        self.assertGreater(len(data["monthly_trends"]), 0)
        self.assertIn("stage_breakdown", data)
        self.assertIn("transport_breakdown", data)
        self.assertIn("baseline_reduction_pct", data["kpis"])
        self.assertIn("modal_shift_reduction_ratio", data["scenario_factors"])
        self.assertIn("Synthetic demo records", data["data_notice"])
        self.assertAlmostEqual(
            data["kpis"]["total_emissions_tco2e"],
            sum(data["kpis"][f"scope{scope}_tco2e"] for scope in (1, 2, 3)),
            places=1,
        )

        anomaly_summary = self.client.get('/api/anomalies/summary')
        self.assertEqual(anomaly_summary.status_code, 200)
        summary = anomaly_summary.get_json()
        self.assertEqual(data["kpis"]["data_quality_score"], summary["data_quality_score"])
        self.assertEqual(
            summary["total_anomalies"],
            summary["open_anomalies"]
            + summary["in_review_anomalies"]
            + summary["resolved_anomalies"],
        )
        self.assertEqual(
            summary["data_quality_score"],
            max(35, 100 - 12 * summary["critical_issues"] - 5 * summary["warnings"]),
        )

    def test_03_product_lifecycle_tracking(self):
        """Verify products and lifecycle stage-by-stage carbon attribution."""
        res = self.client.get('/api/products')
        self.assertEqual(res.status_code, 200)
        products = res.get_json()
        self.assertGreater(len(products), 0)

        # Inspect first product lifecycle
        p_id = products[0]["id"]
        stage_res = self.client.get(f'/api/products/{p_id}/lifecycle')
        self.assertEqual(stage_res.status_code, 200)
        stage_data = stage_res.get_json()
        self.assertIn("stages", stage_data)
        self.assertGreaterEqual(len(stage_data["stages"]), 3)
        self.assertIn("total_stage_emissions_kg_co2e", stage_data)
        self.assertAlmostEqual(
            stage_data["total_stage_emissions_kg_co2e"],
            products[0]["total_footprint_kg_co2e_per_unit"],
        )
        
        # Verify stages have geospatial coordinates and scopes
        for s in stage_data["stages"]:
            self.assertIsNotNone(s["latitude"])
            self.assertIsNotNone(s["longitude"])
            self.assertIn(s["scope_category"], ["Scope 1", "Scope 2", "Scope 3", "Scope 1 & 2"])

    def test_04_supplier_listing_and_benchmark(self):
        """Verify supplier reads, ESG ratings, and comparison radar dimensions."""
        res = self.client.get('/api/suppliers')
        self.assertEqual(res.status_code, 200)
        suppliers = res.get_json()
        self.assertGreaterEqual(len(suppliers), 3)

        # Test supplier comparison
        comp_res = self.client.get('/api/suppliers/compare')
        self.assertEqual(comp_res.status_code, 200)
        comp_data = comp_res.get_json()
        self.assertIn("radar_data", comp_data)
        self.assertGreaterEqual(len(comp_data["radar_data"]), 5) # 5 dimensions

    def test_05_emission_calculations(self):
        """Verify GHG Protocol math for freight, electricity, stationary gas, and modal shift."""
        factors_res = self.client.get('/api/emission-factors')
        self.assertEqual(factors_res.status_code, 200)
        factors = factors_res.get_json()
        heavy_truck_factor = next(
            factor for factor in factors
            if factor["factor_category"] == "transport"
            and factor["factor_code"] == "freight"
            and factor["geography"] == "Heavy Truck"
        )["factor_value"]

        # Freight calculation (10 tonnes over 5,000 km via Heavy Truck)
        f_res = self.client.post('/api/calculate', json={
            "type": "freight",
            "weight_tonnes": 10.0,
            "distance_km": 5000.0,
            "transport_mode": "Heavy Truck"
        })
        self.assertEqual(f_res.status_code, 200)
        f_data = f_res.get_json()
        self.assertEqual(f_data["tonne_km"], 50000.0)
        self.assertAlmostEqual(
            f_data["total_tco2e"], 50000 * heavy_truck_factor / 1000, places=2
        )

        # Scope 2 electricity uses the effective database factor for its geography.
        grid_factor = next(
            factor for factor in factors
            if factor["factor_category"] == "grid"
            and factor["factor_code"] == "grid_electricity"
            and factor["geography"] == "Global Average"
        )["factor_value"]
        e_res = self.client.post('/api/calculate', json={
            "type": "scope2",
            "electricity_kwh": 100000.0,
            "geography": "Global Average",
            "renewable_pct": 50.0,
            "onsite_solar_kwh": 0.0
        })
        self.assertEqual(e_res.status_code, 200)
        e_data = e_res.get_json()
        self.assertEqual(e_data["grid_factor_kg_kwh"], grid_factor)
        self.assertAlmostEqual(e_data["total_tco2e"], 100000 * 0.5 * grid_factor / 1000)

        # Modal Shift Simulator (Air to Ocean savings)
        m_res = self.client.post('/api/calculate', json={
            "type": "modal_shift",
            "weight_tonnes": 10.0,
            "distance_km": 8000.0,
            "current_mode": "Air Freight",
            "target_mode": "Sea Container"
        })
        self.assertEqual(m_res.status_code, 200)
        m_data = m_res.get_json()
        self.assertGreater(m_data["reduction_pct"], 90.0)

        materials_response = self.client.get('/api/materials')
        self.assertEqual(materials_response.status_code, 200)
        material_rows = materials_response.get_json()
        self.assertGreaterEqual(len(material_rows), 2)
        substitution = self.client.post('/api/calculate', json={
            "type": "material_substitution",
            "original_material_id": material_rows[0]["id"],
            "alternative_material_id": material_rows[-1]["id"],
            "weight_kg": 1,
            "production_volume": 10
        })
        self.assertEqual(substitution.status_code, 200)
        self.assertIn("original_material", substitution.get_json())

    def test_06_anomaly_detection_engine(self):
        """Verify anomaly detection engine identifies spikes and compliance warnings."""
        scan_res = self.client.post('/api/anomalies/scan')
        self.assertEqual(scan_res.status_code, 200)
        scan_data = scan_res.get_json()
        self.assertEqual(scan_data["status"], "success")
        self.assertIn("data_quality_score", scan_data)
        summary_res = self.client.get('/api/anomalies/summary')
        self.assertEqual(scan_data["data_quality_score"], summary_res.get_json()["data_quality_score"])

        # Get alerts
        alerts_res = self.client.get('/api/anomalies')
        self.assertEqual(alerts_res.status_code, 200)
        alerts = alerts_res.get_json()
        self.assertGreater(len(alerts), 0)

    def test_07_reduction_targets_and_initiatives(self):
        """Verify recorded reduction targets and decarbonization initiatives."""
        res = self.client.get('/api/targets')
        self.assertEqual(res.status_code, 200)
        targets = res.get_json()
        self.assertGreater(len(targets), 0)
        first_tgt = targets[0]
        self.assertIn("initiatives", first_tgt)
        self.assertIn("progress_pct", first_tgt)
        for target in targets:
            reduction_needed = target["baseline_value_tco2e"] - target["target_value_tco2e"]
            reduction_achieved = target["baseline_value_tco2e"] - target["current_value_tco2e"]
            expected_progress = (
                round(min(100, max(0, reduction_achieved / reduction_needed * 100)), 1)
                if reduction_needed > 0 else 0
            )
            self.assertEqual(target["progress_pct"], expected_progress)

    def test_08_ai_sustainability_assistant(self):
        """Verify AI advisor answers natural language questions with live database facts."""
        questions = [
            "Which supplier has the highest emissions?",
            "What is our total carbon footprint?",
            "How can we reduce emissions for the EcoBook Pro laptop?",
            "What critical anomalies need immediate attention?"
        ]
        for q in questions:
            res = self.client.post('/api/ai/chat', json={"message": q})
            self.assertEqual(res.status_code, 200)
            data = res.get_json()
            self.assertIn("answer", data)
            self.assertGreater(len(data["answer"]), 20)
            self.assertIn("recommendations", data)
            self.assertGreater(len(data["recommendations"]), 0)
            if "EcoBook Pro" in q:
                product = data["data_points"][0]["product"]
                self.assertIn("EcoBook Pro", product["name"])

if __name__ == '__main__':
    unittest.main()
