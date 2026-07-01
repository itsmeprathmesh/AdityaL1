from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))

from suryawatch_ai.export_public import export_public_data
from suryawatch_ai.features import add_rule_features, classify_risk_level, detect_flare_rows


class PipelineProductTests(unittest.TestCase):
    def test_feature_columns_match_ps15_contract(self) -> None:
        combined = pd.DataFrame(
            {
                "timestamp": pd.date_range("2026-01-18T00:00:00", periods=80, freq="min"),
                "solexs_signal": [1.0] * 40 + [1.1 + (i * 0.08) for i in range(40)],
                "hel1os_signal": [0.5] * 70 + [4.0, 4.8, 5.2, 4.4, 3.8, 3.0, 2.2, 1.8, 1.2, 0.8],
            }
        )

        features = add_rule_features(combined)

        expected = {
            "solexs_rise_rate",
            "hel1os_rise_rate",
            "solexs_rolling_mean",
            "hel1os_rolling_mean",
            "hel1os_spike_score",
            "solexs_signal_ratio",
            "hel1os_signal_ratio",
            "combined_risk_score",
        }
        self.assertTrue(expected.issubset(features.columns))
        self.assertTrue(features["combined_risk_score"].between(0, 1).all())

    def test_detector_uses_requested_risk_thresholds_and_lead_times(self) -> None:
        self.assertEqual(classify_risk_level(0.40), ("Low", "No immediate flare risk"))
        self.assertEqual(classify_risk_level(0.41), ("Medium", "30-60 minutes"))
        self.assertEqual(classify_risk_level(0.71), ("High", "15-30 minutes"))

        features = pd.DataFrame(
            {
                "timestamp": ["2026-01-18T00:00:00", "2026-01-18T00:01:00"],
                "solexs_signal": [2.0, 6.0],
                "hel1os_signal": [1.0, 8.0],
                "solexs_rise_rate": [0.0, 2.0],
                "hel1os_rise_rate": [0.0, 4.0],
                "solexs_signal_ratio": [1.0, 3.0],
                "hel1os_signal_ratio": [1.0, 5.0],
                "hel1os_spike_score": [0.0, 5.0],
                "combined_risk_score": [0.1, 0.9],
            }
        )

        catalog = detect_flare_rows(features)

        self.assertEqual(
            list(catalog.columns)[:6],
            ["timestamp", "flare_probability", "risk_level", "predicted_class", "lead_time", "reason"],
        )
        self.assertEqual(catalog.iloc[-1]["risk_level"], "High")
        self.assertEqual(catalog.iloc[-1]["lead_time"], "15-30 minutes")

    def test_public_export_writes_metadata_and_json_payloads(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            outputs = root / "outputs"
            public = root / "public" / "data"
            mirror = root / "frontend" / "public" / "data"
            outputs.mkdir(parents=True)

            pd.DataFrame(
                {
                    "timestamp": ["2026-01-18T00:00:00"],
                    "solexs_signal": [1.0],
                    "hel1os_signal": [2.0],
                    "combined_risk_score": [0.45],
                }
            ).to_csv(outputs / "combined_xray_features.csv", index=False)
            pd.DataFrame(
                {
                    "timestamp": ["2026-01-18T00:00:00"],
                    "flare_probability": [0.45],
                    "risk_level": ["Medium"],
                    "predicted_class": ["C-Class Watch"],
                    "lead_time": ["30-60 minutes"],
                    "reason": ["Soft X-ray signal is rising."],
                }
            ).to_csv(outputs / "flare_catalog.csv", index=False)

            export_public_data(
                outputs_dir=outputs,
                public_data_dir=public,
                frontend_public_data_dir=mirror,
                raw_solexs_zip_dir=root / "data" / "raw_zips" / "solexs",
                raw_hel1os_zip_dir=root / "data" / "raw_zips" / "hel1os",
            )

            metadata = json.loads((public / "metadata.json").read_text(encoding="utf-8"))
            self.assertEqual(metadata["project_name"], "SuryaWatch AI")
            self.assertEqual(metadata["problem_statement"], "PS15")
            self.assertIn("excluded from GitHub/Vercel", metadata["note_about_raw_data"])
            self.assertTrue((public / "combined_xray_features.json").exists())
            self.assertTrue((mirror / "flare_catalog.json").exists())


if __name__ == "__main__":
    unittest.main()
