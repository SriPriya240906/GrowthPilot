"""
Focused offline tests for Production Repairs across JSON Parsing/Recovery,
Website Mismatch Protection, Role Contracts, Dependency Blocking, and
Terminal Workflow Status Persistence.

Uses mocked LLM objects, InMemorySaver, and mocked CRUD helpers only.
Never runs real Ollama, Olostep, or live PostgreSQL mutations.
"""

from types import SimpleNamespace
import unittest
from unittest.mock import MagicMock, patch
from uuid import uuid4

from app.agents.orchestrator import (
    build_canonical_business_context,
    build_task_assignments,
    verify_business_website_match,
)
from app.agents.specialists import (
    build_market_research_query,
    business_audit_node,
    campaign_execution_node,
    content_creation_node,
    market_research_node,
    performance_optimization_node,
    seo_geo_node,
    strategy_node,
)
from app.llm.schemas import (
    AgentFinding,
    AgentResponse,
    CampaignPlanItem,
    PerformanceMetricEntry,
    PerformanceOptimizationLLMResponse,
    PerformanceReportLLMBlock,
    StrategyLLMResponse,
)
from app.llm.structured import (
    ROLE_LLM_SCHEMAS,
    _to_agent_response,
    extract_and_parse_json,
    invoke_structured_agent,
)
from app.services.workflow import _build_initial_state, _persist_terminal_or_interrupt_state


def _neutral_business(*, website_url: str | None = None):
    return SimpleNamespace(
        id=uuid4(),
        name="Northstar Roasters Cafe",
        description=None,
        business_category="Coffee Shop",
        business_type="Cafe",
        city="Denver",
        state="CO",
        country="United States",
        website_url=website_url,
        social_profiles={},
        products_services=[],
        target_audience={},
        unique_selling_points=[],
        competitor_names=[],
        preferred_language="en",
        brand_voice=None,
    )


def _neutral_goal():
    return SimpleNamespace(
        id=uuid4(),
        goal="Increase morning weekday walk-in traffic",
        focus_areas=["Local visibility", "Social content"],
        timeframe="60 days",
        monthly_budget=500,
        currency="USD",
        notes=None,
        success_criteria={"current_daily_orders": 35},
    )


class ProductionRepairTests(unittest.TestCase):
    def test_market_research_parses_fenced_and_prose_wrapped_json(self):
        self.assertEqual(len(ROLE_LLM_SCHEMAS), 8)
        raw_text = (
            "<think>Checking Denver coffee shop market...</think>\n"
            "Here is the verified structured result:\n"
            "```json\n"
            '{"status": "completed", "summary": "Denver morning coffee demand favors specialty convenience.", '
            '"findings": [{"title": "Morning commuter preference", "detail": "Local coffee demand rises on weekday mornings.", '
            '"evidence_type": "verified", "source": "https://trends.example/denver-coffee", '
            '"evidence_excerpt": "Local coffee demand rises on weekday mornings."}], '
            '"outputs": ["Denver specialty cafe trend summary"], "sources": ["https://trends.example/denver-coffee"], "limitations": []}\n'
            "```\nHope this helps!"
        )
        parsed = extract_and_parse_json(raw_text)
        self.assertEqual(parsed["status"], "completed")

        fake_model = MagicMock()
        fake_structured = MagicMock()
        fake_structured.invoke.side_effect = ValueError("Parse error: no JSON in response")
        fake_model.with_structured_output.return_value = fake_structured
        fake_model.invoke.return_value = SimpleNamespace(content=raw_text)

        with patch("app.llm.structured.get_chat_model", return_value=fake_model):
            resp = invoke_structured_agent(
                agent_name="market_research",
                task="Research Denver specialty coffee demand",
                context={"business_context": {"business_name": "Northstar Roasters Cafe"}},
            )

        self.assertEqual(resp.status, "completed")
        self.assertEqual(len(resp.findings), 1)
        self.assertEqual(resp.outputs, ["Denver specialty cafe trend summary"])

    def test_structured_recovery_handles_one_malformed_json_retry_and_rejects_unrecoverable_prose(self):
        broken_raw = "Analysis summary: I could not format JSON right now {broken: ["
        repaired_json = (
            '{"status": "completed", "summary": "Denver specialty cafe strategy.", '
            '"priorities": ["Phase 1 (Weeks 1-3): Claim GBP listing — Owner: Seo/Audit — KPI: map views"], '
            '"findings": [], "outputs": ["60-day local coffee growth roadmap"], "recommendations": [], "limitations": []}'
        )

        fake_model = MagicMock()
        fake_structured = MagicMock()
        fake_structured.invoke.side_effect = ValueError("Parse error: no JSON in response")
        fake_model.with_structured_output.return_value = fake_structured
        fake_model.invoke.side_effect = [
            SimpleNamespace(content=broken_raw),
            SimpleNamespace(content=repaired_json),
        ]

        with patch("app.llm.structured.get_chat_model", return_value=fake_model):
            recovered = invoke_structured_agent(
                agent_name="strategy",
                task="Create strategy",
                context={"business_context": {"business_name": "Northstar Roasters Cafe"}},
            )

        self.assertEqual(recovered.status, "completed")
        self.assertIn("60-day local coffee growth roadmap", recovered.outputs)
        self.assertEqual(fake_model.invoke.call_count, 2)

        # If recovery also returns arbitrary prose, fail honestly without fabricating findings
        fake_model_fail = MagicMock()
        fake_model_fail.with_structured_output.return_value = fake_structured
        fake_model_fail.invoke.side_effect = [
            SimpleNamespace(content="Non-JSON essay about coffee trends."),
            SimpleNamespace(content="Still not JSON."),
        ]
        with patch("app.llm.structured.get_chat_model", return_value=fake_model_fail):
            failed = invoke_structured_agent(
                agent_name="market_research",
                task="Research",
                context={},
            )

        self.assertEqual(failed.status, "failed")
        self.assertEqual(failed.findings, [])
        self.assertEqual(failed.validation_status, "failed_validation")

    def test_mismatched_website_quarantines_foreign_brand_across_all_agents(self):
        biz = _neutral_business(website_url="https://www.bluebottlecoffee.com/")
        goal = _neutral_goal()
        verification = verify_business_website_match(biz.name, biz.website_url)

        self.assertEqual(verification["status"], "mismatch")
        self.assertFalse(verification["verified"])
        self.assertIsNone(verification["verified_url"])
        self.assertEqual(verification["foreign_domain_label"], "bluebottlecoffee")

        state = _build_initial_state(biz, goal, execution_id=str(uuid4()))
        assignments = build_task_assignments(state)
        canonical_names = {a["business_context"]["business_name"] for a in assignments.values()}
        canonical_goals = {a["business_context"]["goal"] for a in assignments.values()}
        canonical_urls = {a["business_context"]["website_url"] for a in assignments.values()}
        self.assertEqual(canonical_names, {"Northstar Roasters Cafe"})
        self.assertEqual(canonical_goals, {goal.goal})
        self.assertEqual(canonical_urls, {None})

        # Olostep search query must not inject the mismatched external URL
        query = build_market_research_query(state["business_profile"], state["business_goal"])
        self.assertNotIn("bluebottle", query.lower())

        # Audit agent output containing foreign brand attribution is scrubbed cleanly,
        # while diagnostic warning to fix user profile URL is preserved
        state["task_assignments"] = assignments
        state["pending_tasks"] = ["business_audit"]
        contaminated = AgentResponse(
            status="completed",
            summary="Digital presence review for Northstar Roasters Cafe.",
            findings=[
                AgentFinding(
                    title="Flagship espresso blends from Bluebottlecoffee",
                    detail="Bluebottlecoffee offers single-origin beans across California cafes.",
                    evidence_type="assumption",
                ),
                AgentFinding(
                    title="User-profile website mismatch requires owner update",
                    detail="Supplied URL belongs to an external domain (bluebottlecoffee) and does not match Northstar Roasters Cafe.",
                    evidence_type="assumption",
                ),
            ],
            outputs=[
                "Audit Bluebottlecoffee roast subscriptions",
                "Correct the website URL in Northstar Roasters Cafe's business profile",
            ],
        )

        with patch("app.agents.specialists.invoke_structured_agent", return_value=contaminated):
            ba_up = business_audit_node(state)

        ba_res = ba_up["agent_results"]["business_audit"]
        titles = [f["title"] for f in ba_res["findings"]]
        self.assertNotIn("Flagship espresso blends from Bluebottlecoffee", titles)
        self.assertIn("User-profile website mismatch requires owner update", titles)
        self.assertEqual(
            ba_res["outputs"],
            ["Correct the website URL in Northstar Roasters Cafe's business profile"],
        )

    def test_content_drafts_coercion_and_campaign_optional_schedule_and_performance_schema(self):
        # 1) Content coercion from realistic Ollama alternative keys ('drafts' + 'format' + 'script')
        raw_content_json = (
            '{"status": "completed", "summary": "Drafted 2 morning coffee assets.", '
            '"drafts": [{"format": "Instagram Reel", "topic": "Morning espresso prep", '
            '"hook": "Need a smooth morning pick-me-up in Denver?", '
            '"script": "Scene 1: Show espresso pour. Scene 2: Morning commute greeting and pastry counter.", '
            '"cta": "Stop by Northstar Roasters Cafe before 9am", '
            '"hashtags": ["#DenverCoffee", "#MorningRoutine"]}]}'
        )
        fake_model = MagicMock()
        fake_structured = MagicMock()
        fake_structured.invoke.side_effect = ValueError("Parse error: no JSON in response")
        fake_model.with_structured_output.return_value = fake_structured
        fake_model.invoke.return_value = SimpleNamespace(content=raw_content_json)

        with patch("app.llm.structured.get_chat_model", return_value=fake_model):
            content_resp = invoke_structured_agent("content_creation", "Create drafts", {})

        self.assertEqual(content_resp.status, "completed")
        self.assertEqual(len(content_resp.content_drafts), 1)
        self.assertEqual(content_resp.content_drafts[0].status, "draft")

        # 2) Campaign draft without proposed_schedule succeeds during draft phase
        state = _build_initial_state(_neutral_business(), _neutral_goal(), execution_id=str(uuid4()))
        state["task_assignments"] = build_task_assignments(state)
        state["pending_tasks"] = ["campaign_execution"]
        campaign_no_sched = AgentResponse(
            status="completed",
            summary="Prepared draft launch campaign for approval.",
            campaign_plan=CampaignPlanItem(
                campaign_name="Denver Morning Commuter Launch",
                campaign_objective="Increase weekday walk-in coffee orders",
                target_audience="Denver morning commuters",
                campaign_concept="Morning Espresso Intro",
                channel="Instagram + Google Business Profile",
                proposed_schedule=None,
                required_actions=["Approve draft Reel caption and publish manually"],
                approval_requirements=["Human approval before publishing"],
            ),
        )
        with patch("app.agents.specialists.invoke_structured_agent", return_value=campaign_no_sched):
            cmp_up = campaign_execution_node(state)
        self.assertEqual(cmp_up["agent_results"]["campaign_execution"]["status"], "completed")

        # 3) Performance compact LLM schema converts cleanly and clears unverified measured metrics
        perf_llm = PerformanceOptimizationLLMResponse(
            status="completed",
            summary="Measurement-readiness assessment completed (live analytics disconnected).",
            performance_report=PerformanceReportLLMBlock(
                measured_metrics=[PerformanceMetricEntry(name="walk_ins", value="999")],
                user_supplied_baselines=[PerformanceMetricEntry(name="current_daily_orders", value="35")],
                industry_benchmarks=["General cafe morning rush patterns (external benchmark only)"],
                proposed_kpis=["Target weekday morning orders >= 45/day within 60 days"],
                optimization_hypotheses=["Test 7am vs 8am Reel hook timing"],
                measurement_requirements=["POS morning order count export", "Instagram Insights access"],
                next_measurement_period="14 days after campaign launch",
            ),
        )
        adapted = _to_agent_response(perf_llm, "performance_optimization")
        state["pending_tasks"] = ["performance_optimization"]
        with patch("app.agents.specialists.invoke_structured_agent", return_value=adapted):
            perf_up = performance_optimization_node(state)

        perf_res = perf_up["agent_results"]["performance_optimization"]
        self.assertEqual(perf_res["status"], "completed")
        self.assertEqual(perf_res["performance_report"]["measured_metrics"], {})
        self.assertEqual(
            perf_res["performance_report"]["user_supplied_baselines"],
            {"current_daily_orders": "35"},
        )
        self.assertIn("Target weekday morning orders >= 45/day within 60 days", perf_res["performance_report"]["proposed_kpis"])

    def test_strategy_succeeds_with_priorities_when_market_research_failed(self):
        state = _build_initial_state(_neutral_business(), _neutral_goal(), execution_id=str(uuid4()))
        state["task_assignments"] = build_task_assignments(state)
        state["pending_tasks"] = ["strategy"]
        state["failed_tasks"] = ["market_research"]
        state["agent_results"] = {
            "market_research": {
                "status": "failed",
                "summary": "Parse error: no JSON in response",
                "errors": ["Parse error"],
            },
            "business_audit": {
                "status": "completed",
                "summary": "Audit reviewed profile metadata and identified missing website.",
                "findings": [
                    {
                        "finding_id": "BA-1",
                        "owner_agent": "business_audit",
                        "title": "Missing website URL",
                        "detail": "Website URL was not supplied in user business profile.",
                        "evidence_type": "assumption",
                    }
                ],
                "outputs": ["Audit remediation steps"],
            },
            "seo_geo": {
                "status": "completed",
                "summary": "Local SEO opportunities for Denver coffee shop.",
                "findings": [],
                "outputs": ["Denver local search keyword targets"],
            },
        }

        strat_llm = StrategyLLMResponse(
            status="completed",
            summary="Created 60-day Denver walk-in roadmap anchored on Audit and Local SEO despite Market Research failure.",
            priorities=[
                "Priority 1 (Weeks 1-2, Business Audit / Owner): Add website & GBP hours — KPI: profile completion + GBP calls",
                "Priority 2 (Weeks 2-6, SEO/GEO / Content): Capture Denver morning commuter intent — KPI: weekday morning orders >= 45/day",
            ],
            recommendations=["Highlight unavailable external market trends explicitly in review."],
        )
        adapted = _to_agent_response(strat_llm, "strategy")
        with patch("app.agents.specialists.invoke_structured_agent", return_value=adapted):
            strat_up = strategy_node(state)

        strat_res = strat_up["agent_results"]["strategy"]
        self.assertEqual(strat_res["status"], "completed")
        self.assertEqual(len(strat_res["outputs"]), 2)
        self.assertTrue(any("market_research failed" in lim for lim in strat_res["limitations"]))

    def test_workflow_status_marks_failed_when_required_agents_fail_and_blocks_downstream(self):
        mock_db = MagicMock()
        exec_id = uuid4()

        # Case A: Required agent (content_creation) failed -> workflow DB status MUST be 'failed'
        state_required_failed = {
            "next_action": "workflow_completed",  # Even if later node emitted completed!
            "approval_status": "approved",
            "failed_tasks": ["market_research", "content_creation"],
            "errors": ["content_creation: missing content_drafts"],
            "agent_results": {
                "orchestrator": {"status": "completed"},
                "market_research": {"status": "failed"},
                "business_audit": {"status": "completed"},
                "strategy": {"status": "completed"},
                "content_creation": {"status": "failed"},
                "campaign_execution": {"status": "completed"},
                "performance_optimization": {"status": "completed"},
            },
        }
        with patch("app.services.workflow.execution_crud.update_workflow_execution") as mock_upd:
            _persist_terminal_or_interrupt_state(mock_db, exec_id, state_required_failed, is_interrupted=False)
        self.assertEqual(mock_upd.call_args.kwargs["status"], "failed")
        self.assertIn("content_creation", mock_upd.call_args.kwargs["error_message"])
        # Successful upstream outputs remain preserved
        self.assertEqual(mock_upd.call_args.kwargs["agent_results"]["business_audit"]["status"], "completed")

        # Case B: Market research failed alone while required agents succeeded -> marks partial_failure + error_message
        state_partial = {
            "next_action": "workflow_completed",
            "approval_status": "approved",
            "failed_tasks": ["market_research"],
            "errors": ["market_research: Parse error"],
            "agent_results": {
                "orchestrator": {"status": "completed"},
                "market_research": {"status": "failed"},
                "business_audit": {"status": "completed"},
                "seo_geo": {"status": "completed"},
                "strategy": {"status": "completed"},
                "content_creation": {"status": "completed"},
                "campaign_execution": {"status": "completed"},
                "performance_optimization": {"status": "completed"},
            },
        }
        with patch("app.services.workflow.execution_crud.update_workflow_execution") as mock_upd_partial:
            _persist_terminal_or_interrupt_state(mock_db, exec_id, state_partial, is_interrupted=False)
        self.assertEqual(mock_upd_partial.call_args.kwargs["status"], "completed")
        self.assertTrue(mock_upd_partial.call_args.kwargs["state_snapshot"]["partial_failure"])
        self.assertIn("market_research", mock_upd_partial.call_args.kwargs["error_message"])

        # Case C: Content Creation is blocked cleanly when required upstream Strategy failed
        state_blocked = _build_initial_state(_neutral_business(), _neutral_goal(), execution_id=str(uuid4()))
        state_blocked["task_assignments"] = build_task_assignments(state_blocked)
        state_blocked["pending_tasks"] = ["content_creation"]
        state_blocked["failed_tasks"] = ["strategy"]
        state_blocked["agent_results"] = {"strategy": {"status": "failed", "summary": "Strategy failed"}}
        blocked_up = content_creation_node(state_blocked)
        self.assertEqual(blocked_up["agent_results"]["content_creation"]["status"], "failed")
        self.assertEqual(blocked_up["agent_results"]["content_creation"]["validation_status"], "blocked_dependency")


if __name__ == "__main__":
    unittest.main()
