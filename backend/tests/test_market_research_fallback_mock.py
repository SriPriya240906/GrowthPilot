"""
Fallback test: Mock Ollama to verify the fix works when LLM is available.
This tests the complete pipeline without requiring Ollama.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import unittest
from unittest.mock import patch, MagicMock
from uuid import uuid4

from app.agents.specialists import market_research_node, collect_market_research
from app.llm.schemas import AgentFinding, AgentResponse
from app.services.workflow import _build_initial_state


class MockMarketResearchTest(unittest.TestCase):
    """Test Market Research agent with mocked Ollama and real Olostep data."""

    def test_market_research_with_mock_ollama_and_real_research(self):
        """
        Test the full market research pipeline:
        1. Real Olostep collection (mocked to avoid API calls)
        2. Mock Ollama with the new custom parsing handler
        3. Verify findings are produced and preserved
        """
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
        
        state = _build_initial_state(business, goal, execution_id=str(uuid4()))
        state["pending_tasks"] = ["market_research"]
        state["task_assignments"] = {
            "market_research": {
                "task_title": "Market Research",
                "assigned_task": "Research market trends",
                "expected_outputs": ["Findings"]
            }
        }
        
        # Mock Olostep research
        mock_research = {
            "status": "completed",
            "query": "specialty cafe market trends",
            "sources": [
                {
                    "url": "https://example.com/trends-1",
                    "title": "Market Trends 1",
                    "description": "Article about trends",
                    "markdown_content": "Premium dining growing at 22% annually in metros.",
                },
                {
                    "url": "https://example.com/trends-2",
                    "title": "Market Trends 2",
                    "description": "Article about reservations",
                    "markdown_content": "Reservation-based dining growing in Indian metros.",
                },
                {
                    "url": "https://example.com/trends-3",
                    "title": "Market Trends 3",
                    "description": "Article about preferences",
                    "markdown_content": "Working professionals prefer upscale casual dining.",
                },
            ],
            "credits_consumed": 15,
            "warning": None,
        }
        
        # Mock Ollama to return properly parsed JSON
        # This simulates what should happen when Ollama is working
        mock_ollama_json_response = """{
  "status": "completed",
  "summary": "Identified key market trends for weekday dining growth",
  "findings": [
    {
      "title": "Premium dining segment growth",
      "detail": "Premium casual dining segment in metros growing at 22% annually",
      "evidence_type": "verified",
      "source": "https://example.com/trends-1",
      "evidence_excerpt": "Premium dining growing at 22% annually in metros."
    },
    {
      "title": "Reservation-based dining opportunity",
      "detail": "Reservation-based dining growing in Indian metros presents growth opportunity",
      "evidence_type": "verified",
      "source": "https://example.com/trends-2",
      "evidence_excerpt": "Reservation-based dining growing in Indian metros."
    },
    {
      "title": "Professional target audience preference",
      "detail": "Working professionals increasingly prefer upscale casual dining experiences",
      "evidence_type": "assumption",
      "source": "https://example.com/trends-3",
      "evidence_excerpt": "Working professionals prefer upscale casual dining."
    }
  ],
  "outputs": [
    "Market opportunity: Premium dining segment growing 22% annually",
    "Channel: Reservation-based dining platforms emerging",
    "Target: Working professionals seeking upscale casual experiences"
  ],
  "sources": ["https://example.com/trends-1", "https://example.com/trends-2", "https://example.com/trends-3"]
}"""
        
        with patch("app.agents.specialists.collect_market_research", return_value=mock_research):
            with patch("app.llm.structured.get_chat_model") as mock_get_model:
                # Mock the LLM to return our JSON response
                mock_model = MagicMock()
                mock_response_msg = MagicMock()
                mock_response_msg.content = mock_ollama_json_response
                mock_model.invoke.return_value = mock_response_msg
                mock_get_model.return_value = mock_model
                
                # Execute market research node
                result = market_research_node(state)
                
                # Verify results
                mr_result = result["agent_results"]["market_research"]
                
                print("\n" + "="*70)
                print("MARKET RESEARCH RESULTS (Mocked Ollama)")
                print("="*70)
                print(f"Status: {mr_result['status']}")
                print(f"Summary: {mr_result['summary']}")
                print(f"Findings produced: {len(mr_result.get('findings', []))}")
                print(f"Outputs produced: {len(mr_result.get('outputs', []))}")
                print(f"Sources cited: {len(mr_result.get('sources', []))}")
                
                for i, f in enumerate(mr_result.get('findings', []), 1):
                    print(f"\nFinding {i}:")
                    print(f"  Title: {f.get('title')}")
                    print(f"  Type: {f.get('evidence_type')}")
                    print(f"  Source: {f.get('source', 'N/A')}")
                
                # Assertions
                self.assertEqual(mr_result["status"], "completed",
                               "Market Research should complete successfully")
                self.assertGreaterEqual(len(mr_result.get("findings", [])), 3,
                                      "Should have at least 3 findings from JSON response")
                self.assertGreater(len(mr_result.get("outputs", [])), 0,
                                 "Should have outputs")
                self.assertGreater(len(mr_result.get("sources", [])), 0,
                                 "Should cite sources")
                
                print(f"\n[PASS] Market Research Fix verified with mocked Ollama")


if __name__ == "__main__":
    unittest.main(verbosity=2)
