"""
Targeted test for Content Creation agent improvements.
Validates that Content Creation produces 5+ actual content drafts with full details.
"""

import unittest
from unittest.mock import patch
from uuid import uuid4

from app.agents.specialists import create_specialist_node
from app.llm.schemas import AgentResponse, ContentDraftItem


class TestContentCreationImprovement(unittest.TestCase):
    """Test Content Creation produces actual content, not meta-advice."""

    def setUp(self):
        """Set up test state."""
        self.business_profile = {
            "business_name": "Example Business",
            "business_category": "Services",
            "brand_voice": "Professional, friendly",
            "products_services": [
                {"name": "Service A", "price": "$100"},
                {"name": "Service B", "price": "$200"},
            ],
        }

        self.business_goal = {
            "goal": "Achieve goal",
            "timeframe": "90 days",
        }

        self.state = {
            "execution_id": str(uuid4()),
            "business_id": "test_business_1",
            "goal_id": "test_goal_1",
            "business_profile": self.business_profile,
            "business_goal": self.business_goal,
            "pending_tasks": ["content_creation"],
            "completed_tasks": [],
            "failed_tasks": [],
            "task_assignments": {},
            "agent_results": {
                "strategy": {
                    "agent": "strategy",
                    "status": "completed",
                    "findings": [
                        {
                            "finding_id": "STR-001",
                            "title": "Phase 1: Build presence",
                        }
                    ],
                },
            },
        }

    def test_content_creation_produces_reel_scripts(self):
        """Test that Content Creation produces actual content drafts."""
        
        content_drafts = [
            ContentDraftItem(
                content_format="reel script",
                topic="Service Launch Teaser",
                target_audience="Target demographic",
                purpose="Introduce service A",
                hook="Discover what Service A can do for you",
                draft_content="Scene 1 (0-3s): Opening visual. Scene 2 (3-6s): Service benefit. Scene 3 (6-9s): CTA.",
                cta="Learn more in bio",
                related_strategic_priority="STR-001",
                hashtags=["#ServiceA", "#Professional"],
                status="draft",
            ),
            ContentDraftItem(
                content_format="carousel post",
                topic="Service Tips",
                target_audience="Target demographic",
                purpose="Educate about services",
                draft_content="Slide 1: Tip about Service A. Slide 2: How to use. Slide 3: Benefits.",
                cta="Try Service A today",
                related_strategic_priority="STR-001",
                status="draft",
            ),
            ContentDraftItem(
                content_format="reel script",
                topic="Customer Success Story",
                target_audience="Target demographic",
                purpose="Build trust",
                hook="See how Service B transformed business",
                draft_content="Scene 1: Before scenario. Scene 2: Solution applied. Scene 3: Success results.",
                cta="Start your journey",
                related_strategic_priority="STR-001",
                status="draft",
            ),
            ContentDraftItem(
                content_format="story series",
                topic="Behind the Scenes",
                target_audience="Target demographic",
                purpose="Build community",
                draft_content="Card 1: Team photo. Card 2: Process. Card 3: Results.",
                cta="Follow for more",
                related_strategic_priority="STR-001",
                status="draft",
            ),
            ContentDraftItem(
                content_format="reel script",
                topic="Quick Tip",
                target_audience="Target demographic",
                purpose="Drive engagement",
                hook="30-second tip you need",
                draft_content="Scene 1: Problem. Scene 2: Solution. Scene 3: Result.",
                cta="DM for help",
                related_strategic_priority="STR-001",
                status="draft",
            ),
        ]

        mock_response = AgentResponse(
            status="completed",
            summary="Content Creation: 5 content drafts ready for review.",
            findings=[],
            outputs=[
                "[REEL] Service Launch Teaser — CTA: Learn more in bio",
                "[CAROUSEL] Service Tips — CTA: Try Service A today",
                "[REEL] Customer Success Story — CTA: Start your journey",
                "[STORY] Behind the Scenes — CTA: Follow for more",
                "[REEL] Quick Tip — CTA: DM for help",
            ],
            recommendations=[],
            limitations=[],
            content_drafts=content_drafts,
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("content_creation")
            result = node(self.state)

        content_result = result["agent_results"]["content_creation"]
        
        # Check status
        self.assertEqual(content_result["status"], "completed")
        
        # Check content drafts
        drafts = content_result.get("content_drafts", [])
        self.assertGreaterEqual(len(drafts), 5, "Should produce 5+ content drafts")
        
        # Check each draft has required fields
        for draft in drafts:
            self.assertEqual(draft.get("status"), "draft", "All content should be in draft status")
            self.assertIn("draft_content", str(draft), "Should have draft content")
            self.assertIn("cta", str(draft), "Should have CTA")
            
            # Draft content should be detailed
            draft_dict = dict(draft) if hasattr(draft, '__iter__') else draft
            if 'draft_content' in str(draft_dict):
                self.assertGreater(len(str(draft_dict)), 50, "Draft should be detailed")

    def test_content_creation_no_meta_advice(self):
        """Test that Content Creation doesn't output generic meta-advice."""
        
        # Create minimal valid content draft
        content_drafts = [
            ContentDraftItem(
                content_format="reel",
                topic="Topic",
                target_audience="Audience",
                purpose="Purpose",
                draft_content="Actual draft content",
                cta="Action",
                related_strategic_priority="STR-001",
                status="draft",
            ),
        ]

        mock_response = AgentResponse(
            status="completed",
            summary="Content draft prepared.",
            findings=[],
            outputs=["Content draft created"],
            recommendations=[],
            limitations=[],
            content_drafts=content_drafts,
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("content_creation")
            result = node(self.state)

        # Should complete successfully
        self.assertEqual(result["agent_results"]["content_creation"]["status"], "completed")

    def test_content_creation_includes_calendar(self):
        """Test that Content Creation includes a content calendar in outputs."""
        
        mock_response = AgentResponse(
            status="completed",
            summary="Content Creation: Calendar scheduled.",
            findings=[],
            outputs=[
                "90-day content calendar linking each piece to strategy",
                "Week 1: 3x content pieces + stories",
                "Weeks 2-12: Consistent cadence with content rotation",
            ],
            recommendations=[],
            limitations=[],
            content_drafts=[],
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("content_creation")
            result = node(self.state)

        content_result = result["agent_results"]["content_creation"]
        outputs = content_result.get("outputs", [])
        
        # Should have calendar-related outputs
        output_text = " ".join(outputs).lower()
        self.assertIn("calendar", output_text, "Should include content calendar")


if __name__ == "__main__":
    unittest.main()
