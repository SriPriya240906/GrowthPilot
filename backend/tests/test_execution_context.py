"""
Focused offline tests for Execution Context Consistency (execution_id, business_id, goal_id).

All tests use mocked DB objects/CRUD and InMemorySaver with patched LLM/Olostep helpers.
No real workflow, Ollama request, Olostep API call, or database write is executed.
"""

from types import SimpleNamespace
import unittest
from unittest.mock import MagicMock, patch
from uuid import uuid4

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.types import Command

from app.agents.graph import build_growthpilot_graph
from app.agents.state import GrowthPilotState
from app.llm.schemas import (
    AgentResponse,
    CampaignPlanItem,
    ContentDraftItem,
    PerformanceMetricsReport,
)
from app.services.workflow import (
    _build_initial_state,
    _ensure_execution_context,
    _merge_state_update,
    _serialize_state,
    create_queued_execution,
    resume_workflow_execution,
)


def _mock_business(business_id=None):
    return SimpleNamespace(
        id=business_id or uuid4(),
        name="Test Bistro",
        description="Neighborhood bistro",
        business_category="Restaurant",
        business_type="Bistro",
        city="Portland",
        state="OR",
        country="United States",
        website_url="https://example.com",
        social_profiles={"instagram": "@testbistro"},
        products_services=[],
        target_audience={"segment": "Local diners"},
        unique_selling_points=["Fresh seasonal menu"],
        competitor_names=[],
        preferred_language="en",
        brand_voice="Warm",
    )


def _mock_goal(goal_id=None):
    return SimpleNamespace(
        id=goal_id or uuid4(),
        goal="Increase weekday dinner bookings by 20%",
        focus_areas=["Local search & maps"],
        timeframe="90 days",
        monthly_budget=500,
        currency="USD",
        notes="Focus on Tuesday-Thursday evenings",
        success_criteria={},
    )


class ExecutionContextTests(unittest.TestCase):
    def test_build_initial_state_populates_all_identifiers(self):
        business = _mock_business()
        goal = _mock_goal()
        execution_id = uuid4()

        state: GrowthPilotState = _build_initial_state(
            business,
            goal,
            execution_id=execution_id,
        )

        self.assertEqual(state["execution_id"], str(execution_id))
        self.assertEqual(state["business_id"], str(business.id))
        self.assertEqual(state["goal_id"], str(goal.id))
        self.assertEqual(state["business_profile"]["id"], str(business.id))
        self.assertEqual(state["business_goal"]["id"], str(goal.id))

    def test_create_queued_execution_persists_all_identifiers_in_snapshot(self):
        business = _mock_business()
        goal = _mock_goal()
        execution_id = uuid4()
        mock_execution = SimpleNamespace(
            id=execution_id,
            business_id=business.id,
            goal_id=goal.id,
            langgraph_run_id="thread-test-1",
            status="initialized",
        )

        mock_db = MagicMock()
        mock_db.scalar.side_effect = [business, goal]

        with (
            patch(
                "app.services.workflow.execution_crud.create_workflow_execution",
                return_value=mock_execution,
            ) as mock_create,
            patch(
                "app.services.workflow.execution_crud.update_workflow_execution",
            ) as mock_update,
        ):
            created = create_queued_execution(
                db=mock_db,
                business_id=str(business.id),
                goal_id=str(goal.id),
            )

        self.assertIs(created, mock_execution)
        mock_create.assert_called_once()
        mock_update.assert_called_once()
        snapshot = mock_update.call_args.kwargs["state_snapshot"]
        self.assertEqual(snapshot["execution_id"], str(execution_id))
        self.assertEqual(snapshot["business_id"], str(business.id))
        self.assertEqual(snapshot["goal_id"], str(goal.id))

    def test_graph_retains_nodes_and_preserves_ids_across_interrupt_and_resume(self):
        checkpointer = InMemorySaver()
        graph = build_growthpilot_graph(checkpointer=checkpointer)

        expected_nodes = {
            "orchestrator",
            "market_research",
            "business_audit",
            "seo_geo",
            "research_complete",
            "strategy",
            "content_creation",
            "campaign_execution",
            "prepare_campaign_approval",
            "campaign_approval",
            "performance_optimization",
        }
        self.assertTrue(expected_nodes.issubset(set(graph.get_graph().nodes.keys())))

        business = _mock_business()
        goal = _mock_goal()
        execution_id = str(uuid4())
        initial_state = _build_initial_state(business, goal, execution_id=execution_id)
        config = {"configurable": {"thread_id": "test-thread-context"}}

        role_deliverables = {
            "orchestrator": ["Coordinate workflow plan and specialist assignments"],
            "market_research": ["Portland neighborhood dining demand trends"],
            "business_audit": ["Bistro profile positioning and conversion audit"],
            "seo_geo": ["Local search keyword opportunities and GEO entity signals"],
            "strategy": ["Prioritized 90-day weekday dinner growth roadmap"],
            "content_creation": ["Drafted Instagram Reel script for seasonal dinner"],
            "campaign_execution": ["Approval-gated Midweek Bistro Launch campaign brief"],
            "performance_optimization": ["Measurement readiness framework for dinner bookings"],
        }

        def fake_agent(
            agent_name: str,
            task: str,
            context: dict,
            expected_outputs: list[str] | None = None,
        ) -> AgentResponse:
            return AgentResponse(
                status="completed",
                summary=f"{agent_name} mock summary",
                findings=[],
                outputs=role_deliverables[agent_name],
                content_drafts=(
                    [
                        ContentDraftItem(
                            content_format="Instagram Reel script",
                            topic="Bistro seasonal dinner highlight",
                            target_audience="Local diners",
                            purpose="Drive midweek bookings",
                            draft_content="Hook: Looking for the freshest Thursday dinner in town? Scene 1: Show seasonal plating...",
                            cta="Reserve your table tonight",
                            related_strategic_priority="Midweek dinner bookings",
                        )
                    ]
                    if agent_name == "content_creation"
                    else []
                ),
                campaign_plan=(
                    CampaignPlanItem(
                        campaign_name="Midweek Bistro Launch",
                        campaign_objective="Increase weekday dinner bookings",
                        target_audience="Local diners",
                        campaign_concept="Seasonal Dinner Highlight",
                        channel="Instagram + Local Search",
                        proposed_schedule="Weeks 1-4",
                        approval_requirements=["Owner approval"],
                    )
                    if agent_name == "campaign_execution"
                    else None
                ),
                performance_report=(
                    PerformanceMetricsReport(
                        proposed_kpis=["Weekday dinner reservations"],
                        measurement_requirements=["Booking UTM tracking"],
                    )
                    if agent_name == "performance_optimization"
                    else None
                ),
                sources=[],
                errors=[],
            )

        fake_research = {
            "status": "completed",
            "query": "mock query",
            "sources": [],
            "credits_consumed": 0,
            "warning": None,
        }

        with (
            patch("app.agents.orchestrator.invoke_structured_agent", side_effect=fake_agent),
            patch("app.agents.specialists.invoke_structured_agent", side_effect=fake_agent),
            patch("app.agents.specialists.collect_market_research", return_value=fake_research),
        ):
            for _ in graph.stream(initial_state, config=config, stream_mode="updates"):
                pass

            interrupted_snapshot = graph.get_state(config)
            self.assertEqual(interrupted_snapshot.next, ("campaign_approval",))
            self.assertEqual(interrupted_snapshot.values["execution_id"], execution_id)
            self.assertEqual(interrupted_snapshot.values["business_id"], str(business.id))
            self.assertEqual(interrupted_snapshot.values["goal_id"], str(goal.id))

            for _ in graph.stream(
                Command(resume={"decision": "approved", "reason": "Looks good"}),
                config=config,
                stream_mode="updates",
            ):
                pass

            final_snapshot = graph.get_state(config)
            self.assertEqual(final_snapshot.next, ())
            self.assertEqual(final_snapshot.values["execution_id"], execution_id)
            self.assertEqual(final_snapshot.values["business_id"], str(business.id))
            self.assertEqual(final_snapshot.values["goal_id"], str(goal.id))
            self.assertIn("performance_optimization", final_snapshot.values["completed_tasks"])

    def test_backward_compatibility_for_legacy_snapshots_without_ids(self):
        legacy_snapshot = {
            "business_id": str(uuid4()),
            "agent_results": {
                "market_research": {"agent": "market_research", "status": "completed"}
            },
            "completed_tasks": ["market_research"],
            "execution_history": [{"agent": "market_research", "event": "completed"}],
        }
        legacy_execution = SimpleNamespace(
            id=uuid4(),
            business_id=legacy_snapshot["business_id"],
            goal_id=uuid4(),
            langgraph_run_id="legacy-thread-1",
            status="pending_approval",
            state_snapshot=legacy_snapshot,
        )

        merged = _merge_state_update(
            legacy_snapshot,
            {"strategy": {"completed_tasks": ["strategy"]}},
        )
        self.assertIn("strategy", merged["completed_tasks"])
        self.assertEqual(len(_serialize_state(merged)["agent_results"]), 1)

        enriched = _ensure_execution_context(legacy_snapshot, legacy_execution)
        self.assertEqual(enriched["execution_id"], str(legacy_execution.id))
        self.assertEqual(enriched["business_id"], str(legacy_execution.business_id))
        self.assertEqual(enriched["goal_id"], str(legacy_execution.goal_id))
        self.assertIn("market_research", enriched["agent_results"])

        fake_compiled = MagicMock()
        fake_compiled.stream.return_value = iter([
            {"performance_optimization": {"completed_tasks": ["performance_optimization"]}}
        ])
        mock_db = MagicMock()

        with (
            patch(
                "app.services.workflow.execution_crud.get_workflow_execution",
                return_value=legacy_execution,
            ),
            patch(
                "app.services.workflow.build_growthpilot_graph",
                return_value=fake_compiled,
            ),
            patch(
                "app.services.workflow.execution_crud.update_workflow_execution",
                return_value=legacy_execution,
            ) as mock_update,
        ):
            resume_workflow_execution(
                db=mock_db,
                execution_id=str(legacy_execution.id),
                approval_decision="approved",
                checkpointer=None,
            )

        final_saved_snapshot = mock_update.call_args.kwargs["state_snapshot"]
        self.assertEqual(final_saved_snapshot["execution_id"], str(legacy_execution.id))
        self.assertEqual(final_saved_snapshot["goal_id"], str(legacy_execution.goal_id))

    def test_rejected_approval_terminates_without_running_performance_optimization(self):
        checkpointer = InMemorySaver()
        graph = build_growthpilot_graph(checkpointer=checkpointer)
        business = _mock_business()
        goal = _mock_goal()
        execution_id = str(uuid4())
        initial_state = _build_initial_state(business, goal, execution_id=execution_id)
        config = {"configurable": {"thread_id": "test-thread-rejected"}}

        deliverables = {
            "orchestrator": ["Workflow plan"],
            "market_research": ["Local bistro dining demand"],
            "business_audit": ["Profile positioning audit"],
            "seo_geo": ["Portland local search keywords"],
            "strategy": ["Prioritized weekday dinner roadmap"],
            "content_creation": ["Draft seasonal dinner Reel script"],
            "campaign_execution": ["Midweek Bistro Launch campaign brief"],
            "performance_optimization": ["Dinner reservation KPI plan"],
        }

        def role_agent(agent_name: str, task: str, context: dict, expected_outputs=None) -> AgentResponse:
            return AgentResponse(
                status="completed",
                summary=f"{agent_name} summary",
                outputs=deliverables[agent_name],
                content_drafts=(
                    [
                        ContentDraftItem(
                            content_format="Instagram Reel script",
                            topic="Bistro dinner highlight",
                            target_audience="Local diners",
                            purpose="Drive bookings",
                            draft_content="Hook: Cozy Thursday dinner? Scene 1: Show seasonal plates...",
                            cta="Reserve a table",
                            related_strategic_priority="Midweek bookings",
                        )
                    ]
                    if agent_name == "content_creation"
                    else []
                ),
                campaign_plan=(
                    CampaignPlanItem(
                        campaign_name="Midweek Bistro Launch",
                        campaign_objective="Increase weekday dinner bookings",
                        target_audience="Local diners",
                        campaign_concept="Seasonal Dinner Highlight",
                        channel="Instagram",
                        approval_requirements=["Owner sign-off"],
                    )
                    if agent_name == "campaign_execution"
                    else None
                ),
            )

        fake_research = {"status": "completed", "query": "mock", "sources": [], "credits_consumed": 0, "warning": None}

        with (
            patch("app.agents.orchestrator.invoke_structured_agent", side_effect=role_agent),
            patch("app.agents.specialists.invoke_structured_agent", side_effect=role_agent),
            patch("app.agents.specialists.collect_market_research", return_value=fake_research),
        ):
            for _ in graph.stream(initial_state, config=config, stream_mode="updates"):
                pass

            interrupted = graph.get_state(config)
            self.assertEqual(interrupted.next, ("campaign_approval",))
            self.assertEqual(interrupted.values["approval_status"], "pending")

            for _ in graph.stream(
                Command(resume={"decision": "rejected", "reason": "Hold budget this month"}),
                config=config,
                stream_mode="updates",
            ):
                pass

            final = graph.get_state(config)
            self.assertEqual(final.next, ())
            self.assertEqual(final.values["approval_status"], "rejected")
            self.assertEqual(final.values["next_action"], "workflow_rejected")
            self.assertNotIn("performance_optimization", final.values["completed_tasks"])
            self.assertNotIn("performance_optimization", final.values.get("agent_results", {}))

    def test_failed_campaign_preparation_does_not_create_approval_request(self):
        checkpointer = InMemorySaver()
        graph = build_growthpilot_graph(checkpointer=checkpointer)
        business = _mock_business()
        goal = _mock_goal()
        initial_state = _build_initial_state(business, goal, execution_id=str(uuid4()))
        config = {"configurable": {"thread_id": "test-thread-failed-campaign"}}

        deliverables = {
            "orchestrator": ["Workflow plan"],
            "market_research": ["Local bistro dining demand"],
            "business_audit": ["Profile positioning audit"],
            "seo_geo": ["Portland local search keywords"],
            "strategy": ["Prioritized weekday dinner roadmap"],
            "content_creation": ["Draft seasonal dinner Reel script"],
            "campaign_execution": ["Generic summary without campaign_plan"],
            "performance_optimization": ["Dinner reservation KPI plan"],
        }

        def role_agent(agent_name: str, task: str, context: dict, expected_outputs=None) -> AgentResponse:
            return AgentResponse(
                status="completed",
                summary=f"{agent_name} summary",
                outputs=deliverables[agent_name],
                content_drafts=(
                    [
                        ContentDraftItem(
                            content_format="Instagram Reel script",
                            topic="Bistro dinner highlight",
                            target_audience="Local diners",
                            purpose="Drive bookings",
                            draft_content="Hook: Cozy Thursday dinner? Scene 1: Show seasonal plates...",
                            cta="Reserve a table",
                            related_strategic_priority="Midweek bookings",
                        )
                    ]
                    if agent_name == "content_creation"
                    else []
                ),
                campaign_plan=None,  # Missing required structured campaign_plan -> validation fails
            )

        fake_research = {"status": "completed", "query": "mock", "sources": [], "credits_consumed": 0, "warning": None}

        with (
            patch("app.agents.orchestrator.invoke_structured_agent", side_effect=role_agent),
            patch("app.agents.specialists.invoke_structured_agent", side_effect=role_agent),
            patch("app.agents.specialists.collect_market_research", return_value=fake_research),
        ):
            for _ in graph.stream(initial_state, config=config, stream_mode="updates"):
                pass

            final = graph.get_state(config)
            self.assertEqual(final.next, ())
            self.assertEqual(final.values["approval_status"], "not_required")
            self.assertEqual(final.values["next_action"], "workflow_failed")
            self.assertEqual(final.values.get("approval_request", {}), {})
            self.assertEqual(final.values["agent_results"]["campaign_execution"]["status"], "failed")


if __name__ == "__main__":
    unittest.main()

