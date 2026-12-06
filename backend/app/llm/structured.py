import ast
import json
import logging
import re
import time
from typing import Any

from langchain_core.messages import HumanMessage, SystemMessage
from pydantic import BaseModel, ValidationError

from app.llm.provider import get_chat_model
from app.llm.schemas import (
    AgentFinding,
    AgentResponse,
    BusinessAuditLLMResponse,
    CampaignExecutionLLMResponse,
    CampaignPlanItem,
    ContentCreationLLMResponse,
    ContentDraftItem,
    MarketResearchLLMResponse,
    OrchestratorLLMResponse,
    PerformanceOptimizationLLMResponse,
    PerformanceMetricsReport,
    SeoGeoLLMResponse,
    StrategyLLMResponse,
)

logger = logging.getLogger(__name__)


SYSTEM_PROMPT = """
You are a specialized AI agent working inside GrowthPilot AI.

Your responsibility is to perform ONLY your own distinct specialist role and produce accurate, evidence-based deliverables.

STRICT EVIDENCE AND TRUTHFULNESS RULES:

1. Use only information explicitly present in the supplied business context,
   retrieved tool results, or attributed upstream agent outputs.

2. Never invent statistics, percentages, revenue figures, market sizes,
   customer counts, competitor names, dates, survey results, sources or URLs.

3. Never invent menu items, products, services, opening years, history, social accounts,
   USPs, or brand identity that were not explicitly provided in business_context.

4. If asset_availability shows a website domain mismatch (website_verification_status='mismatch'),
   NEVER use the mismatched site's brand, products, keywords, competitors, or identity
   as this business's information. Treat website-dependent facts as unavailable.

5. Never turn missing business-profile fields into claims that the business lacks those
   real-world assets (for example, state 'not supplied in business profile', not
   'this business has no menu or customers').

6. Use these evidence classifications accurately:
   - verified: directly supported by an exact quotation from a retrieved external URL
     or explicitly supplied user business profile facts (without raw JSON dumps).
   - assumption: clearly labelled inference not established by retrieved evidence.
   - recommendation: a concrete proposed action, not an established fact.

7. UPSTREAM ANTI-DUPLICATION RULE:
   Treat 'previous_agent_results' strictly as attributed INPUT EVIDENCE (citing their
   finding_id in referenced_finding_ids). Do NOT copy, retitle, or paraphrase upstream
   findings as your own new findings. Put ONLY your own role's distinct work in
   findings, outputs, recommendations, and your role deliverable object.

8. Always return ONE valid JSON object only, with no markdown prose outside JSON.
"""


ROLE_SYSTEM_INSTRUCTIONS: dict[str, str] = {
    "orchestrator": (
        "ROLE — ORCHESTRATOR:\n"
        "- Interpret the business objective and establish clear specialist task assignments and dependencies.\n"
        "- Produce goal interpretation, execution plan, dependencies, validation criteria, and blocked/incomplete flags.\n"
        "- NEVER invent specialist findings or claim any specialist completed work before execution."
    ),
    "market_research": (
        "ROLE — MARKET RESEARCH AGENT:\n"
        "- Research external industry/market trends, target audience behavior, competitors (only when context/evidence exists), opportunities, threats, and traceable stats.\n"
        "- Mark findings 'verified' ONLY with an exact retrieved URL in source and an exact matching quote in evidence_excerpt.\n"
        "- If supplied website_url is unverified/mismatched or Olostep data is unavailable, mark website-dependent research unavailable in limitations."
    ),
    "business_audit": (
        "ROLE — BUSINESS AUDIT AGENT:\n"
        "- Audit supplied business profile completeness, verified digital presence, positioning, offerings, strengths, weaknesses, conversion gaps, and missing user-supplied info.\n"
        "- NEVER report GrowthPilot's own agent capabilities as audit findings, NEVER use mismatched brand sites, and distinguish missing profile entries from nonexistent real-world assets."
    ),
    "seo_geo": (
        "ROLE — SEO / GEO AGENT:\n"
        "- Independently analyze keyword opportunities, search intent, on-page SEO (if verified website exists), local SEO (where location exists), entity clarity, FAQ/structured-content GEO opportunities, and search visibility limitations.\n"
        "- NEVER generate keywords/claims for a mismatched third-party domain and NEVER duplicate Business Audit's profile completeness summary."
    ),
    "strategy": (
        "ROLE — GROWTH STRATEGY AGENT:\n"
        "- Synthesize available Market Research, Business Audit, and SEO/GEO inputs into a concrete roadmap with priorities, actions, milestones, dependencies, timeframe, responsible roles, KPIs, and missing-evidence limitations.\n"
        "- Populate BOTH 'priorities' and 'outputs'/'findings' with actionable strategic items even when Market Research failed (clearly flagging unavailable market evidence)."
    ),
    "content_creation": (
        "ROLE — CONTENT CREATION AGENT:\n"
        "- Generate ACTUAL draft assets in 'content_drafts' aligned to Strategy and verified business context.\n"
        "- Each draft MUST include: content_format, topic, target_audience, purpose, hook, draft_content (actual caption/script/copy), caption, cta, hashtags, proposed_schedule, related_strategic_priority, and status='draft'.\n"
        "- Generic advice like 'create Reels' fails validation. Never invent unverified products or brand history."
    ),
    "campaign_execution": (
        "ROLE — CAMPAIGN EXECUTION AGENT:\n"
        "- Convert Strategy and Content drafts into an actionable 'campaign_plan' with campaign_name, campaign_objective, target_audience, related_strategic_priority, campaign_concept, related_content_drafts, channel, required_actions, dependencies, success_criteria, approval_requirements, execution_state='draft_prepared' (proposed_schedule optional during draft stage).\n"
        "- NEVER claim a campaign was approved, published, or launched, and note unavailable publishing integrations in limitations."
    ),
    "performance_optimization": (
        "ROLE — PERFORMANCE OPTIMIZATION AGENT:\n"
        "- Return a structured 'performance_report' strictly separating measured_metrics (empty [] unless live analytics connected), user_supplied_baselines, industry_benchmarks, proposed_kpis, optimization_hypotheses, measurement_requirements, and next_measurement_period.\n"
        "- Produce an actionable measurement-readiness assessment even when analytics integrations are unconnected. Never invent metrics."
    ),
}


ROLE_LLM_SCHEMAS: dict[str, type[BaseModel]] = {
    "orchestrator": OrchestratorLLMResponse,
    "market_research": MarketResearchLLMResponse,
    "business_audit": BusinessAuditLLMResponse,
    "seo_geo": SeoGeoLLMResponse,
    "strategy": StrategyLLMResponse,
    "content_creation": ContentCreationLLMResponse,
    "campaign_execution": CampaignExecutionLLMResponse,
    "performance_optimization": PerformanceOptimizationLLMResponse,
}


ROLE_OUTPUT_CHECKLIST: dict[str, str] = {
    "orchestrator": "JSON keys: status, summary, findings, outputs, recommendations, limitations, errors.",
    "market_research": "JSON keys: status, summary, findings, outputs, sources, limitations, errors.",
    "business_audit": "JSON keys: status, summary, findings, outputs, recommendations, limitations, errors.",
    "seo_geo": "JSON keys: status, summary, findings, outputs, recommendations, limitations, errors.",
    "strategy": "JSON keys: status, summary, priorities, findings, referenced_upstream_findings, outputs, recommendations, limitations, errors.",
    "content_creation": "MANDATORY key 'content_drafts': list of draft objects (content_format, topic, target_audience, purpose, hook, draft_content, caption, cta, hashtags, proposed_schedule, related_strategic_priority, status='draft'), plus status, summary, outputs, limitations.",
    "campaign_execution": "MANDATORY key 'campaign_plan': object with campaign_name, campaign_objective, target_audience, related_strategic_priority, campaign_concept, related_content_drafts, channel, required_actions, dependencies, success_criteria, approval_requirements, execution_state='draft_prepared' (proposed_schedule optional), plus status, summary, outputs, limitations.",
    "performance_optimization": "MANDATORY key 'performance_report': object with measured_metrics ([] when unconnected), user_supplied_baselines ([{name, value}]), industry_benchmarks, proposed_kpis, optimization_hypotheses, measurement_requirements, next_measurement_period; plus status, summary, outputs, recommendations, limitations.",
}


def _extract_raw_text(response_or_msg: Any) -> str:
    """Extract text safely from LangChain messages, dicts, chunk lists, or exceptions."""

    if response_or_msg is None:
        return ""
    if isinstance(response_or_msg, str):
        return response_or_msg
    content = getattr(response_or_msg, "content", None)
    if content is None and isinstance(response_or_msg, dict):
        content = response_or_msg.get("content") or response_or_msg.get("raw")
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, str):
                parts.append(item)
            elif isinstance(item, dict) and isinstance(item.get("text"), str):
                parts.append(item["text"])
        return "\n".join(parts)
    if content is not None:
        return str(content)
    return str(response_or_msg)


def _strip_thinking_and_fences(raw_text: str) -> str:
    text = re.sub(r"<think>.*?</think>", "", raw_text, flags=re.DOTALL | re.IGNORECASE)
    # Handle truncated/unclosed <think> block before final JSON if any
    if "<think>" in text.lower() and "{" in text:
        idx = text.find("{")
        think_idx = text.lower().find("<think>")
        if think_idx < idx:
            text = text[idx:]

    fence_matches = re.findall(r"```(?:json)?\s*([\s\S]*?)```", text, flags=re.IGNORECASE)
    for block in fence_matches:
        if "{" in block:
            return block.strip()
    return text.strip()


def _extract_balanced_json_candidates(text: str) -> list[str]:
    """Find balanced {...} substrings in order of appearance, respecting JSON string literals."""

    candidates: list[str] = []
    depth = 0
    start: int | None = None
    in_string = False
    escape_next = False

    for i, ch in enumerate(text):
        if escape_next:
            escape_next = False
            continue
        if ch == "\\" and in_string:
            escape_next = True
            continue
        if ch == '"':
            in_string = not in_string
            continue
        if in_string:
            continue
        if ch == "{":
            if depth == 0:
                start = i
            depth += 1
        elif ch == "}" and depth > 0:
            depth -= 1
            if depth == 0 and start is not None:
                candidates.append(text[start : i + 1])
                start = None

    # Sort largest first so an outer JSON object wins over nested fragments
    candidates.sort(key=len, reverse=True)
    return candidates


def extract_and_parse_json(raw_text: str) -> dict[str, Any]:
    """
    Parse a JSON object from Ollama output handling markdown fences, explanatory text,
    <think> blocks, trailing commas, and safe Python dict literal formatting.
    """

    if not isinstance(raw_text, str) or not raw_text.strip():
        raise ValueError("Empty LLM response text.")

    cleaned = _strip_thinking_and_fences(raw_text)
    candidates = [cleaned, *_extract_balanced_json_candidates(cleaned)]

    last_error: Exception | None = None
    for candidate in candidates:
        if not candidate.strip():
            continue
        repaired = re.sub(r",(\s*[}\]])", r"\1", candidate.strip())
        for attempt_text in (candidate.strip(), repaired):
            try:
                parsed = json.loads(attempt_text)
                if isinstance(parsed, dict):
                    return parsed
            except json.JSONDecodeError as exc:
                last_error = exc

        # Last-resort safe literal evaluation for single-quoted dict syntax (no code execution)
        if repaired.startswith("{") and repaired.endswith("}"):
            try:
                lit = ast.literal_eval(repaired)
                if isinstance(lit, dict):
                    return json.loads(json.dumps(lit))
            except (ValueError, SyntaxError) as exc:
                last_error = exc

    raise ValueError(f"Could not parse valid JSON object from LLM response: {last_error or 'no JSON found'}")


def _coerce_finding_item(raw: Any) -> dict[str, Any] | None:
    if isinstance(raw, str) and raw.strip():
        return {
            "title": raw.strip()[:80],
            "detail": raw.strip(),
            "evidence_type": "assumption",
        }
    if not isinstance(raw, dict):
        return None
    title = str(raw.get("title") or raw.get("topic") or raw.get("heading") or "Finding").strip()
    detail = str(raw.get("detail") or raw.get("description") or raw.get("explanation") or raw.get("summary") or title).strip()
    ev_type = str(raw.get("evidence_type") or "assumption").strip().lower()
    if ev_type not in {"verified", "assumption", "recommendation"}:
        ev_type = "recommendation" if ev_type in {"action", "proposed"} else "assumption"
    return {
        "finding_id": raw.get("finding_id"),
        "owner_agent": raw.get("owner_agent"),
        "title": title,
        "detail": detail,
        "evidence_type": ev_type,
        "source": raw.get("source") if isinstance(raw.get("source"), str) else None,
        "evidence_excerpt": raw.get("evidence_excerpt") if isinstance(raw.get("evidence_excerpt"), str) else None,
        "related_source_agent": raw.get("related_source_agent") if isinstance(raw.get("related_source_agent"), str) else None,
        "referenced_finding_ids": [str(x) for x in (raw.get("referenced_finding_ids") or []) if isinstance(x, str)],
    }


def _coerce_str_list(val: Any) -> list[str]:
    if not isinstance(val, list):
        return []
    out: list[str] = []
    for item in val:
        if isinstance(item, str) and item.strip():
            out.append(item.strip())
        elif isinstance(item, dict):
            text = item.get("text") or item.get("title") or item.get("action") or item.get("detail")
            if isinstance(text, str) and text.strip():
                out.append(text.strip())
    return out


def _coerce_metric_entries(raw: Any) -> list[dict[str, str]]:
    entries: list[dict[str, str]] = []
    if isinstance(raw, dict):
        for k, v in raw.items():
            entries.append({"name": str(k), "value": str(v)})
    elif isinstance(raw, list):
        for item in raw:
            if isinstance(item, dict) and item.get("name") is not None:
                entries.append({"name": str(item["name"]), "value": str(item.get("value", ""))})
            elif isinstance(item, str) and ":" in item:
                name, value = item.split(":", 1)
                entries.append({"name": name.strip(), "value": value.strip()})
    return entries


def _coerce_role_payload(parsed: dict[str, Any], agent_name: str) -> dict[str, Any]:
    """Normalize legitimate parsed LLM JSON shapes into the role schema without fabricating content."""

    data = dict(parsed)
    raw_status = str(data.get("status") or "completed").strip().lower()
    data["status"] = "failed" if raw_status in {"failed", "error"} else "completed"

    if not isinstance(data.get("summary"), str) or not data["summary"].strip():
        data["summary"] = str(data.get("overview") or data.get("conclusion") or "").strip()

    if isinstance(data.get("findings"), list):
        coerced_findings = [_coerce_finding_item(f) for f in data["findings"]]
        data["findings"] = [f for f in coerced_findings if f is not None]

    for key in ("outputs", "recommendations", "limitations", "errors", "sources", "referenced_upstream_findings", "priorities"):
        if key in data:
            data[key] = _coerce_str_list(data[key])

    if agent_name == "strategy":
        for alt_key in ("roadmap", "strategic_priorities", "action_plan"):
            if alt_key in data and isinstance(data[alt_key], list):
                data["priorities"] = [*data.get("priorities", []), *_coerce_str_list(data[alt_key])]
                data.pop(alt_key, None)

    if agent_name == "content_creation":
        raw_drafts = data.get("content_drafts") or data.get("drafts") or data.get("assets") or data.get("posts")
        if isinstance(raw_drafts, list):
            normalized_drafts: list[dict[str, Any]] = []
            for d in raw_drafts:
                if not isinstance(d, dict):
                    continue
                draft_text = str(
                    d.get("draft_content")
                    or d.get("script")
                    or d.get("copy")
                    or d.get("caption")
                    or d.get("body")
                    or ""
                ).strip()
                normalized_drafts.append({
                    "content_format": str(d.get("content_format") or d.get("format") or d.get("channel") or "Social Post").strip(),
                    "topic": str(d.get("topic") or d.get("title") or "").strip(),
                    "target_audience": str(d.get("target_audience") or d.get("audience") or "Target audience").strip(),
                    "purpose": str(d.get("purpose") or d.get("objective") or "Engagement & awareness").strip(),
                    "hook": str(d["hook"]).strip() if isinstance(d.get("hook"), str) and d["hook"].strip() else None,
                    "draft_content": draft_text,
                    "scene_outline": _coerce_str_list(d.get("scene_outline") or d.get("scenes")),
                    "caption": str(d["caption"]).strip() if isinstance(d.get("caption"), str) and d["caption"].strip() else None,
                    "carousel_slides": _coerce_str_list(d.get("carousel_slides") or d.get("slides")),
                    "story_ideas": _coerce_str_list(d.get("story_ideas")),
                    "cta": str(d.get("cta") or d.get("call_to_action") or "").strip(),
                    "related_strategic_priority": str(d.get("related_strategic_priority") or d.get("priority") or "Core growth priority").strip(),
                    "proposed_schedule": str(d["proposed_schedule"]).strip() if isinstance(d.get("proposed_schedule"), str) and d["proposed_schedule"].strip() else None,
                    "content_calendar_slot": str(d["content_calendar_slot"]).strip() if isinstance(d.get("content_calendar_slot"), str) and d["content_calendar_slot"].strip() else None,
                    "hashtags": _coerce_str_list(d.get("hashtags")),
                    "status": "draft",
                })
            data["content_drafts"] = normalized_drafts
        data.pop("drafts", None)
        data.pop("assets", None)
        data.pop("posts", None)

    if agent_name == "campaign_execution":
        plan_raw = data.get("campaign_plan")
        if isinstance(plan_raw, dict):
            plan = dict(plan_raw)
            if not plan.get("campaign_objective") and plan.get("objective"):
                plan["campaign_objective"] = str(plan.pop("objective"))
            if not plan.get("campaign_concept") and plan.get("concept"):
                plan["campaign_concept"] = str(plan.pop("concept"))
            for list_key in ("related_content_drafts", "required_actions", "required_resources", "dependencies", "success_criteria", "approval_requirements", "execution_actions"):
                if list_key in plan:
                    plan[list_key] = _coerce_str_list(plan[list_key])
            data["campaign_plan"] = plan

    if agent_name == "performance_optimization":
        rep_raw = data.get("performance_report")
        if not isinstance(rep_raw, dict) and any(
            k in data for k in ("proposed_kpis", "measurement_requirements", "optimization_hypotheses", "measured_metrics")
        ):
            rep_raw = {
                "measured_metrics": data.pop("measured_metrics", []),
                "user_supplied_baselines": data.pop("user_supplied_baselines", []),
                "industry_benchmarks": data.pop("industry_benchmarks", []),
                "proposed_kpis": data.pop("proposed_kpis", []),
                "kpi_comparisons": data.pop("kpi_comparisons", []),
                "underperforming_areas": data.pop("underperforming_areas", []),
                "successful_activities": data.pop("successful_activities", []),
                "optimization_hypotheses": data.pop("optimization_hypotheses", []),
                "measurement_requirements": data.pop("measurement_requirements", []),
                "next_measurement_period": data.pop("next_measurement_period", None),
            }
        if isinstance(rep_raw, dict):
            rep = dict(rep_raw)
            rep["measured_metrics"] = _coerce_metric_entries(rep.get("measured_metrics"))
            rep["user_supplied_baselines"] = _coerce_metric_entries(rep.get("user_supplied_baselines"))
            for k in ("industry_benchmarks", "proposed_kpis", "kpi_comparisons", "underperforming_areas", "successful_activities", "optimization_hypotheses", "measurement_requirements"):
                if k in rep:
                    rep[k] = _coerce_str_list(rep[k])
            data["performance_report"] = rep

    # Drop keys not belonging to the target compact role schema so extra='forbid' passes safely
    schema = ROLE_LLM_SCHEMAS.get(agent_name, AgentResponse)
    allowed = set(schema.model_fields.keys())
    return {k: v for k, v in data.items() if k in allowed}


def _to_agent_response(model_obj: BaseModel, agent_name: str) -> AgentResponse:
    """Convert any role-specific LLM schema object into canonical AgentResponse."""

    if isinstance(model_obj, AgentResponse):
        return model_obj

    dumped = model_obj.model_dump()
    outputs = list(dumped.get("outputs") or [])
    if isinstance(model_obj, StrategyLLMResponse) and dumped.get("priorities"):
        for item in dumped["priorities"]:
            if item not in outputs:
                outputs.append(item)

    content_drafts: list[ContentDraftItem] = []
    if isinstance(model_obj, ContentCreationLLMResponse):
        content_drafts = list(model_obj.content_drafts)

    campaign_plan: CampaignPlanItem | None = None
    if isinstance(model_obj, CampaignExecutionLLMResponse):
        campaign_plan = model_obj.campaign_plan

    performance_report: PerformanceMetricsReport | None = None
    if isinstance(model_obj, PerformanceOptimizationLLMResponse) and model_obj.performance_report is not None:
        blk = model_obj.performance_report
        performance_report = PerformanceMetricsReport(
            measured_metrics={m.name: m.value for m in blk.measured_metrics},
            user_supplied_baselines={m.name: m.value for m in blk.user_supplied_baselines},
            industry_benchmarks=list(blk.industry_benchmarks),
            proposed_kpis=list(blk.proposed_kpis),
            kpi_comparisons=list(blk.kpi_comparisons),
            underperforming_areas=list(blk.underperforming_areas),
            successful_activities=list(blk.successful_activities),
            optimization_hypotheses=list(blk.optimization_hypotheses),
            measurement_requirements=list(blk.measurement_requirements),
            next_measurement_period=blk.next_measurement_period,
        )

    findings = [AgentFinding.model_validate(f) for f in (dumped.get("findings") or [])]

    return AgentResponse(
        status=dumped.get("status", "completed"),
        summary=str(dumped.get("summary") or ""),
        findings=findings,
        referenced_upstream_findings=list(dumped.get("referenced_upstream_findings") or []),
        outputs=outputs,
        recommendations=list(dumped.get("recommendations") or []),
        limitations=list(dumped.get("limitations") or []),
        content_drafts=content_drafts,
        campaign_plan=campaign_plan,
        performance_report=performance_report,
        sources=list(dumped.get("sources") or []),
        errors=list(dumped.get("errors") or []),
    )


def _try_parse_and_validate_raw(
    raw_text: str,
    agent_name: str,
    role_schema: type[BaseModel],
) -> AgentResponse:
    parsed = extract_and_parse_json(raw_text)
    coerced = _coerce_role_payload(parsed, agent_name)
    validated = role_schema.model_validate(coerced)
    return _to_agent_response(validated, agent_name)


def invoke_structured_agent(
    agent_name: str,
    task: str,
    context: dict,
    expected_outputs: list[str] | None = None,
) -> AgentResponse:
    model = get_chat_model()
    role_schema = ROLE_LLM_SCHEMAS.get(agent_name, AgentResponse)

    serialized_context = json.dumps(context, indent=2, default=str)
    deliverables_hint = (
        f"\nExpected deliverables:\n- " + "\n- ".join(expected_outputs)
        if expected_outputs
        else ""
    )
    role_guidance = ROLE_SYSTEM_INSTRUCTIONS.get(
        agent_name,
        f"Perform only the specialized responsibilities of '{agent_name}' without duplicating upstream work.",
    )
    output_checklist = ROLE_OUTPUT_CHECKLIST.get(
        agent_name,
        "Populate summary, findings, outputs, recommendations, and limitations.",
    )
    has_upstream = bool(context.get("previous_agent_results"))
    upstream_rule = (
        "\nUPSTREAM REMINDER: 'previous_agent_results' contains prior agent work for INPUT CONTEXT ONLY. "
        "Cite upstream finding_ids cleanly and produce ONLY new domain deliverables for this role.\n"
        if has_upstream
        else ""
    )

    messages = [
        SystemMessage(content=f"{SYSTEM_PROMPT.strip()}\n\n{role_guidance}"),
        HumanMessage(
            content=(
                f"Specialist: {agent_name}\n\n"
                f"Assigned task:\n{task}{deliverables_hint}{upstream_rule}\n"
                f"Structured output requirement:\n{output_checklist}\n\n"
                f"Available context (JSON):\n{serialized_context}\n\n"
                "Return ONE valid JSON object matching the required keys. "
                "Verify every claim against supplied evidence, keep unverified claims as assumption/recommendation, "
                "never repeat upstream findings as new work, and never invent citations or missing business facts."
            )
        ),
    ]

    started_at = time.monotonic()
    logger.info("Invoking structured LLM for agent '%s' (schema=%s).", agent_name, role_schema.__name__)

    raw_response_text = ""
    last_exc: Exception | None = None

    # Attempt 1: Structured output (capture raw when supported)
    try:
        structured_model = None
        uses_include_raw = False
        try:
            structured_model = model.with_structured_output(role_schema, include_raw=True)
            uses_include_raw = True
        except TypeError:
            structured_model = model.with_structured_output(role_schema)

        result = structured_model.invoke(messages)

        if uses_include_raw and isinstance(result, dict) and "parsed" in result:
            raw_response_text = _extract_raw_text(result.get("raw"))
            parsed_obj = result.get("parsed")
            parsing_error = result.get("parsing_error")
            if isinstance(parsed_obj, BaseModel) and parsing_error is None:
                logger.info("Structured LLM call succeeded for '%s' in %.2fs.", agent_name, time.monotonic() - started_at)
                return _to_agent_response(parsed_obj, agent_name)
            if parsing_error is not None:
                last_exc = parsing_error if isinstance(parsing_error, Exception) else ValueError(str(parsing_error))
        elif isinstance(result, BaseModel):
            logger.info("Structured LLM call succeeded for '%s' in %.2fs.", agent_name, time.monotonic() - started_at)
            return _to_agent_response(result, agent_name)
        elif isinstance(result, dict):
            coerced = _coerce_role_payload(result, agent_name)
            return _to_agent_response(role_schema.model_validate(coerced), agent_name)
    except Exception as exc:
        last_exc = exc
        raw_from_exc = getattr(exc, "llm_output", None) or getattr(exc, "raw_output", None)
        if raw_from_exc:
            raw_response_text = _extract_raw_text(raw_from_exc)
        logger.warning(
            "Primary structured parse failed for agent '%s' after %.2fs: %s",
            agent_name,
            time.monotonic() - started_at,
            exc,
        )

    # Attempt 2 (offline extraction): If we have raw text, parse Markdown/prose/malformed JSON
    if not raw_response_text:
        try:
            raw_msg = model.invoke([
                *messages,
                HumanMessage(
                    content=(
                        f"Output ONLY raw valid JSON matching schema '{role_schema.__name__}' "
                        f"({output_checklist}). No markdown commentary."
                    )
                ),
            ])
            raw_response_text = _extract_raw_text(raw_msg)
        except Exception as raw_exc:
            last_exc = raw_exc
            logger.exception("Fallback raw invocation failed for agent '%s'.", agent_name)

    if raw_response_text:
        try:
            recovered = _try_parse_and_validate_raw(raw_response_text, agent_name, role_schema)
            logger.info("Recovered structured JSON from raw text for '%s' in %.2fs.", agent_name, time.monotonic() - started_at)
            return recovered
        except Exception as parse_exc:
            last_exc = parse_exc
            logger.warning(
                "Raw JSON extraction failed for agent '%s' (len=%d): %s",
                agent_name,
                len(raw_response_text),
                parse_exc,
            )

            # Controlled recovery attempt (exactly 1 retry with raw response + exact error)
            try:
                recovery_msg = model.invoke([
                    SystemMessage(content="Fix the invalid JSON into ONE valid JSON object matching the schema. Do not invent facts or URLs."),
                    HumanMessage(
                        content=(
                            f"Agent: {agent_name}\n"
                            f"Required format: {output_checklist}\n"
                            f"Validation/parse error: {parse_exc}\n\n"
                            f"Previous raw output to repair:\n{raw_response_text[:3500]}\n\n"
                            "Return ONLY the repaired valid JSON object."
                        )
                    ),
                ])
                recovery_text = _extract_raw_text(recovery_msg)
                recovered = _try_parse_and_validate_raw(recovery_text, agent_name, role_schema)
                logger.info("Controlled JSON recovery succeeded for '%s' in %.2fs.", agent_name, time.monotonic() - started_at)
                return recovered
            except Exception as recovery_exc:
                last_exc = recovery_exc
                logger.warning("Controlled recovery failed for agent '%s': %s", agent_name, recovery_exc)

    err_detail = f"{type(last_exc).__name__}: {last_exc}" if last_exc else "Unknown structured output error"
    return AgentResponse(
        status="failed",
        summary=f"The {agent_name} agent could not return valid structured output ({last_exc or 'parse error'}).",
        errors=[err_detail],
        validation_status="failed_validation",
        validation_errors=[err_detail],
    )
