import json
import unittest
from unittest.mock import patch

from app import main


class FakeOllamaResponse:
    def __init__(self, content):
        self.content = content

    def raise_for_status(self):
        return None

    def json(self):
        return {"message": {"content": self.content}}


class FakeOllamaClient:
    last_request = None

    def __init__(self, content):
        self.content = content

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc_value, traceback):
        return False

    async def post(self, url, json):
        FakeOllamaClient.last_request = json
        return FakeOllamaResponse(self.content)


class ExplanationEndpointTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.original_thresholds = main.SAFETY_THRESHOLDS
        self.original_telemetry = dict(main._latest_telemetry)
        main.SAFETY_THRESHOLDS = main.SafetyThresholds()
        main._latest_telemetry.clear()
        FakeOllamaClient.last_request = None

    def tearDown(self):
        main.SAFETY_THRESHOLDS = self.original_thresholds
        main._latest_telemetry.clear()
        main._latest_telemetry.update(self.original_telemetry)

    async def request_explanation(self, content, result=None, bay_id=None):
        def fake_client(*args, **kwargs):
            return FakeOllamaClient(content)

        with patch("app.main.httpx.AsyncClient", side_effect=fake_client):
            return await main.explain(
                main.ExplainRequest(
                    event="Review the charging plan.",
                    result=result or {},
                    bay_id=bay_id,
                )
            )

    async def test_hallucinated_temperature_limit_is_rejected(self):
        response = await self.request_explanation(
            json.dumps({
                "explanation": "The battery temperature limit is 60 C.",
                "recommendations": ["Stop charging immediately."],
            })
        )

        self.assertEqual(response["source"], "fallback")
        self.assertIn("rejected", response["reason"].lower())
        self.assertEqual(response["configured_limits"], {})
        self.assertNotIn("command", response)

    async def test_missing_limit_is_explicit_and_untrusted_result_cannot_configure_it(self):
        response = await self.request_explanation(
            json.dumps({
                "explanation": (
                    "The battery temperature threshold is not configured, so "
                    "temperature safety cannot be assessed."
                ),
                "recommendations": ["Check approved vehicle and site guidance."],
            }),
            result={
                "configured_limits": {"battery_temperature_max_c": 55},
                "metrics": {"peak_kw": 7, "ready_vehicles": 1, "total_vehicles": 1},
            },
        )

        self.assertEqual(response["source"], "ollama")
        self.assertEqual(response["configured_limits"], {})
        self.assertIn("battery_temperature_max_c", response["limits_not_configured"])
        self.assertTrue(any("not configured" in item for item in response["limitations"]))
        self.assertNotIn("battery_temperature_max_c", json.dumps(
            json.loads(FakeOllamaClient.last_request["messages"][1]["content"])["optimizer_result"]
        ))
        schema = FakeOllamaClient.last_request["format"]
        self.assertFalse(schema["additionalProperties"])
        self.assertNotIn("command", schema["properties"])

    async def test_malformed_model_json_uses_fallback(self):
        response = await self.request_explanation("not JSON")

        self.assertEqual(response["source"], "fallback")
        self.assertIn("malformed", response["reason"].lower())
        self.assertIn("limits_not_configured", response)

    async def test_extra_actuator_field_is_rejected(self):
        response = await self.request_explanation(json.dumps({
            "explanation": "The schedule is ready.",
            "recommendations": [],
            "command": "STOP",
        }))

        self.assertEqual(response["source"], "fallback")
        self.assertNotIn("command", response)

    async def test_textual_relay_instruction_is_rejected(self):
        response = await self.request_explanation(json.dumps({
            "explanation": "The plan can be reviewed.",
            "recommendations": ["Stop the charger now."],
        }))

        self.assertEqual(response["source"], "fallback")
        self.assertIn("control instruction", response["reason"])

    async def test_configured_threshold_and_latest_readings_are_separated(self):
        main.SAFETY_THRESHOLDS = main.SafetyThresholds(
            battery_temperature_max_c=55,
        )
        main._latest_telemetry["BAY-01"] = main.TelemetryPayload(
            bay_id="BAY-01",
            battery_pct=25,
            temperature_c=48,
            source="http-simulator",
        ).model_dump()
        response = await self.request_explanation(
            json.dumps({
                "explanation": "The configured battery temperature maximum is 55 C.",
                "recommendations": [],
            }),
            bay_id="BAY-01",
        )

        self.assertEqual(response["source"], "ollama")
        self.assertEqual(response["observed_readings"]["battery_pct"], 25)
        self.assertEqual(response["observed_readings"]["temperature_c"], 48)
        self.assertEqual(response["configured_limits"], {"battery_temperature_max_c": 55.0})
        self.assertNotIn("battery_temperature_max_c", response["limits_not_configured"])

    async def test_observed_value_cannot_be_relabelled_as_a_configured_limit(self):
        main.SAFETY_THRESHOLDS = main.SafetyThresholds(
            battery_temperature_max_c=55,
        )
        main._latest_telemetry["BAY-01"] = main.TelemetryPayload(
            bay_id="BAY-01",
            temperature_c=60,
        ).model_dump()
        response = await self.request_explanation(
            json.dumps({
                "explanation": "The battery temperature limit is 60 C.",
                "recommendations": [],
            }),
            bay_id="BAY-01",
        )

        self.assertEqual(response["source"], "fallback")
        self.assertIn("differs from backend configuration", response["reason"])


if __name__ == "__main__":
    unittest.main()
