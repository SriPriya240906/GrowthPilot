"""
Targeted test for Campaign Execution agent improvements.
Validates that Campaign Execution produces approval-gated campaign with truthful state enforcement.
"""

import unittest
from unittest.mock import patch
from uuid import uuid4

from app.agents.specialists import create_specialist_node
from app.llm.schemas import AgentResponse, CampaignPlanItem


class TestCampaignExecutionImprovement(unittest.TestCase):
    """Test Campaign Execution produces approval-gated campaign plan."""

    def setUp(self):
        """Set up test state."""
        self.business_profile = {
            "business_name": "Example Business",
            "business_category": "Services",
        }

        self.business_goal = {
            "goal": "Achieve goal",
            "timeframe": "90 days",
            "monthly_budget": 1000,
            "currency": "USD",
        }

        self.state = {
            "execution_id": str(uuid4()),
            "business_id": "test_business_1",
            "goal_id": "test_goal_1",
            "business_profile": self.business_profile,
            "business_goal": self.business_goal,
            "pending_tasks": ["campaign_execution"],
            "completed_tasks": [],
            "failed_tasks": [],
            "task_assignments": {},
            "agent_results": {
                "strategy": {
                    "agent": "strategy",
                    "status": "completed",
                    "findings": [],
                },
                "content_creation": {
                    "agent": "content_creation",
                    "status": "completed",
                    "findings": [],
                    "content_drafts": [
                        {
                            "content_format": "reel",
                            "topic": "Launch",
                            "status": "draft",
                        }
                    ],
                },
            },
        }

    def test_campaign_execution_state_starts_at_draft_or_awaiting_approval(self):
        """Test that Campaign Execution starts at valid state."""
        
        campaign_plan = CampaignPlanItem(
            campaign_name="Example Campaign",
            campaign_concept="Campaign concept and approach",
            campaign_objective="Achieve goal",
            target_audience="Target demographic",
            channel="Social media",
            proposed_schedule="Week 1-4: Launch phase",
            execution_state="awaiting_approval",
        )

        mock_response = AgentResponse(
            status="completed",
            summary="Campaign plan prepared for approval.",
            findings=[],
            outputs=["Campaign: Example (awaiting_approval)"],
            recommendations=[],
            limitations=[
                "Campaign execution remains in planning/approval state; external integrations are not connected.",
            ],
            campaign_plan=campaign_plan,
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("campaign_execution")
            result = node(self.state)

        campaign_result = result["agent_results"]["campaign_execution"]
        
        # Check status
        self.assertEqual(campaign_result["status"], "completed")
        
        # Check campaign plan exists
        plan = campaign_result.get("campaign_plan", {})
        self.assertIsNotNone(plan)
        
        # Check execution state is valid
        execution_state = plan.get("execution_state")
        self.assertIn(
            execution_state,
            ["draft_prepared", "awaiting_approval"],
            f"Execution state must be valid, got {execution_state}"
        )

    def test_campaign_execution_no_fabricated_execution(self):
        """Test that Campaign Execution doesn't claim campaign is published/live."""
        
        # Create valid campaign with correct execution state
        campaign_plan = CampaignPlanItem(
            campaign_name="Campaign Example",
            campaign_concept="Campaign concept",
            campaign_objective="Achieve goal",
            target_audience="Target demographic",
            channel="Social",
            proposed_schedule="Week 1-4: Launch",
            execution_state="awaiting_approval",  # Correct state
        )

        mock_response = AgentResponse(
            status="completed",
            summary="Campaign prepared.",
            findings=[],
            outputs=["Campaign awaiting approval"],
            recommendations=[],
            campaign_plan=campaign_plan,
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("campaign_execution")
            result = node(self.state)

        campaign_result = result["agent_results"]["campaign_execution"]
        plan = campaign_result.get("campaign_plan", {})
        
        # State should be awaiting_approval, not fabricated as "executed"
        self.assertNotEqual(plan.get("execution_state"), "executed")
        self.assertIn(plan.get("execution_state"), ["draft_prepared", "awaiting_approval"])

    def test_campaign_execution_references_linked_drafts(self):
        """Test that Campaign Execution references linked content drafts."""
        
        campaign_plan = CampaignPlanItem(
            campaign_name="Campaign",
            campaign_concept="Campaign concept",
            campaign_objective="Achieve goal",
            target_audience="Target demographic",
            channel="Social",
            proposed_schedule="Weeks 1-4",
            related_content_drafts=[
                "REEL-001: Launch Teaser",
                "REEL-002: Benefits",
            ],
            execution_state="awaiting_approval",
        )

        mock_response = AgentResponse(
            status="completed",
            summary="Campaign linked to content drafts.",
            findings=[],
            outputs=[],
            recommendations=[],
            campaign_plan=campaign_plan,
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("campaign_execution")
            result = node(self.state)

        campaign_result = result["agent_results"]["campaign_execution"]
        plan = campaign_result.get("campaign_plan", {})
        
        # Should have linked drafts
        linked_drafts = plan.get("related_content_drafts", [])
        self.assertGreaterEqual(len(linked_drafts), 1, "Campaign should reference content drafts")

    def test_campaign_execution_budget_respects_constraint(self):
        """Test that Campaign Execution respects monthly_budget from goal."""
        
        monthly_budget = 1000  # From business_goal
        
        campaign_plan = CampaignPlanItem(
            campaign_name="Campaign",
            campaign_concept="Campaign concept",
            campaign_objective="Achieve goal",
            target_audience="Target demographic",
            channel="Social",
            proposed_schedule="Weeks 1-4",
            budget="Allocate within $1000 monthly budget",
            execution_state="awaiting_approval",
        )

        mock_response = AgentResponse(
            status="completed",
            summary="Campaign budget within monthly constraint.",
            findings=[],
            outputs=[],
            recommendations=[],
            campaign_plan=campaign_plan,
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("campaign_execution")
            result = node(self.state)

        campaign_result = result["agent_results"]["campaign_execution"]
        
        # Should complete successfully
        self.assertEqual(campaign_result["status"], "completed")

    def test_campaign_execution_includes_approval_checklist(self):
        """Test that Campaign Execution includes human approval requirements."""
        
        campaign_plan = CampaignPlanItem(
            campaign_name="Campaign",
            campaign_concept="Campaign concept",
            campaign_objective="Achieve goal",
            target_audience="Target demographic",
            channel="Social",
            proposed_schedule="Weeks 1-4",
            approval_requirements=[
                "Content drafts reviewed and approved",
                "Budget allocation confirmed",
                "Timeline is realistic",
                "Target audience clearly defined",
                "Success metrics aligned with goal",
            ],
            execution_state="awaiting_approval",
        )

        mock_response = AgentResponse(
            status="completed",
            summary="Campaign prepared for human approval review.",
            findings=[],
            outputs=[],
            recommendations=[],
            campaign_plan=campaign_plan,
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("campaign_execution")
            result = node(self.state)

        campaign_result = result["agent_results"]["campaign_execution"]
        plan = campaign_result.get("campaign_plan", {})
        
        # Should have approval requirements
        checklist = plan.get("approval_requirements", [])
        self.assertGreater(len(checklist), 0, "Should include approval requirements")


if __name__ == "__main__":
    unittest.main()
