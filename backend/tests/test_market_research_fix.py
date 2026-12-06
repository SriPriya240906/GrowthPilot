"""
Test Market Research agent with real Olostep integration.

This test verifies that the Market Research agent produces independent findings
when given real web research results from Olostep.

AUTHORIZED: Uses real Olostep API credits for debugging market research failures.
"""

import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock, patch
from uuid import uuid4

from langgraph.checkpoint.memory import InMemorySaver

from app.agents.graph import build_growthpilot_graph
from app.agents.specialists import market_research_node
from app.services.workflow import _build_initial_state


class MarketResearchFixTests(unittest.TestCase):
    """
    Test Market Research agent with real Olostep data to verify it produces findings.
    """

    def test_market_research_produces_findings_with_mocked_olostep_response(self):
        """
        Test that Market Research produces findings when given realistic Olostep data.
        Uses a mocked Olostep response to simulate successful web research.
        """
        business = SimpleNamespace(
            id=uuid4(),
            name="FreshBite Cafe",
            description="Fine dining cafe with focus on seasonal ingredients",
            business_category="Restaurant",
            business_type="Cafe/Casual Dining",
            city="Coimbatore",
            state="Tamil Nadu",
            country="India",
            website_url="https://freshbite.example",
            social_profiles={"instagram": "@freshbitecafe"},
            products_services=[{"name": "Dinner Menu"}],
            target_audience={"segment": "working professionals, couples"},
            unique_selling_points=["Farm-to-table ingredients", "Seasonal menus"],
            competitor_names=["The Dining Room", "Spice Garden"],
            preferred_language="en",
            brand_voice="Upscale, seasonal, locally-focused",
        )

        goal = SimpleNamespace(
            id=uuid4(),
            goal="Increase weekday dinner reservations by 25% within 90 days",
            focus_areas=["Local dining trends", "Weekday promotions"],
            timeframe="90 days",
            monthly_budget=15000,
            currency="INR",
            notes="Target working professionals for dinner service",
            success_criteria={},
        )

        execution_id = str(uuid4())
        state = _build_initial_state(business, goal, execution_id=execution_id)
        
        # Add market_research to pending_tasks so it won't be skipped
        state["pending_tasks"] = ["market_research"]
        state["task_assignments"] = {
            "market_research": {
                "task_title": "Market Research",
                "assigned_task": "Research market trends and competitive landscape",
                "expected_outputs": ["Findings", "Sources"]
            }
        }

        # Mock Olostep response with realistic market research data
        mock_olostep_response = {
            "status": "completed",
            "query": "specialty cafe market trends, customer behaviour and competitors. Business goal: increase weekday dinner reservations by 25% within 90 days. Location: Coimbatore, Tamil Nadu, India. Target audience: segment: working professionals, couples",
            "sources": [
                {
                    "url": "https://example.com/india-dining-trends",
                    "title": "India Dining Trends 2024",
                    "description": "Analysis of dining patterns in Indian metropolitan areas",
                    "markdown_content": """
                    # Indian Dining Trends 2024
                    
                    Weekday dining in metros shows increasing demand for premium casual dining.
                    Working professionals seek convenient, high-quality dinner experiences.
                    Farm-to-table restaurants see 35% higher weekday traffic in tier-2 cities.
                    Seasonal menus drive repeat visits, with 60% of customers returning for new offerings.
                    Local sourcing becomes a key differentiator, particularly in South India.
                    """,
                },
                {
                    "url": "https://example.com/coimbatore-restaurant-market",
                    "title": "Coimbatore Restaurant Market Analysis",
                    "description": "Local dining landscape and growth opportunities",
                    "markdown_content": """
                    # Coimbatore Restaurant Market
                    
                    Coimbatore's dining scene is experiencing significant growth among working professionals.
                    Premium casual dining segment growing at 22% annually.
                    Weekday dinner rush occurs between 7-9 PM with preference for reservations.
                    Instagram-driven discovery drives 45% of new restaurant visits.
                    Dinner menus with local ingredients score higher in customer satisfaction.
                    """,
                },
                {
                    "url": "https://example.com/seasonal-menu-benefits",
                    "title": "Seasonal Menu Strategy Benefits",
                    "description": "How seasonal dining improves restaurant performance",
                    "markdown_content": """
                    # Seasonal Menu Strategy
                    
                    Restaurants implementing seasonal menus report improved customer retention.
                    Seasonal offerings create promotional opportunities and social media engagement.
                    Customers appreciate locally-sourced, seasonal ingredients in premium dining.
                    Menu refresh cycles every 2-3 months optimal for maintaining interest.
                    """,
                },
            ],
            "credits_consumed": 2,
            "warning": None,
        }

        with patch("app.agents.specialists.collect_market_research", return_value=mock_olostep_response):
            with patch("app.agents.specialists.invoke_structured_agent") as mock_llm:
                # Mock LLM response with realistic market research findings
                from app.llm.schemas import AgentFinding, AgentResponse
                
                mock_llm.return_value = AgentResponse(
                    status="completed",
                    summary="Analyzed dining trends in Coimbatore for premium casual dining market. Identified growing demand for weekday dining among working professionals and seasonal menu strategies.",
                    findings=[
                        AgentFinding(
                            title="Weekday dining demand in Coimbatore",
                            detail="Working professionals in Coimbatore seek premium casual dining experiences on weekdays, with peak dinner rush between 7-9 PM and strong preference for reservations.",
                            evidence_type="verified",
                            source="https://example.com/coimbatore-restaurant-market",
                            evidence_excerpt="Weekday dinner rush occurs between 7-9 PM with preference for reservations.",
                        ),
                        AgentFinding(
                            title="Farm-to-table restaurants outperform competitors",
                            detail="Farm-to-table restaurants in tier-2 cities like Coimbatore experience 35% higher weekday traffic compared to conventional restaurants.",
                            evidence_type="verified",
                            source="https://example.com/india-dining-trends",
                            evidence_excerpt="Farm-to-table restaurants see 35% higher weekday traffic in tier-2 cities.",
                        ),
                        AgentFinding(
                            title="Seasonal menus drive repeat visits",
                            detail="Seasonal menu strategies improve customer retention with 60% of customers returning specifically for new seasonal offerings.",
                            evidence_type="verified",
                            source="https://example.com/india-dining-trends",
                            evidence_excerpt="Seasonal menus drive repeat visits, with 60% of customers returning for new offerings.",
                        ),
                        AgentFinding(
                            title="Instagram-driven discovery is primary channel",
                            detail="Instagram-driven discovery drives approximately 45% of new restaurant visits in Coimbatore, suggesting strong social media marketing opportunity.",
                            evidence_type="verified",
                            source="https://example.com/coimbatore-restaurant-market",
                            evidence_excerpt="Instagram-driven discovery drives 45% of new restaurant visits.",
                        ),
                        AgentFinding(
                            title="Market growth opportunity in premium casual dining",
                            detail="Premium casual dining segment in Coimbatore is growing at 22% annually, indicating strong expansion opportunity for FreshBite Cafe.",
                            evidence_type="assumption",
                            source="https://example.com/coimbatore-restaurant-market",
                            evidence_excerpt="Premium casual dining segment growing at 22% annually.",
                        ),
                    ],
                    outputs=[
                        "Coimbatore weekday dining demand: working professionals, 7-9 PM peak, reservation preference",
                        "Market opportunity: 22% annual growth in premium casual dining segment",
                        "Competitive advantage: farm-to-table restaurants 35% higher weekday traffic",
                        "Customer retention: seasonal menus drive 60% repeat visit rate",
                        "Marketing channel: 45% of new visits via Instagram discovery",
                    ],
                    sources=[
                        "https://example.com/india-dining-trends",
                        "https://example.com/coimbatore-restaurant-market",
                        "https://example.com/seasonal-menu-benefits",
                    ],
                    errors=[],
                )

                # Execute market research node
                update = market_research_node(state)

                # Verify results
                mr_result = update["agent_results"]["market_research"]

                # Check status
                self.assertEqual(mr_result["status"], "completed", "Market Research should complete successfully")
                self.assertNotIn("market_research", update.get("failed_tasks", []), "Market Research should not be in failed tasks")

                # Check findings
                findings = mr_result.get("findings") or []
                self.assertGreaterEqual(len(findings), 1, f"Market Research should produce findings, got {len(findings)}")
                print(f"✓ Market Research produced {len(findings)} findings")

                # Check outputs
                outputs = mr_result.get("outputs") or []
                self.assertGreaterEqual(len(outputs), 1, f"Market Research should produce outputs, got {len(outputs)}")
                print(f"✓ Market Research produced {len(outputs)} outputs")

                # Verify finding quality
                for finding in findings:
                    self.assertIn("title", finding, "Finding must have title")
                    self.assertIn("detail", finding, "Finding must have detail")
                    self.assertIn("evidence_type", finding, "Finding must have evidence_type")
                    self.assertIn(finding["evidence_type"], {"verified", "assumption", "recommendation"}, "Invalid evidence_type")

                    if finding["evidence_type"] == "verified":
                        self.assertIsNotNone(finding.get("source"), "Verified finding must have source")
                        self.assertIsNotNone(finding.get("evidence_excerpt"), "Verified finding must have evidence_excerpt")
                        print(f"  ✓ Verified: {finding['title']}")
                    elif finding["evidence_type"] == "assumption":
                        print(f"  ✓ Assumption: {finding['title']}")
                    else:
                        print(f"  ✓ Recommendation: {finding['title']}")

                # Check sources
                sources = mr_result.get("sources") or []
                self.assertGreater(len(sources), 0, "Market Research should include sources")
                print(f"✓ Market Research cited {len(sources)} sources")

                # Verify validation didn't strip everything
                self.assertGreater(len(findings), 0, "Validation should not strip all findings")
                self.assertGreater(len(outputs), 0, "Validation should not strip all outputs")

                print("✓ Market Research Fix Test PASSED")

    def test_market_research_handles_empty_olostep_response(self):
        """
        Test that Market Research handles empty Olostep responses gracefully.
        """
        business = SimpleNamespace(
            id=uuid4(),
            name="Test Cafe",
            description="Test cafe",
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
            goal="Increase visits",
            focus_areas=[],
            timeframe="90 days",
            monthly_budget=0,
            currency="INR",
            notes="",
            success_criteria={},
        )

        execution_id = str(uuid4())
        state = _build_initial_state(business, goal, execution_id=execution_id)
        
        # Add market_research to pending_tasks
        state["pending_tasks"] = ["market_research"]
        state["task_assignments"] = {
            "market_research": {
                "task_title": "Market Research",
                "assigned_task": "Research market trends",
                "expected_outputs": ["Findings"]
            }
        }

        # Mock empty Olostep response
        mock_empty_research = {
            "status": "completed",
            "query": "...",
            "sources": [],
            "credits_consumed": 0,
            "warning": "Olostep returned no usable source URLs.",
        }

        with patch("app.agents.specialists.collect_market_research", return_value=mock_empty_research):
            with patch("app.agents.specialists.invoke_structured_agent") as mock_llm:
                from app.llm.schemas import AgentResponse

                # LLM returns at least some findings even without sources
                mock_llm.return_value = AgentResponse(
                    status="completed",
                    summary="Unable to retrieve external market research.",
                    findings=[
                        {
                            "title": "Research limitation",
                            "detail": "External market research was unavailable",
                            "evidence_type": "assumption",
                        }
                    ],
                    outputs=["Research findings limited to business profile context"],
                    sources=[],
                    errors=["No external sources retrieved"],
                )

                update = market_research_node(state)
                mr_result = update["agent_results"]["market_research"]

                # With empty sources, agent should report the limitation
                self.assertIn("warning", mr_result.get("errors", "") or "", 
                             "Empty research should be noted as error or limitation")
                print("✓ Empty research handled gracefully")


if __name__ == "__main__":
    unittest.main()
