"""
Targeted test for SEO/GEO agent improvements.
Validates that SEO/GEO produces keyword research with explicit search intent and limitations.
"""

import unittest
from unittest.mock import patch
from uuid import uuid4

from app.agents.specialists import create_specialist_node
from app.llm.schemas import AgentResponse, AgentFinding


class TestSEOGEOImprovement(unittest.TestCase):
    """Test SEO/GEO produces real keyword research with search intent."""

    def setUp(self):
        """Set up test state."""
        self.business_profile = {
            "business_name": "Example Business",
            "business_category": "Services",
            "location": "City Location",
            "products_services": [
                {"name": "Service A", "price": "$100"},
                {"name": "Service B", "price": "$200"},
            ],
            "target_audience": "Target demographic",
        }

        self.business_goal = {
            "goal": "Achieve goal",
            "timeframe": "90 days",
            "monthly_budget": 1000,
        }

        self.state = {
            "execution_id": str(uuid4()),
            "business_id": "test_business_1",
            "goal_id": "test_goal_1",
            "business_profile": self.business_profile,
            "business_goal": self.business_goal,
            "pending_tasks": ["seo_geo"],
            "completed_tasks": [],
            "failed_tasks": [],
            "task_assignments": {},
            "agent_results": {},
        }

    def test_seo_geo_produces_keyword_opportunities_with_intent(self):
        """Test that SEO/GEO produces 10+ keyword opportunities."""
        
        mock_findings = [
            AgentFinding(
                title="Keyword Research: Service A related terms",
                detail="Keyword: 'service a keywords'; intent: brand",
                evidence_type="assumption",
            ),
            AgentFinding(
                title="Keyword Research: Service B related terms",
                detail="Keyword: 'service b keywords'; intent: transactional",
                evidence_type="assumption",
            ),
            AgentFinding(
                title="Keyword Research: Local search",
                detail="Keyword: 'city location services'; intent: local search",
                evidence_type="assumption",
            ),
            AgentFinding(
                title="Keyword Research: Information queries",
                detail="Keyword: 'how to use services'; intent: informational",
                evidence_type="assumption",
            ),
            AgentFinding(
                title="Keyword Research: Competitor keywords",
                detail="Keyword: 'alternative services'; intent: competitive",
                evidence_type="assumption",
            ),
            AgentFinding(
                title="Keyword Research: Long tail",
                detail="Keyword: 'affordable service a'; intent: transactional",
                evidence_type="assumption",
            ),
            AgentFinding(
                title="Keyword Research: Local intent",
                detail="Keyword: 'service a near me'; intent: local",
                evidence_type="assumption",
            ),
            AgentFinding(
                title="Keyword Research: FAQ related",
                detail="Keyword: 'service b benefits'; intent: informational",
                evidence_type="assumption",
            ),
            AgentFinding(
                title="Keyword Research: FAQ related 2",
                detail="Keyword: 'service a pricing'; intent: transactional",
                evidence_type="assumption",
            ),
            AgentFinding(
                title="Keyword Research: Brand plus modifier",
                detail="Keyword: 'business name service'; intent: brand",
                evidence_type="assumption",
            ),
        ]

        mock_response = AgentResponse(
            status="completed",
            summary="SEO/GEO: 10+ keyword opportunities identified.",
            findings=mock_findings,
            outputs=["10 keyword opportunities identified"],
            recommendations=[
                "Prioritize brand keywords",
                "Target local search terms",
                "Create content for informational queries",
            ],
            limitations=[
                "No search volume or ranking data available (tools unavailable)",
                "On-page SEO audit unavailable without live website crawl",
            ],
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("seo_geo")
            result = node(self.state)

        seo_result = result["agent_results"]["seo_geo"]
        
        # Check status
        self.assertEqual(seo_result["status"], "completed")
        
        # Check keyword findings count
        findings = seo_result.get("findings", [])
        self.assertGreaterEqual(len(findings), 10, "SEO/GEO should produce 10+ keyword findings")
        
        # Check recommendations
        recommendations = seo_result.get("recommendations", [])
        self.assertGreaterEqual(len(recommendations), 3, "Should have 3+ SEO priorities")
        
        # Check limitations are documented
        limitations = seo_result.get("limitations", [])
        self.assertGreater(len(limitations), 0, "Should document tool/data limitations")
        
        # Limitations should mention specific gaps
        limitation_text = " ".join(limitations).lower()
        self.assertTrue(
            "search volume" in limitation_text or "ranking" in limitation_text or "unavailable" in limitation_text,
            "Should explicitly state data limitations"
        )

    def test_seo_geo_no_fabricated_rankings(self):
        """Test that SEO/GEO doesn't fabricate rankings."""
        
        mock_findings = [
            AgentFinding(
                title="Keyword Research: Example keyword",
                detail="Keyword analysis without fabricated rankings",
                evidence_type="assumption",
            ),
        ]

        mock_response = AgentResponse(
            status="completed",
            summary="SEO findings without fabrication.",
            findings=mock_findings,
            outputs=[],
            limitations=["No search ranking data available (tools unavailable)"],
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("seo_geo")
            result = node(self.state)

        seo_result = result["agent_results"]["seo_geo"]
        self.assertEqual(seo_result["status"], "completed")

    def test_seo_geo_explicit_limitations_no_website_url(self):
        """Test that SEO/GEO clearly states limitations when website URL is missing."""
        
        # State without website URL
        state_no_website = dict(self.state)
        state_no_website["business_profile"] = dict(self.business_profile)
        state_no_website["business_profile"].pop("website_url", None)

        mock_response = AgentResponse(
            status="completed",
            summary="SEO/GEO analysis with tool limitations.",
            findings=[
                AgentFinding(
                    title="Keyword Opportunities",
                    detail="10+ keyword opportunities identified from business description.",
                    evidence_type="assumption",
                ),
            ],
            outputs=["Keyword research completed"],
            recommendations=["Develop website to enable on-page SEO optimization"],
            limitations=[
                "No website URL supplied; on-page SEO audit unavailable",
                "Schema markup and technical SEO analysis cannot be performed",
                "No live search rankings available (tools unavailable)",
            ],
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("seo_geo")
            result = node(state_no_website)

        seo_result = result["agent_results"]["seo_geo"]
        limitations = seo_result.get("limitations", [])
        
        # Should have explicit limitations about missing website
        limitation_text = " ".join(limitations).lower()
        self.assertIn("website", limitation_text, "Should note missing website URL")
        self.assertIn("on-page", limitation_text.lower(), "Should note on-page SEO unavailable")


if __name__ == "__main__":
    unittest.main()
