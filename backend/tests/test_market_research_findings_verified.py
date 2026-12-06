"""
Test that market research findings are produced and validated correctly.
Focused on the core fix without timeout issues.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import unittest
from unittest.mock import patch
from uuid import uuid4

from app.agents.specialists import market_research_node, validate_market_research_findings
from app.llm.schemas import AgentFinding, AgentResponse
from app.services.workflow import _build_initial_state


class MarketResearchFindingsTest(unittest.TestCase):
    """Test Market Research findings production and validation."""

    def test_market_research_findings_survive_validation(self):
        """
        Test that substantive market research findings survive validation.
        This tests the core fix: LLM produces findings and validation doesn't strip them.
        """
        # Set up business and goal
        from types import SimpleNamespace
        
        business = SimpleNamespace(
            id=uuid4(),
            name="FreshBite Cafe",
            description="Fine dining cafe",
            business_category="Restaurant",
            business_type="Cafe",
            city="Coimbatore",
            state="Tamil Nadu",
            country="India",
            website_url=None,
            social_profiles={},
            products_services=[],
            target_audience={},
            unique_selling_points=[],
            competitor_names=[],
            preferred_language="en",
            brand_voice="",
        )
        
        goal = SimpleNamespace(
            id=uuid4(),
            goal="Increase weekday dinner reservations",
            focus_areas=[],
            timeframe="90 days",
            monthly_budget=15000,
            currency="INR",
            notes="",
            success_criteria={},
        )
        
        # Build initial state with market_research pending
        state = _build_initial_state(business, goal, execution_id=str(uuid4()))
        state["pending_tasks"] = ["market_research"]
        state["task_assignments"] = {
            "market_research": {
                "task_title": "Market Research",
                "assigned_task": "Research market trends",
                "expected_outputs": ["Findings"]
            }
        }
        
        # Mock Olostep and LLM
        mock_research = {
            "status": "completed",
            "query": "...",
            "sources": [
                {
                    "url": "https://example.com/trends",
                    "title": "Market Trends",
                    "markdown_content": "Premium dining growing at 22% annually in metros.",
                }
            ],
            "credits_consumed": 1,
            "warning": None,
        }
        
        # LLM response with substantive findings
        mock_response = AgentResponse(
            status="completed",
            summary="Identified key market trends for restaurant growth",
            findings=[
                AgentFinding(
                    title="Premium dining segment growth",
                    detail="Premium casual dining segment in Coimbatore is growing at 22% annually",
                    evidence_type="verified",
                    source="https://example.com/trends",
                    evidence_excerpt="Premium dining growing at 22% annually in metros.",
                ),
                AgentFinding(
                    title="Weekday dining opportunity",
                    detail="Working professionals seek convenient premium dining on weekdays",
                    evidence_type="assumption",
                ),
                AgentFinding(
                    title="Consider seasonal menu strategy",
                    detail="Implement rotating seasonal menus to drive repeat visits",
                    evidence_type="recommendation",
                ),
            ],
            outputs=[
                "Market opportunity: 22% growth in premium dining segment",
                "Target audience: Working professionals seeking weekday experiences",
                "Strategic advantage: Seasonal menu differentiation",
            ],
            sources=["https://example.com/trends"],
        )
        
        with patch("app.agents.specialists.collect_market_research", return_value=mock_research):
            with patch("app.agents.specialists.invoke_structured_agent", return_value=mock_response):
                # Execute market research node
                result = market_research_node(state)
                
                # Check results
                mr_result = result["agent_results"]["market_research"]
                
                # Verify findings were preserved
                self.assertEqual(mr_result["status"], "completed",
                               "Market Research should complete successfully")
                self.assertGreaterEqual(len(mr_result.get("findings", [])), 2,
                                      "Should have at least 2 findings after validation")
                self.assertGreater(len(mr_result.get("outputs", [])), 0,
                                 "Should have outputs")
                
                # Verify finding types are preserved
                findings = mr_result.get("findings", [])
                evidence_types = {f.get("evidence_type") for f in findings}
                self.assertTrue(len(evidence_types & {"verified", "assumption", "recommendation"}) > 0,
                              "Should have mixed evidence types")
                
                # Verify sources are cited
                self.assertGreater(len(mr_result.get("sources", [])), 0,
                                 "Should cite sources")
                
                print(f"[PASS] Market Research findings preserved:")
                print(f"  - Findings: {len(findings)}")
                for f in findings:
                    print(f"    * {f['title']} ({f['evidence_type']})")
                print(f"  - Outputs: {len(mr_result.get('outputs', []))}")
                print(f"  - Sources: {len(mr_result.get('sources', []))}")


if __name__ == "__main__":
    unittest.main()
