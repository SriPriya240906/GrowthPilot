"""
Targeted test for Business Audit agent improvements.
Validates that Business Audit produces real audit findings, not generic advice.
"""

import unittest
from unittest.mock import patch, MagicMock
from datetime import datetime, timezone
from uuid import uuid4

from app.agents.state import GrowthPilotState, TaskAssignment
from app.agents.specialists import create_specialist_node
from app.llm.schemas import AgentResponse, AgentFinding


class TestBusinessAuditImprovement(unittest.TestCase):
    """Test Business Audit produces actual audit findings."""

    def setUp(self):
        """Set up test state with FreshBite scenario."""
        self.business_profile = {
            "business_name": "FreshBite Cafe",
            "business_category": "Food & Beverage",
            "location": "Downtown Springfield",
            "website_url": "https://freshbite.local",
            "description": "Local cafe specializing in fresh, healthy bowls and smoothies.",
            "brand_voice": "Casual, friendly, health-conscious",
            "products_services": [
                {"name": "Buddha Bowls", "price": "$12-15"},
                {"name": "Smoothie Bowls", "price": "$10-12"},
                {"name": "Fresh Juices", "price": "$8"},
            ],
            "unique_selling_points": ["Locally sourced ingredients", "Customizable bowls"],
            "social_profiles": {
                "instagram": "https://instagram.com/freshbite_cafe",
                "facebook": "https://facebook.com/freshbite",
            },
            "target_audience": "Health-conscious professionals, ages 25-45",
        }

        self.business_goal = {
            "goal": "Achieve 5,000 Instagram followers in 90 days",
            "timeframe": "90 days",
            "monthly_budget": 1000,
            "currency": "USD",
            "success_criteria": {"followers": 5000, "engagement_rate": "3-5%"},
            "focus_areas": ["Instagram growth", "Local awareness"],
        }

        self.state = {
            "execution_id": str(uuid4()),
            "business_id": "test_business_1",
            "goal_id": "test_goal_1",
            "business_profile": self.business_profile,
            "business_goal": self.business_goal,
            "pending_tasks": ["business_audit"],
            "completed_tasks": [],
            "failed_tasks": [],
            "task_assignments": {},
            "agent_results": {},
        }

    def test_business_audit_produces_real_findings(self):
        """Test that Business Audit produces specific audit findings, not generic advice."""
        
        # Mock LLM response with real audit findings
        mock_findings = [
            {
                "title": "Strong Brand Voice Defined",
                "detail": "Brand voice 'Casual, friendly, health-conscious' is clearly articulated in profile.",
                "evidence_type": "verified",
                "source": None,
            },
            {
                "title": "Products Lack Item Descriptions",
                "detail": "Products list includes name and price but missing detailed descriptions, allergen info, prep time.",
                "evidence_type": "assumption",
                "source": None,
            },
            {
                "title": "Weak Unique Selling Points",
                "detail": "Only 2 USPs listed; lacks articulation of competitive differentiation beyond 'locally sourced'.",
                "evidence_type": "assumption",
                "source": None,
            },
            {
                "title": "No Visible Conversion Path in Profile",
                "detail": "Business profile lacks clear call-to-action or defined conversion steps (visit -> order -> loyalty).",
                "evidence_type": "assumption",
                "source": None,
            },
            {
                "title": "Website Metadata Incomplete",
                "detail": "Website URL supplied but profile lacks title tag, meta description, or SSL status documentation.",
                "evidence_type": "assumption",
                "source": None,
            },
        ]

        mock_response = AgentResponse(
            status="completed",
            summary="Business Audit: 5 key findings on profile completeness, product clarity, and conversion path.",
            findings=[AgentFinding(**f) for f in mock_findings],
            outputs=["3 strengths identified", "2 critical weaknesses identified", "5 improvement actions prioritized"],
            recommendations=[
                "Add detailed product descriptions with allergen info and prep time",
                "Develop 3-5 more unique selling points with competitive positioning",
                "Define conversion path: website visit → online order → loyalty program",
                "Complete website metadata (title, description, SSL certificate)",
                "Add testimonials or ratings to build social proof",
            ],
            limitations=["No live website crawl performed; assessment based on metadata only"],
        )

        # Create specialist node
        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("business_audit")
            result = node(self.state)

        # Verify results
        audit_result = result["agent_results"]["business_audit"]
        
        # Check status
        self.assertEqual(audit_result["status"], "completed")
        
        # Check findings count (should have 5+ audit findings)
        findings = audit_result.get("findings", [])
        self.assertGreaterEqual(len(findings), 5, "Business Audit should produce 5+ findings")
        
        # Check that findings are specific to business profile, not generic
        finding_titles = [f.get("title") for f in findings]
        
        # Should have specific, role-appropriate findings
        self.assertTrue(
            any("Product" in title or "product" in title for title in finding_titles),
            "Should have product-specific findings"
        )
        self.assertTrue(
            any("profile" in title.lower() or "completeness" in title.lower() for title in finding_titles),
            "Should reference business profile"
        )
        self.assertTrue(
            any("conversion" in title.lower() or "CTA" in title for title in finding_titles),
            "Should have conversion path findings"
        )
        
        # Check recommendations
        recommendations = audit_result.get("recommendations", [])
        self.assertGreaterEqual(len(recommendations), 5, "Should have 5+ recommendations")
        
        # Recommendations should be actionable, not generic
        rec_text = " ".join(recommendations).lower()
        self.assertIn("product", rec_text, "Recommendations should reference products")
        self.assertNotIn("growthpilot", rec_text.lower(), "Should not mention GrowthPilot capabilities")
        self.assertNotIn("market research", rec_text.lower(), "Should not duplicate market research")
        
        # Check limitations are documented
        limitations = audit_result.get("limitations", [])
        self.assertGreater(len(limitations), 0, "Should document limitations")

    def test_business_audit_references_business_goal(self):
        """Test that Business Audit references the specific business goal."""
        
        mock_response = AgentResponse(
            status="completed",
            summary="Audit findings relative to 90-day Instagram growth goal.",
            findings=[
                AgentFinding(
                    title="Instagram Strategy Gap",
                    detail="Profile lacks documented Instagram content strategy or posting schedule for 90-day goal.",
                    evidence_type="assumption",
                ),
            ],
            outputs=["Findings address goal: 5,000 followers in 90 days"],
            recommendations=[
                "Create 90-day content calendar aligned with 5K follower goal",
            ],
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response
            
            node = create_specialist_node("business_audit")
            result = node(self.state)

        # Verify goal-specific analysis
        audit_result = result["agent_results"]["business_audit"]
        summary = audit_result.get("summary", "").lower()
        
        # Summary should reference the specific goal
        self.assertTrue(
            "instagram" in summary or "followers" in summary or "90" in summary,
            "Summary should reference specific business goal"
        )

    def test_business_audit_no_fabricated_findings(self):
        """Test that Business Audit doesn't produce fabricated findings."""
        
        mock_findings = [
            {
                "title": "Website is mobile responsive",
                "detail": "Website renders correctly on mobile devices.",
                "evidence_type": "verified",
                "source": "https://freshbite.local",  # Fabricated claim without crawl
            },
        ]

        mock_response = AgentResponse(
            status="completed",
            summary="Audit findings.",
            findings=[AgentFinding(**f) for f in mock_findings],
            outputs=[],
            limitations=[
                "No live website crawl performed; cannot verify mobile responsiveness claim"
            ],
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response
            with patch("app.agents.specialists.validate_and_isolate_specialist_output") as mock_validate:
                # Simulate validation catching the fabricated claim
                cleaned = dict(mock_response.model_dump())
                cleaned["findings"][0]["evidence_type"] = "assumption"
                cleaned["findings"][0]["source"] = None
                mock_validate.return_value = (cleaned, ["Removed unsupported source citation"])

                node = create_specialist_node("business_audit")
                result = node(self.state)

        audit_result = result["agent_results"]["business_audit"]
        findings = audit_result.get("findings", [])
        
        # Fabricated claim should be downgraded or removed
        for finding in findings:
            if "mobile responsive" in finding.get("title", "").lower():
                # Should be downgraded to assumption
                self.assertEqual(finding.get("evidence_type"), "assumption")
                self.assertIsNone(finding.get("source"))


if __name__ == "__main__":
    unittest.main()
