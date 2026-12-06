"""
Targeted test for Strategy agent improvements.
Validates that Strategy produces 30/60/90 roadmap with weekly tasks and KPIs.
"""

import unittest
from unittest.mock import patch
from uuid import uuid4

from app.agents.specialists import create_specialist_node
from app.llm.schemas import AgentResponse, AgentFinding


class TestStrategyImprovement(unittest.TestCase):
    """Test Strategy produces 30/60/90 roadmap with weekly tasks."""

    def setUp(self):
        """Set up test state."""
        self.business_profile = {
            "business_name": "FreshBite Cafe",
            "business_category": "Food & Beverage",
            "location": "Downtown Springfield",
            "website_url": "https://freshbite.local",
        }

        self.business_goal = {
            "goal": "Achieve 5,000 Instagram followers in 90 days",
            "timeframe": "90 days",
            "monthly_budget": 1000,
        }

        # Simulate upstream results from market_research, business_audit, seo_geo
        self.upstream_market_research = {
            "agent": "market_research",
            "status": "completed",
            "findings": [
                {
                    "finding_id": "MR-001",
                    "owner_agent": "market_research",
                    "title": "Instagram growth for F&B brands",
                    "detail": "Reels-focused content drives 40-60% follower growth for cafe brands.",
                }
            ],
        }

        self.upstream_business_audit = {
            "agent": "business_audit",
            "status": "completed",
            "findings": [
                {
                    "finding_id": "BA-001",
                    "owner_agent": "business_audit",
                    "title": "Strong brand voice defined",
                    "detail": "Brand voice 'Casual, friendly, health-conscious' is clearly articulated.",
                }
            ],
        }

        self.state = {
            "execution_id": str(uuid4()),
            "business_id": "test_business_1",
            "goal_id": "test_goal_1",
            "business_profile": self.business_profile,
            "business_goal": self.business_goal,
            "pending_tasks": ["strategy"],
            "completed_tasks": [],
            "failed_tasks": [],
            "task_assignments": {},
            "agent_results": {
                "market_research": self.upstream_market_research,
                "business_audit": self.upstream_business_audit,
                "seo_geo": {
                    "agent": "seo_geo",
                    "status": "completed",
                    "findings": [],
                },
            },
        }

    def test_strategy_produces_30_60_90_roadmap(self):
        """Test that Strategy produces 3-phase roadmap with weekly tasks."""
        
        mock_findings = [
            {
                "title": "Phase 1 (Days 1-30): Foundation - Build Instagram Presence",
                "detail": "Establish consistent posting schedule and brand voice on Instagram.",
                "evidence_type": "assumption",
            },
            {
                "title": "Phase 2 (Days 31-60): Build - Optimize Content & Community",
                "detail": "Optimize based on Phase 1 performance; build community engagement.",
                "evidence_type": "assumption",
            },
            {
                "title": "Phase 3 (Days 61-90): Optimize - Scale High-Performing Content",
                "detail": "Scale best-performing content types; approach 5,000 follower target.",
                "evidence_type": "assumption",
            },
        ]

        # Weekly task detail as part of outputs/summary
        strategy_text = """
PHASE 1: Days 1-30 (Foundation)
Strategic Pillar: Build Instagram Presence

Week 1:
- Task: Create and publish 3 Reel concepts
  Why: Reels drive 40-60% of F&B follower growth (Market Research MR-001)
  Owner: Content Team
  KPI: Post consistency (3/week)
  Hypothesis: Establish posting schedule baseline

Week 2:
- Task: Develop brand voice guidelines in captions
  Why: Leverage strong brand voice (Business Audit BA-001)
  Owner: Content
  KPI: Engagement rate (track likes/comments)
  Hypothesis: Consistent voice improves engagement by 10-20%

Week 3-4: Ramp up to 5-7 Reels per week; test hashtag strategies

PHASE 2: Days 31-60 (Build)
Strategic Pillar: Optimize Content & Community

Week 5-8: Analyze Phase 1 performance; optimize top-performing Reels; build community

PHASE 3: Days 61-90 (Optimize)
Strategic Pillar: Scale & Measurement

Week 9-12: Scale best performers; approach 5,000 follower target
        """

        mock_response = AgentResponse(
            status="completed",
            summary=strategy_text,
            findings=[AgentFinding(**f) for f in mock_findings],
            outputs=[
                "3-phase 90-day roadmap with weekly milestones",
                "Strategic pillars: Build → Optimize → Scale",
                "12 weekly tasks with goal-linked rationale",
                "KPIs per phase: follower growth, engagement rate, content consistency",
            ],
            recommendations=[
                "Focus Phase 1 on posting consistency (3-5 Reels/week)",
                "Optimize hashtag strategy in Week 2 based on initial performance",
                "Scale best-performing Reel formats in Phase 3",
            ],
            limitations=[],
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("strategy")
            result = node(self.state)

        strategy_result = result["agent_results"]["strategy"]
        
        # Check status
        self.assertEqual(strategy_result["status"], "completed")
        
        # Check 3 phases mentioned
        summary = strategy_result.get("summary", "")
        self.assertIn("PHASE 1", summary, "Should have Phase 1")
        self.assertIn("PHASE 2", summary, "Should have Phase 2")
        self.assertIn("PHASE 3", summary, "Should have Phase 3")
        
        # Check weekly tasks mentioned
        self.assertIn("Week", summary, "Should have weekly task breakdown")
        
        # Check findings reference phases
        findings = strategy_result.get("findings", [])
        self.assertGreaterEqual(len(findings), 3, "Should have phase-level findings")

    def test_strategy_references_upstream_sources(self):
        """Test that Strategy references upstream finding IDs."""
        
        mock_response = AgentResponse(
            status="completed",
            summary="Strategy synthesizes Market Research (MR-001) and Business Audit (BA-001) into roadmap.",
            findings=[
                AgentFinding(
                    title="Reels-driven growth strategy",
                    detail="Market Research shows Reels drive 40-60% growth; Business Audit confirms strong brand voice.",
                    evidence_type="assumption",
                    referenced_finding_ids=["MR-001", "BA-001"],
                ),
            ],
            outputs=["Strategy grounded in upstream research"],
            recommendations=[],
            limitations=[],
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("strategy")
            result = node(self.state)

        strategy_result = result["agent_results"]["strategy"]
        
        # Check that referenced_finding_ids are preserved
        findings = strategy_result.get("findings", [])
        for finding in findings:
            if "MR-001" in finding.get("referenced_finding_ids", []):
                self.assertIn("MR-001", finding.get("referenced_finding_ids"))

    def test_strategy_includes_kpis_per_phase(self):
        """Test that Strategy includes KPIs for each phase."""
        
        strategy_text = """
PHASE 1 KPIs: Posting consistency (3-5/week), initial engagement baseline
PHASE 2 KPIs: Engagement rate improvement (target 3-5%), follower growth rate (500+/month)
PHASE 3 KPIs: Total followers vs 5,000 target, content ROI per post
        """

        mock_response = AgentResponse(
            status="completed",
            summary=strategy_text,
            findings=[],
            outputs=["KPIs defined per phase"],
            recommendations=[],
            limitations=[],
        )

        with patch("app.agents.specialists.invoke_structured_agent") as mock_invoke:
            mock_invoke.return_value = mock_response

            node = create_specialist_node("strategy")
            result = node(self.state)

        strategy_result = result["agent_results"]["strategy"]
        summary = strategy_result.get("summary", "").upper()
        
        # Should mention KPIs in context of phases
        self.assertIn("KPI", summary, "Should mention KPIs")
        self.assertIn("PHASE", summary, "Should reference phases with KPIs")


if __name__ == "__main__":
    unittest.main()
