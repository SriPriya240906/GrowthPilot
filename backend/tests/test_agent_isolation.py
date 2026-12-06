"""
Focused offline tests for Agent-Specific Task Assignments, Isolation, and API Retrieval.

Uses mocked DB objects, InMemorySaver, and patched LLM/Olostep helpers.
Does NOT start real workflows or call Ollama/Olostep/PostgreSQL.
"""

from datetime import datetime, timezone
from types import SimpleNamespace
import unittest
from unittest.mock import MagicMock, patch
from uuid import uuid4

from fastapi import HTTPException
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.types import Command

from app.agents.graph import build_growthpilot_graph
from app.agents.orchestrator import build_task_assignments, orchestrator_node
from app.agents.specialists import _build_upstream_context, business_audit_node, strategy_node
from app.api.v1.endpoints.workflows import get_execution_agent_detail
from app.llm.schemas import (
    AgentFinding,
    AgentResponse,
    CampaignPlanItem,
    ContentDraftItem,
    PerformanceMetricsReport,
)
from app.services.workflow import _build_initial_state, get_agent_execution_detail


ALL_EIGHT_AGENTS = (
    "orchestrator",
    "market_research",
    "business_audit",
    "seo_geo",
    "strategy",
    "content_creation",
    "campaign_execution",
    "performance_optimization",
)


def _mock_business():
    return SimpleNamespace(
        id=uuid4(),
        name="Cedar Bakery",
        description="Artisan sourdough and pastry bakery",
        business_category="Bakery",
        business_type="Retail Bakery",
        city="Seattle",
        state="WA",
        country="United States",
        website_url="https://cedarbakery.example",
        social_profiles={"instagram": "@cedarbakery"},
        products_services=[{"name": "Sourdough Loaf"}],
        target_audience={"segment": "Neighborhood morning commuters"},
        unique_selling_points=["Stone-milled local flour"],
        competitor_names=["North Bakehouse"],
        preferred_language="en",
        brand_voice="Warm and craft-focused",
    )


def _mock_goal():
    return SimpleNamespace(
        id=uuid4(),
        goal="Increase weekday morning foot traffic by 20%",
        focus_areas=["Local search & maps", "Social media"],
        timeframe="60 days",
        monthly_budget=400,
        currency="USD",
        notes="Promote morning coffee and pastry bundles",
        success_criteria={},
    )


class AgentIsolationTests(unittest.TestCase):
    def test_orchestrator_creates_distinct_assignments_for_all_eight_agents(self):
        business = _mock_business()
        goal = _mock_goal()
        execution_id = str(uuid4())
        state = _build_initial_state(business, goal, execution_id=execution_id)

        assignments = build_task_assignments(state)
        self.assertEqual(set(assignments.keys()), set(ALL_EIGHT_AGENTS))

        required_fields = {
            "agent_id",
            "task_title",
            "assigned_task",
            "business_id",
            "goal_id",
            "execution_id",
            "business_context",
            "required_inputs",
            "expected_outputs",
            "dependencies",
            "tool_permissions",
        }
        assigned_tasks = set()
        for agent_id, assignment in assignments.items():
            self.assertTrue(required_fields.issubset(set(assignment.keys())))
            self.assertEqual(assignment["agent_id"], agent_id)
            self.assertEqual(assignment["execution_id"], execution_id)
            self.assertEqual(assignment["business_id"], str(business.id))
            self.assertEqual(assignment["goal_id"], str(goal.id))
            self.assertIn("Cedar Bakery", assignment["assigned_task"])
            assigned_tasks.add(assignment["assigned_task"])

        self.assertEqual(len(assigned_tasks), 8)

    def test_each_agent_stores_distinct_result_and_separates_upstream_inputs(self):
        checkpointer = InMemorySaver()
        graph = build_growthpilot_graph(checkpointer=checkpointer)

        business = _mock_business()
        goal = _mock_goal()
        execution_id = str(uuid4())
        initial_state = _build_initial_state(business, goal, execution_id=execution_id)
        config = {"configurable": {"thread_id": "isolation-thread-1"}}

        def fake_agent(agent_name: str, task: str, context: dict, expected_outputs=None) -> AgentResponse:
            return AgentResponse(
                status="completed",
                summary=f"UNIQUE_SUMMARY::{agent_name}",
                findings=[
                    AgentFinding(
                        title=f"UNIQUE_FINDING::{agent_name}",
                        detail=f"Specific search and keyword or domain work by {agent_name}",
                        evidence_type="recommendation",
                    )
                ],
                outputs=[f"UNIQUE_DELIVERABLE::{agent_name}"],
                content_drafts=(
                    [
                        ContentDraftItem(
                            content_format="Instagram Reel script",
                            topic="Morning sourdough bake",
                            target_audience="Neighborhood commuters",
                            purpose="Increase morning foot traffic",
                            draft_content="Hook: Smell fresh stone-milled sourdough before 8am! Scene 1: Oven pull...",
                            cta="Stop in for our coffee & pastry bundle",
                            related_strategic_priority="Morning commuter rush",
                        )
                    ]
                    if agent_name == "content_creation"
                    else []
                ),
                campaign_plan=(
                    CampaignPlanItem(
                        campaign_name="Morning Pastry Rush",
                        campaign_objective="Increase weekday morning foot traffic by 20%",
                        target_audience="Neighborhood morning commuters",
                        campaign_concept="Fresh Bake Morning Bundle",
                        channel="Instagram + Google Business Profile",
                        proposed_schedule="Weekdays 6:30am-9:30am rollout",
                        approval_requirements=["Owner review required"],
                    )
                    if agent_name == "campaign_execution"
                    else None
                ),
                performance_report=(
                    PerformanceMetricsReport(
                        proposed_kpis=["Weekday morning foot traffic count"],
                        measurement_requirements=["POS morning bundle tracking"],
                    )
                    if agent_name == "performance_optimization"
                    else None
                ),
                sources=[],
                errors=[],
            )

        fake_research = {
            "status": "completed",
            "query": "Bakery trends Seattle",
            "sources": [],
            "credits_consumed": 0,
            "warning": "Mocked offline research",
        }

        with (
            patch("app.agents.orchestrator.invoke_structured_agent", side_effect=fake_agent),
            patch("app.agents.specialists.invoke_structured_agent", side_effect=fake_agent),
            patch("app.agents.specialists.collect_market_research", return_value=fake_research),
        ):
            for _ in graph.stream(initial_state, config=config, stream_mode="updates"):
                pass

            for _ in graph.stream(
                Command(resume={"decision": "approved", "reason": "Verified"}),
                config=config,
                stream_mode="updates",
            ):
                pass

        final_values = graph.get_state(config).values
        results = final_values["agent_results"]
        self.assertEqual(set(results.keys()), set(ALL_EIGHT_AGENTS))

        for agent_name in ALL_EIGHT_AGENTS:
            entry = results[agent_name]
            self.assertEqual(entry["agent_id"], agent_name)
            self.assertEqual(entry["summary"], f"UNIQUE_SUMMARY::{agent_name}")
            self.assertEqual(entry["outputs"], [f"UNIQUE_DELIVERABLE::{agent_name}"])
            self.assertEqual(entry["assigned_task"], final_values["task_assignments"][agent_name]["assigned_task"])
            self.assertTrue(len(entry["work_performed"]) >= 1)

        # Entry research agents must not receive Orchestrator summary or peer outputs in upstream_inputs
        self.assertEqual(results["market_research"]["upstream_inputs"], {})
        self.assertEqual(results["business_audit"]["upstream_inputs"], {})
        self.assertEqual(results["seo_geo"]["upstream_inputs"], {})

        # Strategy must receive upstream findings separately from its own summary/outputs
        strategy_upstream = results["strategy"]["upstream_inputs"]
        self.assertEqual(
            set(strategy_upstream.keys()),
            {"market_research", "business_audit", "seo_geo"},
        )
        self.assertEqual(
            strategy_upstream["market_research"]["summary"],
            "UNIQUE_SUMMARY::market_research",
        )
        self.assertEqual(results["strategy"]["summary"], "UNIQUE_SUMMARY::strategy")
        self.assertNotIn("UNIQUE_SUMMARY::market_research", results["strategy"]["summary"])

        # Market research recorded Olostep tool activity
        self.assertEqual(results["market_research"]["tool_activity"][0]["tool"], "olostep.search_web")

    def test_historical_execution_without_assignments_returns_not_recorded_gracefully(self):
        legacy_exec = SimpleNamespace(
            id=uuid4(),
            business_id=uuid4(),
            goal_id=uuid4(),
            status="completed",
            state_snapshot={
                "agent_results": {
                    "market_research": {
                        "agent": "market_research",
                        "status": "completed",
                        "summary": "Legacy market research output",
                        "findings": [],
                        "sources": [],
                        "errors": [],
                    }
                },
                "completed_tasks": ["market_research"],
                "failed_tasks": [],
                "execution_history": [],
            },
            agent_results={
                "market_research": {
                    "agent": "market_research",
                    "status": "completed",
                    "summary": "Legacy market research output",
                    "findings": [],
                    "sources": [],
                    "errors": [],
                }
            },
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
        )

        mr_detail = get_agent_execution_detail(legacy_exec, "market-research")
        self.assertFalse(mr_detail["has_recorded_assignment"])
        self.assertFalse(mr_detail["has_recorded_work"])
        self.assertIsNone(mr_detail["task_assignment"])
        self.assertEqual(mr_detail["result"]["summary"], "Legacy market research output")

        # Missing specialist must return result=None rather than copying market_research
        seo_detail = get_agent_execution_detail(legacy_exec, "seo-geo")
        self.assertEqual(seo_detail["agent_id"], "seo_geo")
        self.assertIsNone(seo_detail["result"])
        self.assertIsNone(seo_detail["task_assignment"])

    def test_api_endpoint_returns_isolated_agent_detail_and_rejects_unknown_agent(self):
        exec_id = uuid4()
        biz_id = uuid4()
        goal_id = uuid4()
        execution = SimpleNamespace(
            id=exec_id,
            business_id=biz_id,
            goal_id=goal_id,
            status="completed",
            state_snapshot={
                "task_assignments": {
                    "market_research": {"agent_id": "market_research", "task_title": "MR Task"},
                    "business_audit": {"agent_id": "business_audit", "task_title": "BA Task"},
                },
                "completed_tasks": ["market_research", "business_audit"],
                "failed_tasks": [],
                "execution_history": [],
            },
            agent_results={
                "market_research": {"agent_id": "market_research", "status": "completed", "summary": "MR Only"},
                "business_audit": {"agent_id": "business_audit", "status": "completed", "summary": "BA Only"},
            },
        )
        mock_db = MagicMock()

        with (
            patch("app.api.v1.endpoints.workflows.execution_crud.get_workflow_execution", return_value=execution),
            patch("app.api.v1.endpoints.workflows.business_crud.get_business", return_value=SimpleNamespace(id=biz_id)),
        ):
            mr = get_execution_agent_detail(exec_id, "market-research", {"sub": "user_1"}, mock_db)
            ba = get_execution_agent_detail(exec_id, "business-audit", {"sub": "user_1"}, mock_db)

            self.assertEqual(mr["agent_id"], "market_research")
            self.assertEqual(mr["result"]["summary"], "MR Only")
            self.assertEqual(mr["task_assignment"]["task_title"], "MR Task")

            self.assertEqual(ba["agent_id"], "business_audit")
            self.assertEqual(ba["result"]["summary"], "BA Only")
            self.assertEqual(ba["task_assignment"]["task_title"], "BA Task")

            with self.assertRaises(HTTPException) as ctx:
                get_execution_agent_detail(exec_id, "ninth-agent", {"sub": "user_1"}, mock_db)
            self.assertEqual(ctx.exception.status_code, 404)

    def test_specialists_receive_role_scoped_business_context_and_legacy_fallback(self):
        business = _mock_business()
        goal = _mock_goal()
        execution_id = str(uuid4())
        state = _build_initial_state(business, goal, execution_id=execution_id)
        assignments = build_task_assignments(state)
        state["task_assignments"] = assignments
        state["pending_tasks"] = ["business_audit", "seo_geo", "strategy"]

        captured_contexts: dict[str, dict] = {}

        def capture_agent(
            agent_name: str,
            task: str,
            context: dict,
            expected_outputs=None,
        ) -> AgentResponse:
            captured_contexts[agent_name] = context
            return AgentResponse(
                status="completed",
                summary=f"Summary {agent_name}",
                findings=[],
                outputs=[f"{agent_name} distinct deliverable"],
                sources=[],
                errors=[],
            )

        with patch("app.agents.specialists.invoke_structured_agent", side_effect=capture_agent):
            ba_update = business_audit_node(state)
            strategy_update = strategy_node(state)

        ba_ctx = captured_contexts["business_audit"]["business_context"]
        self.assertIn("social_profiles", ba_ctx)
        self.assertIn("brand_voice", ba_ctx)
        self.assertNotIn("business_profile", captured_contexts["business_audit"])
        self.assertEqual(
            ba_update["agent_results"]["business_audit"]["input_context"]["business_context"],
            assignments["business_audit"]["business_context"],
        )

        # Strategy should receive only shared_business_context (not audit-only fields like social_profiles)
        strat_ctx = captured_contexts["strategy"]["business_context"]
        self.assertNotIn("social_profiles", strat_ctx)
        self.assertEqual(strat_ctx["business_name"], "Cedar Bakery")
        self.assertEqual(
            captured_contexts["strategy"]["business_goal"]["goal"],
            goal.goal,
        )
        self.assertEqual(
            strategy_update["agent_results"]["strategy"]["input_context"]["business_context"],
            assignments["strategy"]["business_context"],
        )

        # Legacy execution without task_assignments falls back safely to full business_profile
        legacy_state = _build_initial_state(business, goal, execution_id=execution_id)
        legacy_state.pop("task_assignments", None)
        legacy_state["pending_tasks"] = ["business_audit"]

        with patch("app.agents.specialists.invoke_structured_agent", side_effect=capture_agent):
            legacy_update = business_audit_node(legacy_state)

        self.assertEqual(
            captured_contexts["business_audit"]["business_context"],
            legacy_state["business_profile"],
        )
        self.assertEqual(
            legacy_update["agent_results"]["business_audit"]["input_context"]["business_profile"],
            legacy_state["business_profile"],
        )

    def test_upstream_context_distinguishes_skipped_from_failed(self):
        business = _mock_business()
        goal = _mock_goal()
        state = _build_initial_state(business, goal, execution_id=str(uuid4()))
        state["task_assignments"] = build_task_assignments(state)
        state["pending_tasks"] = ["strategy"]
        state["failed_tasks"] = ["seo_geo"]
        state["agent_results"] = {
            "market_research": {
                "agent": "market_research",
                "status": "completed",
                "summary": "Verified market data",
                "findings": [],
                "outputs": [],
                "sources": [],
            },
            "business_audit": {
                "agent": "business_audit",
                "status": "skipped",
                "summary": "business_audit was skipped.",
                "findings": [],
                "outputs": [],
                "sources": [],
            },
            "seo_geo": {
                "agent": "seo_geo",
                "status": "failed",
                "summary": "SEO LLM timeout",
                "errors": ["ReadTimeout"],
            },
        }

        upstream = _build_upstream_context("strategy", state)
        self.assertEqual(list(upstream["previous_agent_results"].keys()), ["market_research"])
        self.assertEqual(
            upstream["upstream_statuses"],
            {
                "market_research": "completed",
                "business_audit": "skipped",
                "seo_geo": "failed",
            },
        )
        self.assertEqual(
            upstream["upstream_skipped"],
            ["business_audit skipped: business_audit was skipped."],
        )
        self.assertEqual(
            upstream["upstream_failures"],
            ["seo_geo failed: SEO LLM timeout"],
        )

        captured = {}

        def capture_strategy(agent_name, task, context, expected_outputs=None):
            captured["context"] = context
            return AgentResponse(
                status="completed",
                summary="Strategy with partial inputs",
                outputs=["Prioritized 60-day action roadmap"],
            )

        with patch("app.agents.specialists.invoke_structured_agent", side_effect=capture_strategy):
            strat_update = strategy_node(state)

        self.assertEqual(
            captured["context"]["upstream_skipped"],
            ["business_audit skipped: business_audit was skipped."],
        )
        self.assertEqual(
            captured["context"]["upstream_failures"],
            ["seo_geo failed: SEO LLM timeout"],
        )
        strat_result = strat_update["agent_results"]["strategy"]
        self.assertEqual(
            strat_result["input_context"]["upstream_statuses"]["business_audit"],
            "skipped",
        )
        self.assertIn("Recorded skipped upstream dependencies", " ".join(strat_result["work_performed"]))

    def test_orchestrator_failure_records_accurate_metadata_without_fake_dispatch(self):
        business = _mock_business()
        goal = _mock_goal()
        state = _build_initial_state(business, goal, execution_id=str(uuid4()))

        failed_response = AgentResponse(
            status="failed",
            summary="The specialist could not complete its LLM request.",
            errors=["ReadTimeout: timed out"],
        )

        with patch("app.agents.orchestrator.invoke_structured_agent", return_value=failed_response):
            update = orchestrator_node(state)

        self.assertEqual(update["task_plan"], [])
        self.assertEqual(update["task_assignments"], {})
        self.assertEqual(update["pending_tasks"], [])
        self.assertEqual(update["failed_tasks"], ["orchestrator"])
        self.assertEqual(update["next_action"], "workflow_failed")

        orch_result = update["agent_results"]["orchestrator"]
        self.assertEqual(orch_result["status"], "failed")
        self.assertEqual(orch_result["errors"], ["ReadTimeout: timed out"])
        work_text = " ".join(orch_result["work_performed"])
        self.assertNotIn("Generated explicit task assignments", work_text)
        self.assertNotIn("Configured parallel research dispatch", work_text)
        self.assertIn("Aborted", work_text)


if __name__ == "__main__":
    unittest.main()

