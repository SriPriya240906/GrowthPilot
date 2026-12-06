"""
Targeted test for Performance Optimization agent improvements.
Validates strict separation of measured metrics, baselines, benchmarks, and proposed KPIs.
"""

import unittest
from unittest.mock import patch
from uuid import uuid4

from app.agents.specialists import create_specialist_node
from app.llm.schemas import AgentResponse


class TestPerformanceOptimizationImprovement(unittest.TestCase):
    """Test Performance Optimization strictly separates metric categories."""

    def setUp(self):
        """Set up test state."""
        self.business_profile = {
            "business_name": "Example Business",
        }

        self.business_goal = {
            "goal": "Achieve goal in timeframe",
            "timeframe": "90 days",
            "monthly_budget": 1000,
        }

        self.state = {
            "execution_id": str(uuid4()),
            "business_id": "test_business_1",
            "goal_id": "test_goal_1",
            "business_profile": self.business_profile,
            "business_goal": self.business_goal,
            "pending_tasks": ["performance_optimization"],
            "completed_tasks": [],
            "failed_tasks": [],
            "task_assignments": {},
            "agent_results": {
                "strategy": {"agent": "strategy", "status": "completed"},
                "campaign_execution": {
                    "agent": "campaign_execution",
                    "status": "completed",
                    "campaign_plan": {"execution_state": "awaiting_approval"},
                },
            },
            "approval_status": "awaiting_approval",
        }

    def test_performance_optimization_separates_metric_types(self):
        """Test that Performance Optimization strictly separates metric types."""
        
        performance_report = {
            "measured_metrics": {},  # Empty - no analytics connected
            "user_supplied_baselines": {
                "goal": "Achieve goal in timeframe",
                "timeframe": "90 days",
                "monthly_budget": 1000,
            },
            "industry_benchmarks": [
                "Engagement rate 3-8% (Hootsuite 2024)",
                "Follower growth 50-200/month new brand (Sprout Social)",
                "Video completion rate 60-80% (Meta Research)",
            ],
            "proposed_kpis": [
                "Monthly goal progress: achievement / timeframe",
                "Engagement rate: interactions / impressions (target: 3-5%)",
                "Content consistency: content_pieces / period",
            ],
            "kpi_comparisons": [
                "Goal progress: current=unknown vs target=aligned",
                "Engagement: current=unknown vs target=industry benchmark",
            ],
            "optimization_hypotheses": [
                "High-performing content outperforms generic content",
                "Consistent schedule increases algorithm visibility",
            ],
            "measurement_requirements": [
                "Analytics integration for campaign metrics",
                "Platform insights for engagement and growth",
                "Manual tracking for content adherence",
            ],
        }

        mock_response = AgentResponse(
            status="completed",
            summary="Performance Optimization: Measurement plan with separated metrics.",
            findings=[],
            outputs=[
                "Measurement plan: separated metrics into 4 categories",
            ],
            recommendations=[],
            limitations=[
                "Live campaign analytics integrations are unavailable; measured performance metrics cannot be verified yet.",
            ],
            performance_report=performance_report,
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("performance_optimization")
            result = node(self.state)

        perf_result = result["agent_results"]["performance_optimization"]
        
        # Check status
        self.assertEqual(perf_result["status"], "completed")
        
        # Check performance_report structure
        report = perf_result.get("performance_report", {})
        self.assertIsNotNone(report)
        
        # Verify separation of metric types
        self.assertIn("measured_metrics", report)
        self.assertIn("user_supplied_baselines", report)
        self.assertIn("industry_benchmarks", report)
        self.assertIn("proposed_kpis", report)
        
        # Verify separation: measured_metrics should be empty when analytics unavailable
        measured = report.get("measured_metrics", {})
        self.assertEqual(measured, {}, "measured_metrics should be empty when analytics unavailable")
        
        # Verify baselines copied from goal
        baselines = report.get("user_supplied_baselines", {})
        self.assertGreater(len(baselines), 0, "Should have user-supplied baselines from goal")
        
        # Verify benchmarks are strings
        benchmarks = report.get("industry_benchmarks", [])
        self.assertGreater(len(benchmarks), 0, "Should have industry benchmarks")
        for benchmark in benchmarks:
            self.assertIsInstance(benchmark, str, f"Benchmark should be string, got {type(benchmark)}")
        
        # Verify KPIs are strings
        kpis = report.get("proposed_kpis", [])
        self.assertGreaterEqual(len(kpis), 3, "Should have 3+ proposed KPIs")
        for kpi in kpis:
            self.assertIsInstance(kpi, str, f"KPI should be string, got {type(kpi)}")

    def test_performance_optimization_no_measured_without_analytics(self):
        """Test that measured_metrics stays empty when analytics unavailable."""
        
        performance_report = {
            "measured_metrics": {},  # Correct: empty
            "user_supplied_baselines": {"goal": "example goal"},
            "industry_benchmarks": ["Sample benchmark"],
            "proposed_kpis": ["Sample KPI"],
        }

        mock_response = AgentResponse(
            status="completed",
            summary="Performance report.",
            findings=[],
            outputs=[],
            recommendations=[],
            performance_report=performance_report,
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("performance_optimization")
            result = node(self.state)

        perf_result = result["agent_results"]["performance_optimization"]
        report = perf_result.get("performance_report", {})
        measured = report.get("measured_metrics", {})
        
        # Measured metrics should be empty when no analytics
        self.assertEqual(measured, {}, "measured_metrics should be empty without analytics")

    def test_performance_optimization_includes_measurement_requirements(self):
        """Test that Performance Optimization includes tracking requirements."""
        
        performance_report = {
            "measured_metrics": {},
            "user_supplied_baselines": {"goal": "example goal"},
            "industry_benchmarks": [],
            "proposed_kpis": [
                "Goal progress metric",
            ],
            "measurement_requirements": [
                "Analytics tool integration required",
                "Platform insights access needed",
                "Manual spreadsheet tracking",
            ],
        }

        mock_response = AgentResponse(
            status="completed",
            summary="Measurement plan with requirements.",
            findings=[],
            outputs=[],
            recommendations=[],
            performance_report=performance_report,
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("performance_optimization")
            result = node(self.state)

        perf_result = result["agent_results"]["performance_optimization"]
        report = perf_result.get("performance_report", {})
        
        # Should have measurement requirements
        requirements = report.get("measurement_requirements", [])
        self.assertGreater(len(requirements), 0, "Should document measurement requirements")
        for req in requirements:
            self.assertIsInstance(req, str, f"Requirement should be string, got {type(req)}")

    def test_performance_optimization_links_kpis_to_goal(self):
        """Test that Performance Optimization links proposed KPIs to business goal."""
        
        performance_report = {
            "measured_metrics": {},
            "user_supplied_baselines": {"goal": "Achieve goal in timeframe", "timeframe": "90 days"},
            "industry_benchmarks": [],
            "proposed_kpis": [
                "Goal progress: achievement / timeframe",
                "Goal alignment metric",
            ],
            "optimization_hypotheses": [
                "Consistent execution improves goal achievement",
            ],
        }

        mock_response = AgentResponse(
            status="completed",
            summary="KPIs aligned with business goal.",
            findings=[],
            outputs=[],
            recommendations=[],
            performance_report=performance_report,
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("performance_optimization")
            result = node(self.state)

        perf_result = result["agent_results"]["performance_optimization"]
        report = perf_result.get("performance_report", {})
        
        # Check KPIs reference goal
        kpis = report.get("proposed_kpis", [])
        kpi_text = " ".join(kpis).lower()
        
        # Should reference goal alignment
        self.assertTrue(
            "goal" in kpi_text or "achievement" in kpi_text,
            "KPIs should link to business goal"
        )


if __name__ == "__main__":
    unittest.main()
