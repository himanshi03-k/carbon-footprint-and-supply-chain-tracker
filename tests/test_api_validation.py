import os
import sys
import unittest

sys.path.insert(
    0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend"))
)

import app as flask_app


class TestTargetRequestValidation(unittest.TestCase):
    def setUp(self):
        self.client = flask_app.app.test_client()

    def test_target_requires_title_scope_and_strategy(self):
        response = self.client.post("/api/targets", json={})
        self.assertEqual(response.status_code, 400)
        self.assertIn("required", response.get_json()["error"])

    def test_target_rejects_invalid_period_and_values_without_database_write(self):
        response = self.client.post("/api/targets", json={
            "title": "Demo target",
            "scope_target": "Scope 1 & 2",
            "key_strategy": "Illustrative test",
            "baseline_year": 2030,
            "target_year": 2030,
            "baseline_value_tco2e": 100,
            "current_value_tco2e": 100,
            "target_reduction_pct": 50
        })
        self.assertEqual(response.status_code, 400)
        self.assertIn("Target years", response.get_json()["error"])

    def test_anomaly_status_rejects_unsupported_values_without_database_write(self):
        response = self.client.put(
            "/api/anomalies/1/status",
            json={"status": "Verified"},
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("Status must be", response.get_json()["error"])

    def test_ai_chat_rejects_non_string_messages(self):
        response = self.client.post("/api/ai/chat", json={"message": ["not", "text"]})
        self.assertEqual(response.status_code, 400)


if __name__ == "__main__":
    unittest.main()
