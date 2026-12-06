from datetime import datetime, timezone
import re
from typing import Any
from urllib.parse import urlsplit

from app.agents.state import GrowthPilotState, TaskAssignment
from app.llm.structured import invoke_structured_agent


SPECIALIST_TASKS = {
    "market_research": (
        "Research external market trends, target audience behavior, relevant competitors "
        "(only where business context suffices), opportunities, and threats. Collect credible "
        "sources with exact supporting quotations, distinguish industry benchmarks from "
        "business-specific facts, and explicitly record research limitations."
    ),
    "business_audit": (
        "Audit the supplied business profile, positioning, products/services, brand voice, "
        "website/social metadata, and customer conversion journey. Identify strengths, weaknesses, "
        "missing information, conversion gaps, and branding fixes. Never report GrowthPilot "
        "specialist capabilities as business findings, never copy market research stats, and "
        "never claim to have crawled unvisited pages."
    ),
    "seo_geo": (
        "Independently analyze search keywords, search intent, local SEO opportunities, on-page "
        "optimization (where a website URL is available), and Generative Engine Optimization (GEO / "
        "AI assistant citability). Do NOT duplicate the Business Audit profile completeness summary "
        "and never claim unmeasured rankings or search volume."
    ),
    "strategy": (
        "Synthesize Market Research, Business Audit, and SEO/GEO inputs into an actionable growth "
        "strategy connected directly to the business goal. Provide strategic priorities, specific "
        "actions with rationale, expected outcomes clearly marked as hypotheses/estimates, "
        "dependencies, timeline, measurable KPIs, and risks/upstream conflicts without copying upstream findings."
    ),
    "content_creation": (
        "Produce ACTUAL ready-to-review marketing content drafts aligned to Strategy (Instagram "
        "Reel concepts and scripts, opening hooks, scene-by-scene outlines, captions, CTAs, "
        "carousel outlines, story ideas, hashtags, and a draft content calendar). Do NOT repeat "
        "strategy recommendations or return meta-advice like 'prioritize Reels'; keep all assets in draft status."
    ),
    "campaign_execution": (
        "Convert Strategy and Content Creation drafts into an executable, approval-gated campaign "
        "plan detailing objective, audience, concept, linked content drafts, channel, proposed "
        "schedule, required resources, budget (only if supplied), dependencies, approval gates, "
        "and truthful execution states (draft_prepared/awaiting_approval/not_connected)."
    ),
    "performance_optimization": (
        "Evaluate performance readiness by strictly separating (1) actual measured metrics, "
        "(2) user-supplied baselines, (3) industry benchmarks (from research, not business results), "
        "(4) proposed KPIs, and (5) optimization hypotheses plus measurement requirements."
    ),
}


PARALLEL_TASKS = [
    "market_research",
    "business_audit",
    "seo_geo",
]

ORCHESTRATOR_TASK = (
    "Interpret the business goal and available profile, break the objective into distinct "
    "specialist assignments and dependencies, coordinate parallel initial dispatch "
    "(market_research, business_audit, seo_geo) followed by strategy, content_creation, "
    "campaign_execution, human approval, and performance_optimization, establish output "
    "validation criteria, and track blocked or incomplete items without inventing specialist findings."
)

_PREMATURE_CLAIM_TERMS = (
    "completed work",
    "already completed",
    "finished research",
    "audit confirmed",
    "seo results show",
)

_GENERIC_BRAND_WORDS = {
    "the", "and", "for", "cafe", "coffee", "bakery", "bistro", "restaurant",
    "studio", "shop", "store", "kitchen", "bar", "grill", "salon", "spa",
    "clinic", "agency", "services", "service", "group", "co", "company",
    "inc", "llc", "ltd", "corp", "local", "online", "digital",
}

_PLACEHOLDER_HOSTS = {"example.com", "example.org", "example.net"}


def verify_business_website_match(
    business_name: str,
    website_url: Any,
) -> dict[str, Any]:
    """
    Verify whether a user-supplied website domain plausibly belongs to the supplied
    business name. Never hardcodes specific brands; flags mismatches generically.
    """

    if not isinstance(website_url, str) or not website_url.strip():
        return {
            "status": "missing",
            "verified": False,
            "supplied_url": None,
            "verified_url": None,
            "host": None,
            "foreign_domain_label": None,
            "warning": None,
        }

    raw_url = website_url.strip()
    if "not provided" in raw_url.lower():
        return {
            "status": "missing",
            "verified": False,
            "supplied_url": None,
            "verified_url": None,
            "host": None,
            "foreign_domain_label": None,
            "warning": None,
        }

    candidate = raw_url if "://" in raw_url else f"https://{raw_url}"
    try:
        parsed = urlsplit(candidate)
        host = (parsed.hostname or "").lower().lstrip(".")
    except ValueError:
        host = ""

    if not host or "." not in host:
        return {
            "status": "invalid",
            "verified": False,
            "supplied_url": raw_url,
            "verified_url": None,
            "host": None,
            "foreign_domain_label": None,
            "warning": f"Supplied website '{raw_url}' is not a valid domain URL; treating website as unavailable.",
        }

    bare_host = host[4:] if host.startswith("www.") else host
    labels = [p for p in bare_host.split(".") if p]
    primary_label = labels[0] if labels else bare_host

    if bare_host in _PLACEHOLDER_HOSTS:
        return {
            "status": "unverified_placeholder",
            "verified": False,
            "supplied_url": raw_url,
            "verified_url": None,
            "host": bare_host,
            "foreign_domain_label": None,
            "warning": f"Supplied website '{raw_url}' uses a placeholder domain ({bare_host}); website research is unavailable.",
        }

    all_tokens = re.findall(r"[a-z0-9]{2,}", (business_name or "").lower())
    brand_tokens = [tok for tok in all_tokens if tok not in _GENERIC_BRAND_WORDS]
    if not brand_tokens:
        brand_tokens = [tok for tok in all_tokens if tok not in {"the", "and", "for"}]

    domain_joined = "".join(labels[:-1]) if len(labels) > 1 else bare_host
    joined_brand = "".join(brand_tokens)
    acronym = "".join(tok[0] for tok in all_tokens) if len(all_tokens) >= 3 else ""

    matched = (
        not brand_tokens
        or any(len(tok) >= 3 and tok in domain_joined for tok in brand_tokens)
        or (len(joined_brand) >= 4 and joined_brand in domain_joined)
        or (len(acronym) >= 3 and acronym == primary_label)
    )

    if matched:
        return {
            "status": "matched",
            "verified": True,
            "supplied_url": raw_url,
            "verified_url": raw_url,
            "host": bare_host,
            "foreign_domain_label": None,
            "warning": None,
        }

    return {
        "status": "mismatch",
        "verified": False,
        "supplied_url": raw_url,
        "verified_url": None,
        "host": bare_host,
        "foreign_domain_label": primary_label,
        "warning": (
            f"User-profile data issue: supplied website '{raw_url}' (domain '{bare_host}') does not match "
            f"business name '{business_name}'. Do not attribute '{primary_label}' products, keywords, "
            "competitors, or identity to this business; website-dependent research is treated as unavailable "
            "until the profile URL is corrected."
        ),
    }


def _format_location(profile: dict[str, Any]) -> str:
    loc = profile.get("location")
    if isinstance(loc, str) and loc.strip():
        return loc.strip()
    parts = [profile.get("city"), profile.get("state"), profile.get("country")]
    return ", ".join(str(p).strip() for p in parts if p and str(p).strip())


def build_canonical_business_context(
    profile: dict[str, Any],
    goal_data: dict[str, Any],
) -> tuple[dict[str, Any], dict[str, Any]]:
    """Build identical canonical business/goal context and website verification for all 8 agents."""

    business_name = str(
        profile.get("business_name")
        or profile.get("name")
        or "this business"
    ).strip()
    category = str(
        profile.get("business_category")
        or profile.get("category")
        or profile.get("business_type")
        or profile.get("type")
        or "business"
    ).strip()
    location = _format_location(profile)
    raw_website = profile.get("website_url") or profile.get("website")
    verification = verify_business_website_match(business_name, raw_website)

    goal_text = str(goal_data.get("goal") or "Achieve sustainable business growth")
    focus_areas = list(goal_data.get("focus_areas") or [])
    timeframe = str(goal_data.get("timeframe") or "unspecified timeframe")
    monthly_budget = goal_data.get("monthly_budget")
    currency = str(goal_data.get("currency") or "USD")

    canonical = {
        "business_name": business_name,
        "category": category,
        "location": location or None,
        "website_url": verification["verified_url"],
        "website_verification_status": verification["status"],
        "supplied_website_url": verification["supplied_url"] if verification["status"] in {"mismatch", "invalid"} else verification["verified_url"],
        "website_data_warning": verification["warning"],
        "goal": goal_text,
        "focus_areas": focus_areas,
        "timeframe": timeframe,
        "monthly_budget": monthly_budget,
        "currency": currency,
    }
    return canonical, verification


def build_task_assignments(state: GrowthPilotState) -> dict[str, TaskAssignment]:
    """Build explicit, business- and goal-specific task assignments for all eight agents."""

    execution_id = str(state.get("execution_id") or "")
    business_id = str(state.get("business_id") or "")
    goal_id = str(state.get("goal_id") or "")
    profile = dict(state.get("business_profile") or {})
    goal_data = dict(state.get("business_goal") or {})

    shared_business_context, website_verification = build_canonical_business_context(profile, goal_data)
    business_name = shared_business_context["business_name"]
    category = shared_business_context["category"]
    location = shared_business_context["location"] or ""
    verified_website = shared_business_context["website_url"]
    website = (
        verified_website
        or (f"unverified mismatch ({website_verification['supplied_url']})" if website_verification["status"] == "mismatch" else "not provided")
    )
    goal_text = shared_business_context["goal"]
    focus_areas = shared_business_context["focus_areas"]
    timeframe = shared_business_context["timeframe"]
    monthly_budget = shared_business_context["monthly_budget"]
    currency = shared_business_context["currency"]

    focus_summary = ", ".join(str(f) for f in focus_areas) if focus_areas else "general growth"
    location_phrase = f" in {location}" if location else ""
    budget_phrase = (
        f" within a {currency} {monthly_budget}/month budget"
        if monthly_budget is not None
        else ""
    )

    return {
        "orchestrator": {
            "agent_id": "orchestrator",
            "task_title": f"Coordinate growth workflow for {business_name}",
            "assigned_task": (
                f"Interpret the {timeframe} growth goal ('{goal_text}') for {business_name} "
                f"({category}{location_phrase}), construct distinct non-overlapping task "
                "assignments for all specialist agents, define parallel/sequential dependencies "
                "and output validation gates, and flag missing context or blocked items without "
                "inventing specialist findings."
            ),
            "business_id": business_id,
            "goal_id": goal_id,
            "execution_id": execution_id,
            "business_context": shared_business_context,
            "required_inputs": ["business_profile", "business_goal"],
            "expected_outputs": [
                "Goal interpretation for this workflow run",
                "Task assignments and dependency plan across all eight agents",
                "Coordination decisions, validation rules, and blocked/incomplete flags",
            ],
            "dependencies": [],
            "tool_permissions": ["ollama_structured_llm"],
        },
        "market_research": {
            "agent_id": "market_research",
            "task_title": f"Research market trends & competitors for {business_name}",
            "assigned_task": (
                f"Research external market trends, customer behavior, relevant competitors, and "
                f"market opportunities/threats for {business_name} ({category}{location_phrase}) "
                f"aligned with '{goal_text}' ({focus_summary}). Cite retrieved Olostep URLs with "
                "exact quotations for verified findings, separate general industry stats from "
                "business-specific facts, and document research gaps."
            ),
            "business_id": business_id,
            "goal_id": goal_id,
            "execution_id": execution_id,
            "business_context": {
                **shared_business_context,
                "target_audience": profile.get("target_audience") or {},
                "competitor_names": profile.get("competitor_names") or [],
            },
            "required_inputs": ["business_profile", "business_goal", "olostep_web_search"],
            "expected_outputs": [
                "Market trends and customer audience insights",
                "Competitor findings and market opportunities (source-backed only)",
                "Source URLs, exact excerpts, and explicit research limitations",
            ],
            "dependencies": ["orchestrator"],
            "tool_permissions": ["olostep_search_web", "ollama_structured_llm"],
        },
        "business_audit": {
            "agent_id": "business_audit",
            "task_title": f"Audit digital presence, brand & conversion for {business_name}",
            "assigned_task": (
                f"Assess {business_name}'s business capability, available resources, and supplied "
                f"digital assets—including its business profile, website metadata ({website}), "
                "social profiles, products/services, unique selling points, brand positioning, "
                f"and customer conversion path—relative to '{goal_text}'. Produce audit "
                "strengths, weaknesses, missing business details, conversion gaps, and prioritized "
                "fixes. Never report GrowthPilot agent capabilities, market statistics, or unvisited "
                "site crawl claims as audit findings."
            ),
            "business_id": business_id,
            "goal_id": goal_id,
            "execution_id": execution_id,
            "business_context": {
                **shared_business_context,
                "description": profile.get("description"),
                "social_profiles": profile.get("social_profiles") or {},
                "products_services": profile.get("products_services") or [],
                "unique_selling_points": profile.get("unique_selling_points") or [],
                "brand_voice": profile.get("brand_voice"),
            },
            "required_inputs": ["business_profile", "business_goal"],
            "expected_outputs": [
                "Current digital presence assessment (strengths, weaknesses, branding)",
                "Conversion path gaps and missing business information",
                "Prioritized digital presence improvement actions",
            ],
            "dependencies": ["orchestrator"],
            "tool_permissions": ["ollama_structured_llm"],
        },
        "seo_geo": {
            "agent_id": "seo_geo",
            "task_title": f"Analyze SEO keywords & AI search (GEO) for {business_name}",
            "assigned_task": (
                f"Conduct dedicated Search Engine Optimization (SEO) and Generative Engine "
                f"Optimization (GEO) analysis for {business_name} ({website}{location_phrase}) "
                f"supporting '{goal_text}'. Deliver keyword opportunities labeled with search intent, "
                "on-page/technical actions (only where site access exists), local search actions "
                "(where location suffices), GEO citability/structured content guidance, and explicit "
                "search visibility limitations. Do NOT duplicate the Business Audit report or invent rankings."
            ),
            "business_id": business_id,
            "goal_id": goal_id,
            "execution_id": execution_id,
            "business_context": {
                **shared_business_context,
                "products_services": profile.get("products_services") or [],
                "target_audience": profile.get("target_audience") or {},
            },
            "required_inputs": ["business_profile", "business_goal"],
            "expected_outputs": [
                "Keyword opportunities with search intent classification",
                "Local SEO, on-page SEO, and GEO / AI assistant visibility actions",
                "Explicit search visibility limitations (unverified rankings/missing URLs)",
            ],
            "dependencies": ["orchestrator"],
            "tool_permissions": ["ollama_structured_llm"],
        },
        "strategy": {
            "agent_id": "strategy",
            "task_title": f"Build prioritized {timeframe} growth strategy for {business_name}",
            "assigned_task": (
                f"Synthesize validated Market Research, Business Audit, and SEO/GEO findings "
                f"into an independent, prioritized {timeframe} growth strategy for {business_name} "
                f"targeting '{goal_text}'{budget_phrase}. Define strategic pillars, specific actions "
                "with goal-linked rationale, expected outcomes labeled as hypotheses/estimates, "
                "dependencies, timeline, measurable KPIs, and upstream evidence gaps without copying raw findings."
            ),
            "business_id": business_id,
            "goal_id": goal_id,
            "execution_id": execution_id,
            "business_context": shared_business_context,
            "required_inputs": ["market_research", "business_audit", "seo_geo", "business_goal"],
            "expected_outputs": [
                "Prioritized growth strategy and specific goal-linked actions with rationale",
                "Phased timeline, dependencies, measurable KPIs, and hypothesis-labeled outcomes",
                "Risks, conflicts, and upstream evidence limitations",
            ],
            "dependencies": ["market_research", "business_audit", "seo_geo"],
            "tool_permissions": ["ollama_structured_llm"],
        },
        "content_creation": {
            "agent_id": "content_creation",
            "task_title": f"Produce concrete content drafts & calendar for {business_name}",
            "assigned_task": (
                f"Generate actual, ready-to-review marketing content deliverables for {business_name} "
                f"aligned with Strategy, brand voice ({profile.get('brand_voice') or 'unspecified'}), "
                f"and '{goal_text}'. Populate concrete Reel scripts/concepts, opening hooks, "
                "scene-by-scene outlines, captions, CTAs, carousel/story outlines, hashtags, and a "
                "proposed content schedule in draft status. Do NOT repeat strategy advice or claim posts are published."
            ),
            "business_id": business_id,
            "goal_id": goal_id,
            "execution_id": execution_id,
            "business_context": {
                **shared_business_context,
                "brand_voice": profile.get("brand_voice"),
                "preferred_language": profile.get("preferred_language"),
                "unique_selling_points": profile.get("unique_selling_points") or [],
                "products_services": profile.get("products_services") or [],
            },
            "required_inputs": ["strategy", "business_audit", "seo_geo", "business_profile"],
            "expected_outputs": [
                "Concrete Reel concepts, full scripts, hooks, and scene-by-scene outlines",
                "Ready-to-review captions, CTAs, carousel/story ideas, and relevant hashtags (draft only)",
                "Proposed content calendar linking each piece to strategic priority",
            ],
            "dependencies": ["strategy", "business_audit", "seo_geo"],
            "tool_permissions": ["ollama_structured_llm"],
        },
        "campaign_execution": {
            "agent_id": "campaign_execution",
            "task_title": f"Prepare approval-gated campaign plan for {business_name}",
            "assigned_task": (
                f"Translate Strategy and Content Creation drafts into an approval-gated campaign "
                f"execution plan for {business_name} targeting '{goal_text}'{budget_phrase}. Specify "
                "campaign objective, target audience, concept, linked content drafts, channels, "
                "rollout schedule, resources, supplied budget constraints, dependencies, approval "
                "requirements, and truthful execution state (never fabricated IDs, live spend, or auto-publishing)."
            ),
            "business_id": business_id,
            "goal_id": goal_id,
            "execution_id": execution_id,
            "business_context": shared_business_context,
            "required_inputs": ["strategy", "content_creation", "business_goal"],
            "expected_outputs": [
                "Executable campaign brief (objective, audience, concept, channel, schedule)",
                "Linked content drafts, budget/resource assumptions, and approval gate checklist",
                "Truthful execution state distinguishing draft/approval from external connection status",
            ],
            "dependencies": ["strategy", "content_creation"],
            "tool_permissions": ["ollama_structured_llm", "human_approval_gate"],
        },
        "performance_optimization": {
            "agent_id": "performance_optimization",
            "task_title": f"Evaluate performance data & optimization plan for {business_name}",
            "assigned_task": (
                f"Assess measurement readiness and optimization opportunities for {business_name} "
                f"against '{goal_text}'. Strictly separate: (1) actual measured metrics, "
                "(2) user-supplied baselines, (3) external industry benchmarks (attributed, not performance), "
                "(4) proposed KPIs, and (5) testable optimization hypotheses plus tracking requirements. "
                "Explicitly report unavailable integrations when live analytics are missing."
            ),
            "business_id": business_id,
            "goal_id": goal_id,
            "execution_id": execution_id,
            "business_context": {
                **shared_business_context,
                "success_criteria": goal_data.get("success_criteria") or {},
            },
            "required_inputs": ["strategy", "campaign_execution", "campaign_approval", "live_metrics"],
            "expected_outputs": [
                "Separated measured metrics, user baselines, industry benchmarks, and proposed KPIs",
                "Progress assessment vs goal and explicit analytics integration gaps",
                "Optimization hypotheses, tracking requirements, and next measurement period",
            ],
            "dependencies": ["strategy", "campaign_execution", "campaign_approval"],
            "tool_permissions": ["ollama_structured_llm"],
        },
    }


def validate_specialist_outputs(state: GrowthPilotState) -> dict[str, Any]:
    """Validate completed/failed/skipped specialist results without fabricating missing work."""

    results = state.get("agent_results") or {}
    assignments = state.get("task_assignments") or {}
    validated: list[str] = []
    insufficient_or_blocked: list[str] = []

    for agent_id, assignment in assignments.items():
        if agent_id == "orchestrator":
            continue
        res = results.get(agent_id)
        if not isinstance(res, dict):
            insufficient_or_blocked.append(f"{agent_id}: pending execution")
            continue
        status = res.get("status")
        if status == "failed":
            insufficient_or_blocked.append(
                f"{agent_id}: failed ({res.get('summary') or 'no error summary'})"
            )
        elif status == "skipped":
            insufficient_or_blocked.append(f"{agent_id}: skipped")
        elif status == "completed":
            has_outputs = bool(res.get("outputs") or res.get("content_drafts") or res.get("campaign_plan") or res.get("performance_report"))
            if has_outputs:
                validated.append(f"{agent_id}: completed with role deliverables")
            else:
                insufficient_or_blocked.append(f"{agent_id}: completed without explicit deliverables")
        else:
            insufficient_or_blocked.append(f"{agent_id}: status={status}")

    # Flag accidental near-duplicate findings or summaries across parallel audit vs SEO/GEO specialists
    audit_res = results.get("business_audit")
    seo_res = results.get("seo_geo")
    duplicate_warnings: list[str] = []
    if (
        isinstance(audit_res, dict)
        and isinstance(seo_res, dict)
        and audit_res.get("status") == "completed"
        and seo_res.get("status") == "completed"
    ):
        from app.agents.specialists import _is_near_duplicate

        audit_summary = str(audit_res.get("summary") or "").strip()
        seo_summary = str(seo_res.get("summary") or "").strip()
        if audit_summary and seo_summary:
            if audit_summary.lower() == seo_summary.lower():
                duplicate_warnings.append(
                    "business_audit vs seo_geo: summaries are identical; verify role separation."
                )
            elif _is_near_duplicate(audit_summary, seo_summary):
                duplicate_warnings.append(
                    "business_audit vs seo_geo: summaries are near-identical; verify role separation."
                )
        for bf in audit_res.get("findings") or []:
            if not isinstance(bf, dict):
                continue
            b_text = f"{bf.get('title', '')} {bf.get('detail', '')}".strip()
            for sf in seo_res.get("findings") or []:
                if not isinstance(sf, dict):
                    continue
                s_text = f"{sf.get('title', '')} {sf.get('detail', '')}".strip()
                if b_text and s_text and _is_near_duplicate(b_text, s_text):
                    duplicate_warnings.append(
                        f"business_audit vs seo_geo duplicate finding detected ('{sf.get('title', 'Untitled')}')."
                    )

    insufficient_or_blocked.extend(duplicate_warnings)

    return {
        "validation_results": validated,
        "blocked_or_incomplete": insufficient_or_blocked,
        "duplicate_findings_detected": duplicate_warnings,
        "can_proceed_to_strategy": any(
            isinstance(results.get(a), dict) and results[a].get("status") == "completed"
            for a in PARALLEL_TASKS
        ),
    }


def _sanitize_orchestrator_findings(
    findings: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], list[str]]:
    """Ensure Orchestrator never claims specialists finished or marks unsupported claims verified."""

    sanitized: list[dict[str, Any]] = []
    warnings: list[str] = []

    for idx, orig in enumerate(findings, start=1):
        item = dict(orig)
        item["finding_id"] = str(item.get("finding_id") or f"ORCH-{idx}")
        item["owner_agent"] = "orchestrator"
        combined = f"{item.get('title', '')} {item.get('detail', '')}".lower()
        if any(term in combined for term in _PREMATURE_CLAIM_TERMS):
            warnings.append(
                f"Removed premature specialist completion claim from orchestrator finding '{item.get('title', 'Untitled')}'."
            )
            continue

        if item.get("evidence_type") == "verified":
            item["evidence_type"] = "assumption"
            item["source"] = None
            item["evidence_excerpt"] = None
            warnings.append(
                f"Orchestrator finding '{item.get('title', 'Untitled')}' downgraded from verified "
                "(planning stage precedes external evidence retrieval)."
            )

        sanitized.append(item)

    return sanitized, warnings


def orchestrator_node(state: GrowthPilotState) -> dict[str, Any]:
    """
    Create a specialist execution plan and explicit per-agent task assignments.

    Market research, business audit and SEO/GEO are
    designed to execute concurrently.
    """

    business_goal = state.get("business_goal", {})
    business_profile = state.get("business_profile", {})
    started_at = datetime.now(timezone.utc).isoformat()
    task_assignments = build_task_assignments(state)
    orchestrator_assignment = task_assignments["orchestrator"]

    goal = business_goal.get("goal")

    if not isinstance(goal, str) or not goal.strip():
        completed_at = datetime.now(timezone.utc).isoformat()
        return {
            "task_plan": [],
            "task_assignments": {},
            "pending_tasks": [],
            "failed_tasks": ["orchestrator"],
            "next_action": "provide_business_goal",
            "agent_results": {
                "orchestrator": {
                    "agent": "orchestrator",
                    "agent_id": "orchestrator",
                    "status": "failed",
                    "task_title": orchestrator_assignment["task_title"],
                    "assigned_task": orchestrator_assignment["assigned_task"],
                    "expected_deliverables": orchestrator_assignment.get("expected_outputs", []),
                    "input_context": {
                        "business_profile": business_profile,
                        "business_goal": business_goal,
                    },
                    "upstream_inputs": {},
                    "work_performed": [
                        "Validated incoming business profile and goal context.",
                        "Aborted planning because a valid business goal is missing.",
                    ],
                    "summary": "A valid business goal is required before planning.",
                    "findings": [],
                    "new_findings": [],
                    "referenced_upstream_findings": [],
                    "outputs": [],
                    "recommendations": ["Provide a concrete business growth goal before running the workflow."],
                    "limitations": ["Missing or invalid business goal."],
                    "sources": [],
                    "evidence": [],
                    "tool_activity": [],
                    "errors": ["Missing or invalid business goal."],
                    "started_at": started_at,
                    "completed_at": completed_at,
                }
            },
            "errors": [
                "A valid business goal is required before planning."
            ],
            "execution_history": [
                {
                    "agent": "orchestrator",
                    "event": "planning_failed",
                    "reason": "Missing or invalid business goal.",
                    "timestamp": completed_at,
                }
            ],
        }

    specialist_assignments_summary = {
        agent_id: {
            "task_title": assignment["task_title"],
            "assigned_task": assignment["assigned_task"],
            "dependencies": assignment["dependencies"],
            "expected_outputs": assignment["expected_outputs"],
        }
        for agent_id, assignment in task_assignments.items()
        if agent_id != "orchestrator"
    }

    response = invoke_structured_agent(
        agent_name="orchestrator",
        task=orchestrator_assignment["assigned_task"],
        context={
            "business_profile": business_profile,
            "business_goal": business_goal,
            "specialist_assignments": specialist_assignments_summary,
            "parallel_stage": PARALLEL_TASKS,
            "execution_stage": "initial_planning_before_specialist_dispatch",
        },
        expected_outputs=orchestrator_assignment.get("expected_outputs"),
    )

    completed_at = datetime.now(timezone.utc).isoformat()
    result = response.model_dump()
    sanitized_findings, orch_warnings = _sanitize_orchestrator_findings(result.get("findings", []))
    result["findings"] = sanitized_findings
    if orch_warnings:
        result["limitations"] = [*result.get("limitations", []), *orch_warnings]

    evidence = [
        {
            "title": f.get("title"),
            "evidence_type": f.get("evidence_type"),
            "source": f.get("source"),
            "evidence_excerpt": f.get("evidence_excerpt"),
        }
        for f in sanitized_findings
    ]
    tool_activity = [
        {
            "tool": "ollama.structured_llm",
            "status": response.status,
            "findings_count": len(sanitized_findings),
            "outputs_count": len(result.get("outputs", [])),
        }
    ]
    if response.status != "completed":
        error_list = response.errors or [
            response.summary or "Orchestrator failed to generate an execution plan."
        ]
        failure_work_performed = [
            f"Validated business goal '{goal}' and business profile context.",
            f"Attempted orchestrator planning via structured LLM (status={response.status}).",
            "Aborted specialist task assignment and parallel dispatch because orchestrator planning failed.",
        ]
        return {
            "task_plan": [],
            "task_assignments": {},
            "pending_tasks": [],
            "failed_tasks": ["orchestrator"],
            "next_action": "workflow_failed",
            "agent_results": {
                "orchestrator": {
                    "agent": "orchestrator",
                    "agent_id": "orchestrator",
                    "task_title": orchestrator_assignment["task_title"],
                    "assigned_task": orchestrator_assignment["assigned_task"],
                    "expected_deliverables": orchestrator_assignment.get("expected_outputs", []),
                    "input_context": {
                        "business_profile": business_profile,
                        "business_goal": business_goal,
                    },
                    "upstream_inputs": {},
                    "work_performed": failure_work_performed,
                    "new_findings": sanitized_findings,
                    "evidence": evidence,
                    "tool_activity": tool_activity,
                    "started_at": started_at,
                    "completed_at": completed_at,
                    **result,
                },
            },
            "errors": [f"orchestrator: {err}" for err in error_list],
            "execution_history": [
                {
                    "agent": "orchestrator",
                    "event": "planning_failed",
                    "reason": "; ".join(error_list),
                    "error": "; ".join(error_list),
                    "timestamp": completed_at,
                }
            ],
        }

    work_performed = [
        f"Analyzed business goal '{goal}' and business profile context.",
        "Generated explicit non-overlapping task assignments for all 7 specialist agents.",
        f"Configured parallel research dispatch ({', '.join(PARALLEL_TASKS)}) and approval gate.",
        "Initialized specialist validation tracking (awaiting specialist results).",
    ]

    agent_result_payload = {
        "agent": "orchestrator",
        "agent_id": "orchestrator",
        "task_title": orchestrator_assignment["task_title"],
        "assigned_task": orchestrator_assignment["assigned_task"],
        "expected_deliverables": orchestrator_assignment.get("expected_outputs", []),
        "input_context": {
            "business_profile": business_profile,
            "business_goal": business_goal,
        },
        "upstream_inputs": {},
        "work_performed": work_performed,
        "new_findings": sanitized_findings,
        "referenced_finding_ids": [],
        "validation_status": "passed",
        "validation_errors": [],
        "evidence": evidence,
        "tool_activity": tool_activity,
        "started_at": started_at,
        "completed_at": completed_at,
        **result,
    }

    task_plan = [
        *PARALLEL_TASKS,
        "strategy",
        "content_creation",
        "campaign_execution",
        "performance_optimization",
    ]

    business_name = (
        business_profile.get("business_name")
        or business_profile.get("name")
        or "the business"
    )

    return {
        "task_plan": task_plan,
        "task_assignments": task_assignments,
        "pending_tasks": task_plan.copy(),
        "completed_tasks": ["orchestrator"],
        "next_action": "parallel_research",
        "agent_results": {
            "orchestrator": agent_result_payload,
        },
        "execution_history": [
            {
                "agent": "orchestrator",
                "event": "plan_created",
                "business": business_name,
                "goal": goal,
                "planned_tasks": task_plan,
                "parallel_tasks": PARALLEL_TASKS,
                "output": response.summary,
                "timestamp": completed_at,
            }
        ],
    }
