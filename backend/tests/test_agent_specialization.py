"""
Focused offline tests for Agent Role Specialization, Anti-Duplication,
Domain Deliverables, and Evidence Validation.

Uses mocked DB objects, InMemorySaver, and patched LLM/Olostep helpers.
Does NOT launch real workflows or call Ollama/Olostep/PostgreSQL.
"""

from datetime import datetime, timezone
from types import SimpleNamespace
import unittest
from unittest.mock import patch
from uuid import uuid4

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.types import Command

from app.agents.graph import build_growthpilot_graph
from app.agents.orchestrator import (
    build_task_assignments,
    orchestrator_node,
    validate_specialist_outputs,
)
from app.agents.specialists import (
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
    ContentDraftItem,
    PerformanceMetricsReport,
)
from app.llm.structured import ROLE_SYSTEM_INSTRUCTIONS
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


def _mock_business(*, include_website: bool = True, include_social: bool = True):
    return SimpleNamespace(
        id=uuid4(),
        name="Pulse Studio",
        description="Boutique reformer pilates and mobility studio",
        business_category="Fitness & Wellness",
        business_type="Studio",
        city="Austin",
        state="TX",
        country="United States",
        website_url="https://pulsestudio.example" if include_website else None,
        social_profiles={"instagram": "@pulsestudio"} if include_social else {},
        products_services=[{"name": "Intro 3-Pack"}, {"name": "Monthly Unlimited"}],
        target_audience={"segment": "Working professionals ages 25-45"},
        unique_selling_points=["Small-group 6-reformer coaching"],
        competitor_names=["CoreBalance Austin"],
        preferred_language="en",
        brand_voice="Encouraging, clear, evidence-informed",
    )


def _mock_goal():
    return SimpleNamespace(
        id=uuid4(),
        goal="Generate 30 new intro-pack bookings per month",
        focus_areas=["Instagram Reels", "Local SEO"],
        timeframe="60 days",
        monthly_budget=600,
        currency="USD",
        notes="Focus on beginner-friendly morning and lunch classes",
        success_criteria={"current_monthly_intros": 12},
    )


class AgentSpecializationTests(unittest.TestCase):
    def test_all_eight_agents_have_distinct_prompts_tasks_and_deliverables(self):
        self.assertEqual(set(ROLE_SYSTEM_INSTRUCTIONS.keys()), set(ALL_EIGHT_AGENTS))
        state = _build_initial_state(_mock_business(), _mock_goal(), execution_id=str(uuid4()))
        assignments = build_task_assignments(state)
        self.assertEqual(set(assignments.keys()), set(ALL_EIGHT_AGENTS))

        titles = {a["task_title"] for a in assignments.values()}
        deliverables = {tuple(a["expected_outputs"]) for a in assignments.values()}
        self.assertEqual(len(titles), 8)
        self.assertEqual(len(deliverables), 8)
        self.assertIn("capability", assignments["business_audit"]["assigned_task"].lower())
        self.assertIn("do not duplicate the business audit", assignments["seo_geo"]["assigned_task"].lower())

    def test_orchestrator_strips_premature_completion_and_validates_outputs(self):
        state = _build_initial_state(_mock_business(), _mock_goal(), execution_id=str(uuid4()))
        mocked = AgentResponse(
            status="completed",
            summary="Goal interpreted and specialist plan dispatched.",
            findings=[
                AgentFinding(
                    title="Market research completed work",
                    detail="Market Research already completed work and found 3 competitors.",
                    evidence_type="verified",
                ),
                AgentFinding(
                    title="Parallel research stage configured",
                    detail="Parallel research dispatch configured prior to strategy.",
                    evidence_type="verified",
                ),
            ],
            outputs=["Assigned 7 specialist tasks with approval checkpoint"],
        )

        with patch("app.agents.orchestrator.invoke_structured_agent", return_value=mocked):
            update = orchestrator_node(state)

        orch = update["agent_results"]["orchestrator"]
        self.assertEqual(len(orch["findings"]), 1)
        self.assertEqual(orch["findings"][0]["evidence_type"], "assumption")
        self.assertTrue(any("Removed premature specialist completion" in w for w in orch["limitations"]))

        state_for_val = {
            **state,
            "task_assignments": update["task_assignments"],
            "agent_results": {
                "business_audit": {"status": "completed", "summary": "Identical summary", "outputs": ["A"]},
                "seo_geo": {"status": "completed", "summary": "Identical summary", "outputs": ["B"]},
            },
        }
        val = validate_specialist_outputs(state_for_val)
        self.assertTrue(any("identical" in item for item in val["blocked_or_incomplete"]))

    def test_market_research_downgrades_unverified_21_percent_claim_and_raw_json(self):
        state = _build_initial_state(_mock_business(), _mock_goal(), execution_id=str(uuid4()))
        state["task_assignments"] = build_task_assignments(state)
        state["pending_tasks"] = ["market_research"]

        fake_research = {
            "status": "completed",
            "query": "Fitness trends Austin",
            "sources": [
                {
                    "url": "https://research.example/instagram-trends",
                    "title": "Fitness Social Benchmarks",
                    "description": "Short-form video tutorials drive higher local discovery for studios.",
                    "markdown_content": "",
                }
            ],
            "credits_consumed": 1,
            "warning": None,
        }

        mocked = AgentResponse(
            status="completed",
            summary="Reviewed market trends in Austin.",
            findings=[
                AgentFinding(
                    title="Instagram 21% verified-profile claim",
                    detail="21% of verified profiles achieve higher local studio conversions.",
                    evidence_type="verified",
                    source="https://research.example/instagram-trends",
                    evidence_excerpt="Short-form video tutorials drive higher local discovery for studios.",
                ),
                AgentFinding(
                    title="Profile JSON quote misuse",
                    detail="Studio serves working professionals.",
                    evidence_type="verified",
                    source="https://research.example/instagram-trends",
                    evidence_excerpt='{"business_name": "Pulse Studio", "category": "Fitness"}',
                ),
                AgentFinding(
                    title="Video tutorial discovery",
                    detail="Short-form video tutorials drive higher local discovery for studios.",
                    evidence_type="verified",
                    source="https://research.example/instagram-trends",
                    evidence_excerpt="Short-form video tutorials drive higher local discovery for studios.",
                ),
            ],
            outputs=["Trend summary for Austin reformer pilates market"],
        )

        with (
            patch("app.agents.specialists.collect_market_research", return_value=fake_research),
            patch("app.agents.specialists.invoke_structured_agent", return_value=mocked),
        ):
            update = market_research_node(state)

        findings = update["agent_results"]["market_research"]["findings"]
        self.assertEqual(findings[0]["evidence_type"], "assumption")  # 21% not in excerpt
        self.assertEqual(findings[1]["evidence_type"], "assumption")  # JSON quote stripped
        self.assertIsNone(findings[1]["evidence_excerpt"])
        self.assertEqual(findings[2]["evidence_type"], "verified")    # Exact quote present
        self.assertEqual(
            update["agent_results"]["market_research"]["sources"],
            ["https://research.example/instagram-trends"],
        )

    def test_business_audit_filters_capabilities_and_seo_geo_reports_missing_urls(self):
        biz = _mock_business(include_website=False, include_social=False)
        state = _build_initial_state(biz, _mock_goal(), execution_id=str(uuid4()))
        state["task_assignments"] = build_task_assignments(state)
        state["pending_tasks"] = ["business_audit", "seo_geo"]

        ba_response = AgentResponse(
            status="completed",
            summary="Digital presence shows clear local differentiation but lacks website and social links.",
            findings=[
                AgentFinding(
                    title="Specialist capability overview",
                    detail="The Market Research Agent can search the web while SEO/GEO Agent checks keywords.",
                    evidence_type="assumption",
                ),
                AgentFinding(
                    title="Strong studio positioning USP",
                    detail="Small-group 6-reformer coaching differentiates beginner onboarding.",
                    evidence_type="verified",
                    evidence_excerpt='{"unique_selling_points": ["Small-group 6-reformer coaching"]}',
                ),
            ],
            outputs=["Prioritized brand and conversion onboarding fixes"],
        )

        seo_response = AgentResponse(
            status="completed",
            summary="Identified high-intent local search keywords and GEO FAQ opportunities despite missing URL.",
            findings=[
                AgentFinding(
                    title="High-intent local keyword targets",
                    detail="Target 'beginner reformer pilates Austin' (commercial/local intent) and FAQ schema.",
                    evidence_type="recommendation",
                ),
            ],
            outputs=["Local keyword map with search intent and GEO entity checklist"],
        )

        def route_mock(agent_name, task, context, expected_outputs=None):
            return ba_response if agent_name == "business_audit" else seo_response

        with patch("app.agents.specialists.invoke_structured_agent", side_effect=route_mock):
            ba_update = business_audit_node(state)
            seo_update = seo_geo_node(state)

        ba_res = ba_update["agent_results"]["business_audit"]
        self.assertEqual(len(ba_res["findings"]), 1)
        self.assertEqual(ba_res["findings"][0]["title"], "Strong studio positioning USP")
        self.assertEqual(ba_res["findings"][0]["evidence_type"], "assumption")
        self.assertIsNone(ba_res["findings"][0]["evidence_excerpt"])
        self.assertTrue(any("website" in lim.lower() for lim in ba_res["limitations"]))

        seo_res = seo_update["agent_results"]["seo_geo"]
        self.assertIn("keyword", seo_res["outputs"][0].lower())
        self.assertTrue(any("website url is available" in lim.lower() for lim in seo_res["limitations"]))
        self.assertTrue(any("social profile urls" in lim.lower() for lim in seo_res["limitations"]))

    def test_strategy_deduplicates_copied_upstream_findings_and_preserves_attribution(self):
        state = _build_initial_state(_mock_business(), _mock_goal(), execution_id=str(uuid4()))
        state["task_assignments"] = build_task_assignments(state)
        state["pending_tasks"] = ["strategy"]
        state["agent_results"] = {
            "market_research": {
                "status": "completed",
                "summary": "Local demand favors beginner mobility classes in Austin.",
                "findings": [
                    {
                        "title": "Morning commuter pilates demand",
                        "detail": "Austin working professionals strongly prefer 7am beginner reformer classes.",
                        "evidence_type": "verified",
                        "source": "https://research.example/austin-pilates",
                        "evidence_excerpt": "Austin working professionals strongly prefer 7am beginner reformer classes.",
                    }
                ],
                "outputs": ["Competitor pricing overview for Austin studios"],
                "sources": ["https://research.example/austin-pilates"],
            },
            "business_audit": {
                "status": "skipped",
                "summary": "Skipped in partial run.",
                "findings": [],
                "outputs": [],
                "sources": [],
            },
            "seo_geo": {
                "status": "completed",
                "summary": "Local pack and FAQ opportunities identified.",
                "findings": [],
                "outputs": ["Austin beginner reformer keyword list"],
                "sources": [],
            },
        }

        copied_strategy = AgentResponse(
            status="completed",
            summary="Prioritized 60-day intro-pack growth plan linking morning demand to local SEO.",
            findings=[
                # Verbatim copy of upstream market_research finding without related_source_agent
                AgentFinding(
                    title="Morning commuter pilates demand",
                    detail="Austin working professionals strongly prefer 7am beginner reformer classes.",
                    evidence_type="verified",
                    source="https://research.example/austin-pilates",
                    evidence_excerpt="Austin working professionals strongly prefer 7am beginner reformer classes.",
                ),
                # Genuinely independent Strategy synthesis
                AgentFinding(
                    title="Prioritize 7am Intro 3-Pack funnel",
                    detail="Launch dedicated 7am beginner intro offer backed by local search landing page (hypothesis: +10 bookings/mo).",
                    evidence_type="recommendation",
                    related_source_agent="market_research",
                ),
            ],
            outputs=[
                "Competitor pricing overview for Austin studios",  # Duplicate output
                "Phase 1 (Weeks 1-4): Launch 7am Intro 3-Pack landing page & GBP campaign",
            ],
        )

        with patch("app.agents.specialists.invoke_structured_agent", return_value=copied_strategy):
            strat_update = strategy_node(state)

        strat_res = strat_update["agent_results"]["strategy"]
        self.assertEqual(len(strat_res["new_findings"]), 1)
        self.assertEqual(strat_res["new_findings"][0]["title"], "Prioritize 7am Intro 3-Pack funnel")
        self.assertTrue(
            any("[market_research]" in ref and "Morning commuter pilates demand" in ref for ref in strat_res["referenced_upstream_findings"])
        )
        self.assertEqual(
            strat_res["outputs"],
            ["Phase 1 (Weeks 1-4): Launch 7am Intro 3-Pack landing page & GBP campaign"],
        )
        self.assertTrue(any("business_audit skipped" in lim for lim in strat_res["limitations"]))

    def test_content_campaign_approval_and_performance_role_contracts(self):
        checkpointer = InMemorySaver()
        graph = build_growthpilot_graph(checkpointer=checkpointer)
        state = _build_initial_state(_mock_business(), _mock_goal(), execution_id=str(uuid4()))
        config = {"configurable": {"thread_id": "specialization-e2e-1"}}

        def role_mock(agent_name, task, context, expected_outputs=None):
            if agent_name == "content_creation":
                return AgentResponse(
                    status="completed",
                    summary="Created 2 ready-to-review draft assets with hooks, scenes, captions, and schedule.",
                    content_drafts=[
                        ContentDraftItem(
                            content_format="Instagram Reel script",
                            topic="First-time Reformer Walkthrough",
                            target_audience="Austin working professionals ages 25-45",
                            purpose="Reduce beginner anxiety and drive Intro 3-Pack bookings",
                            draft_content="Hook: Nervous for your first reformer class? Scene 1: Show studio setup...",
                            cta="Book your Intro 3-Pack via link in bio",
                            related_strategic_priority="7am Intro 3-Pack funnel",
                            proposed_schedule="Tuesday 7:30 AM CST (Draft)",
                            hashtags=["#AustinPilates", "#ReformerBeginner"],
                        )
                    ],
                )
            if agent_name == "campaign_execution":
                return AgentResponse(
                    status="completed",
                    summary="Prepared approval-gated Instagram + Local Search campaign plan.",
                    campaign_plan=CampaignPlanItem(
                        campaign_objective="Generate 30 Intro 3-Pack bookings in 60 days",
                        target_audience="Austin commuters ages 25-45",
                        campaign_concept="Morning Reset Intro 3-Pack Launch",
                        related_content_drafts=["First-time Reformer Walkthrough Reel"],
                        channel="Instagram Reels + Google Business Profile",
                        proposed_schedule="Weeks 1-4 rollout pending approval",
                        required_resources=["Reformer Reel footage", "Booking landing link"],
                        budget="USD 600/month (requires owner approval before spend)",
                        dependencies=["Owner approval", "External ad account connection"],
                        approval_requirements=["Human sign-off on creative & budget"],
                        execution_state="executed",  # Premature! Must be clamped before approval
                    ),
                    outputs=["Campaign brief: Morning Reset Intro 3-Pack Launch"],
                )
            if agent_name == "performance_optimization":
                return AgentResponse(
                    status="completed",
                    summary="Evaluated baselines vs proposed KPIs with live analytics marked unavailable.",
                    performance_report=PerformanceMetricsReport(
                        measured_metrics={"follower_growth": "+21%"},  # Must be cleared when unconnected!
                        user_supplied_baselines={"current_monthly_intros": 12},
                        industry_benchmarks=["Market Research note: short-form video supports local discovery"],
                        proposed_kpis=["Target 30 Intro 3-Pack bookings/month"],
                        optimization_hypotheses=["Test 7am vs 12pm Reel hook CTA click-through rate"],
                        measurement_requirements=["Connect Instagram Insights & booking UTM tracking"],
                        next_measurement_period="14 days post-launch",
                    ),
                    outputs=["Measurement readiness and KPI separation framework"],
                )
            return AgentResponse(
                status="completed",
                summary=f"Distinct {agent_name} work.",
                outputs=[f"{agent_name} deliverable"],
            )

        fake_research = {
            "status": "completed",
            "query": "Fitness trends Austin",
            "sources": [],
            "credits_consumed": 0,
            "warning": None,
        }

        with (
            patch("app.agents.orchestrator.invoke_structured_agent", side_effect=role_mock),
            patch("app.agents.specialists.invoke_structured_agent", side_effect=role_mock),
            patch("app.agents.specialists.collect_market_research", return_value=fake_research),
        ):
            for _ in graph.stream(state, config=config, stream_mode="updates"):
                pass

            interrupted = graph.get_state(config).values
            self.assertEqual(
                interrupted["agent_results"]["campaign_execution"]["campaign_plan"]["execution_state"],
                "awaiting_approval",
            )
            self.assertEqual(
                interrupted["agent_results"]["content_creation"]["content_drafts"][0]["status"],
                "draft",
            )

            for _ in graph.stream(
                Command(resume={"decision": "approved", "reason": "Creative approved"}),
                config=config,
                stream_mode="updates",
            ):
                pass

        final = graph.get_state(config).values
        self.assertEqual(
            final["agent_results"]["campaign_execution"]["campaign_plan"]["execution_state"],
            "not_connected",
        )
        perf_report = final["agent_results"]["performance_optimization"]["performance_report"]
        self.assertEqual(perf_report["measured_metrics"], {})
        self.assertEqual(perf_report["user_supplied_baselines"], {"current_monthly_intros": 12})
        self.assertTrue(len(perf_report["proposed_kpis"]) == 1)

    def test_content_creation_flags_generic_meta_advice_without_actual_drafts(self):
        state = _build_initial_state(_mock_business(), _mock_goal(), execution_id=str(uuid4()))
        state["task_assignments"] = build_task_assignments(state)
        state["pending_tasks"] = ["content_creation"]

        weak_content = AgentResponse(
            status="completed",
            summary="Recommended posting Reels.",
            outputs=["Create engaging Reels for morning visibility"],
            content_drafts=[],
        )
        with patch("app.agents.specialists.invoke_structured_agent", return_value=weak_content):
            update = content_creation_node(state)

        content_res = update["agent_results"]["content_creation"]
        self.assertEqual(content_res["status"], "failed")
        self.assertEqual(content_res["validation_status"], "failed_validation")
        self.assertEqual(update["failed_tasks"], ["content_creation"])
        self.assertNotIn("content_creation", update.get("completed_tasks", []))
        self.assertTrue(any("concrete draft assets" in lim.lower() for lim in content_res["limitations"]))

    def test_parallel_research_agents_assign_independent_finding_ids_and_zero_upstream(self):
        state = _build_initial_state(_mock_business(), _mock_goal(), execution_id=str(uuid4()))
        state["task_assignments"] = build_task_assignments(state)
        state["pending_tasks"] = ["market_research", "business_audit", "seo_geo"]

        fake_research = {
            "status": "completed",
            "query": "Fitness trends Austin",
            "sources": [],
            "credits_consumed": 0,
            "warning": None,
        }

        def parallel_mock(agent_name, task, context, expected_outputs=None):
            return AgentResponse(
                status="completed",
                summary=f"Independent {agent_name} domain output.",
                findings=[
                    AgentFinding(
                        title=f"{agent_name} finding",
                        detail=(
                            "Target local commercial keyword intent in Austin"
                            if agent_name == "seo_geo"
                            else f"Domain-specific insight from {agent_name}"
                        ),
                        evidence_type="assumption",
                    )
                ],
                outputs=[f"{agent_name} deliverable"],
            )

        with (
            patch("app.agents.specialists.collect_market_research", return_value=fake_research),
            patch("app.agents.specialists.invoke_structured_agent", side_effect=parallel_mock),
        ):
            mr_up = market_research_node(state)
            ba_up = business_audit_node(state)
            seo_up = seo_geo_node(state)

        self.assertEqual(mr_up["agent_results"]["market_research"]["upstream_inputs"], {})
        self.assertEqual(ba_up["agent_results"]["business_audit"]["upstream_inputs"], {})
        self.assertEqual(seo_up["agent_results"]["seo_geo"]["upstream_inputs"], {})
        self.assertEqual(mr_up["agent_results"]["market_research"]["findings"][0]["finding_id"], "MR-1")
        self.assertEqual(ba_up["agent_results"]["business_audit"]["findings"][0]["finding_id"], "BA-1")
        self.assertEqual(seo_up["agent_results"]["seo_geo"]["findings"][0]["finding_id"], "SEO-1")

    def test_paraphrased_and_retitled_copies_detected_while_legitimate_references_preserved(self):
        state = _build_initial_state(_mock_business(), _mock_goal(), execution_id=str(uuid4()))
        state["task_assignments"] = build_task_assignments(state)
        state["pending_tasks"] = ["strategy"]
        state["agent_results"] = {
            "market_research": {
                "status": "completed",
                "summary": "Austin working professionals favor morning reformer sessions before work.",
                "findings": [
                    {
                        "finding_id": "MR-1",
                        "owner_agent": "market_research",
                        "title": "Morning commuter pilates demand",
                        "detail": "Austin working professionals strongly prefer 7am beginner reformer classes.",
                        "evidence_type": "verified",
                        "source": "https://research.example/austin-pilates",
                        "evidence_excerpt": "Austin working professionals strongly prefer 7am beginner reformer classes.",
                    }
                ],
                "outputs": ["Competitor pricing overview for Austin studios"],
                "sources": ["https://research.example/austin-pilates"],
            },
            "business_audit": {
                "status": "completed",
                "summary": "Studio positioning is clear but booking funnel lacks beginner trial CTA.",
                "findings": [
                    {
                        "finding_id": "BA-1",
                        "owner_agent": "business_audit",
                        "title": "Missing website URL and trial CTA",
                        "detail": "No website URL or booking landing page is supplied in the business profile.",
                        "evidence_type": "assumption",
                    }
                ],
                "outputs": ["Digital presence conversion gap checklist"],
                "sources": [],
            },
            "seo_geo": {
                "status": "completed",
                "summary": "Local commercial keywords uncaptured.",
                "findings": [],
                "outputs": ["Local keyword opportunities with commercial intent"],
                "sources": [],
            },
        }

        mixed_strategy = AgentResponse(
            status="completed",
            summary="Prioritized 60-day growth plan converting beginner morning demand into booked intro packs.",
            findings=[
                # 1) Retitled & lightly paraphrased copy of BA-1 (new title, paraphrased observation, even sets related_source_agent!)
                AgentFinding(
                    title="Online Website Presence Gap",
                    detail="There is no website URL or booking landing page supplied in the business profile currently.",
                    evidence_type="assumption",
                    related_source_agent="business_audit",
                ),
                # 2) Paraphrased copy of MR-1
                AgentFinding(
                    title="Early Reformer Class Interest",
                    detail="Working professionals in Austin strongly prefer beginner reformer classes at 7am.",
                    evidence_type="assumption",
                ),
                # 3) Legitimate Strategy synthesis referencing MR-1 with real prioritization + KPI + timeline
                AgentFinding(
                    title="Phase 1 Priority: Launch 7am Intro 3-Pack Conversion Funnel",
                    detail="Because MR-1 highlights 7am beginner demand, prioritize a dedicated intro-pack schedule and local GBP offer in Weeks 1-4 (hypothesis: reach 30 intro packs/month).",
                    evidence_type="recommendation",
                    related_source_agent="market_research",
                    referenced_finding_ids=["MR-1"],
                ),
            ],
            outputs=["Phase 1-3 milestone roadmap aligned to 60-day Intro 3-Pack KPI"],
        )

        with patch("app.agents.specialists.invoke_structured_agent", return_value=mixed_strategy):
            strat_up = strategy_node(state)

        strat_res = strat_up["agent_results"]["strategy"]
        self.assertEqual(strat_res["status"], "completed")
        self.assertEqual(len(strat_res["new_findings"]), 1)
        self.assertEqual(strat_res["new_findings"][0]["title"], "Phase 1 Priority: Launch 7am Intro 3-Pack Conversion Funnel")
        self.assertEqual(strat_res["new_findings"][0]["referenced_finding_ids"], ["MR-1"])
        self.assertIn("BA-1", strat_res["referenced_finding_ids"])
        self.assertIn("MR-1", strat_res["referenced_finding_ids"])
        self.assertGreaterEqual(len(strat_res["referenced_upstream_findings"]), 2)

    def test_missing_or_filler_deliverables_prevent_false_completed_status(self):
        state = _build_initial_state(_mock_business(), _mock_goal(), execution_id=str(uuid4()))
        state["task_assignments"] = build_task_assignments(state)

        # 1) SEO/GEO emitting ONLY profile-completeness filler with no SEO/GEO work -> must fail validation
        seo_filler = AgentResponse(
            status="completed",
            summary="Reviewed the supplied business profile completeness.",
            findings=[
                AgentFinding(
                    title="Profile completeness review",
                    detail="Incomplete business profile with missing website information.",
                    evidence_type="assumption",
                )
            ],
            outputs=[],
        )
        state["pending_tasks"] = ["seo_geo"]
        with patch("app.agents.specialists.invoke_structured_agent", return_value=seo_filler):
            seo_up = seo_geo_node(state)
        self.assertEqual(seo_up["agent_results"]["seo_geo"]["status"], "failed")
        self.assertEqual(seo_up["failed_tasks"], ["seo_geo"])

        # 2) Campaign Execution missing campaign_plan -> must fail validation
        cmp_missing = AgentResponse(
            status="completed",
            summary="Campaign recommendation summary.",
            outputs=["Focus on local growth"],
            campaign_plan=None,
        )
        state["pending_tasks"] = ["campaign_execution"]
        with patch("app.agents.specialists.invoke_structured_agent", return_value=cmp_missing):
            cmp_up = campaign_execution_node(state)
        self.assertEqual(cmp_up["agent_results"]["campaign_execution"]["status"], "failed")
        self.assertEqual(cmp_up["failed_tasks"], ["campaign_execution"])

        # 3) Performance Optimization missing performance_report -> must fail validation
        perf_missing = AgentResponse(
            status="completed",
            summary="General advice without metric separation.",
            outputs=["Keep posting weekly"],
            performance_report=None,
        )
        state["pending_tasks"] = ["performance_optimization"]
        with patch("app.agents.specialists.invoke_structured_agent", return_value=perf_missing):
            perf_up = performance_optimization_node(state)
        self.assertEqual(perf_up["agent_results"]["performance_optimization"]["status"], "failed")
        self.assertEqual(perf_up["failed_tasks"], ["performance_optimization"])
        self.assertEqual(perf_up["next_action"], "workflow_failed")

    def test_historical_execution_without_started_at_returns_none_safely(self):
        legacy_exec = SimpleNamespace(
            id=uuid4(),
            business_id=uuid4(),
            goal_id=uuid4(),
            status="completed",
            state_snapshot={
                "agent_results": {
                    "business_audit": {
                        "agent_id": "business_audit",
                        "status": "completed",
                        "summary": "Legacy audit summary",
                    }
                },
                "completed_tasks": ["business_audit"],
                "failed_tasks": [],
                "execution_history": [],
            },
            agent_results={
                "business_audit": {
                    "agent_id": "business_audit",
                    "status": "completed",
                    "summary": "Legacy audit summary",
                }
            },
        )

        detail = get_agent_execution_detail(legacy_exec, "business-audit")
        self.assertIsNone(detail["execution_started_at"])
        self.assertIsNone(detail["execution_completed_at"])
        self.assertIsNone(detail["execution_error_message"])
        self.assertEqual(detail["result"]["summary"], "Legacy audit summary")
        self.assertEqual(detail["status"], "completed")

    def test_current_execution_with_started_at_returns_timestamps(self):
        started = datetime(2026, 12, 5, 10, 0, tzinfo=timezone.utc)
        completed = datetime(2026, 12, 5, 10, 5, tzinfo=timezone.utc)
        current_exec = SimpleNamespace(
            id=uuid4(),
            business_id=uuid4(),
            goal_id=uuid4(),
            status="completed",
            started_at=started,
            completed_at=completed,
            error_message=None,
            state_snapshot={
                "business_profile": {"business_name": "Pulse Studio"},
                "business_goal": {"goal": "Increase intro packs"},
                "agent_results": {
                    "business_audit": {
                        "agent_id": "business_audit",
                        "status": "completed",
                        "summary": "Current audit summary",
                        "work_performed": ["Audited profile metadata"],
                    }
                },
                "completed_tasks": ["business_audit"],
                "failed_tasks": [],
                "execution_history": [],
            },
            agent_results={
                "business_audit": {
                    "agent_id": "business_audit",
                    "status": "completed",
                    "summary": "Current audit summary",
                    "work_performed": ["Audited profile metadata"],
                }
            },
        )

        detail = get_agent_execution_detail(current_exec, "business-audit")
        self.assertEqual(detail["execution_started_at"], started)
        self.assertEqual(detail["execution_completed_at"], completed)
        self.assertIsNone(detail["execution_error_message"])
        self.assertEqual(detail["business_name"], "Pulse Studio")
        self.assertEqual(detail["goal_text"], "Increase intro packs")
        self.assertTrue(detail["has_recorded_work"])

    def test_business_audit_assignment_assesses_business_capability_and_separates_seo_geo(self):
        state = _build_initial_state(_mock_business(), _mock_goal(), execution_id=str(uuid4()))
        assignments = build_task_assignments(state)

        ba_task = assignments["business_audit"]["assigned_task"].lower()
        seo_task = assignments["seo_geo"]["assigned_task"].lower()

        self.assertIn("business capability", ba_task)
        self.assertIn("resources", ba_task)
        self.assertIn("digital assets", ba_task)
        self.assertIn("never report growthpilot agent capabilities", ba_task)
        self.assertNotIn("keyword", ba_task)

        self.assertIn("keyword opportunities", seo_task)
        self.assertIn("do not duplicate the business audit", seo_task)

    def test_template_prefixed_distinct_outputs_are_not_falsely_deduplicated(self):
        state = _build_initial_state(_mock_business(), _mock_goal(), execution_id=str(uuid4()))
        state["task_assignments"] = build_task_assignments(state)
        state["pending_tasks"] = ["strategy"]
        state["agent_results"] = {
            "market_research": {
                "status": "completed",
                "summary": "Market trend analysis.",
                "findings": [
                    {
                        "finding_id": "MR-1",
                        "owner_agent": "market_research",
                        "title": "Competitor demand signal",
                        "detail": "Morning commuters seek quick intro classes before work.",
                        "evidence_type": "assumption",
                    }
                ],
                "outputs": ["UNIQUE_DELIVERABLE::market_research"],
            },
            "business_audit": {
                "status": "completed",
                "summary": "Audit completed.",
                "findings": [],
                "outputs": ["UNIQUE_DELIVERABLE::business_audit"],
            },
            "seo_geo": {
                "status": "completed",
                "summary": "SEO completed.",
                "findings": [],
                "outputs": ["UNIQUE_DELIVERABLE::seo_geo"],
            },
        }

        distinct_strat = AgentResponse(
            status="completed",
            summary="Independent strategy deliverables.",
            findings=[
                AgentFinding(
                    title="Copied finding",
                    detail="Morning commuters seek quick intro classes before work.",
                    evidence_type="assumption",
                )
            ],
            outputs=["UNIQUE_DELIVERABLE::strategy"],
        )
        with patch("app.agents.specialists.invoke_structured_agent", return_value=distinct_strat):
            strat_up = strategy_node(state)

        strat_res = strat_up["agent_results"]["strategy"]
        self.assertEqual(strat_res["outputs"], ["UNIQUE_DELIVERABLE::strategy"])
        self.assertTrue(any("[market_research] [MR-1]" in r for r in strat_res["referenced_upstream_findings"]))


if __name__ == "__main__":
    unittest.main()
