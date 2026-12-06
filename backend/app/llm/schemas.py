from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class AgentFinding(BaseModel):
    model_config = ConfigDict(extra="forbid")

    finding_id: str | None = Field(
        default=None,
        description="Stable finding identifier (assigned or preserved per agent, e.g. 'MR-1', 'BA-1').",
    )

    owner_agent: str | None = Field(
        default=None,
        description="Canonical ID of the agent that produced this finding.",
    )

    title: str = Field(
        description="Short title of the finding"
    )

    detail: str = Field(
        description="Explanation of the finding"
    )

    evidence_type: Literal[
        "verified",
        "assumption",
        "recommendation",
    ] = Field(
        description=(
            "Whether the finding is directly supported by evidence, "
            "an assumption, or a proposed action"
        )
    )

    source: str | None = Field(
        default=None,
        description=(
            "Exact supporting source URL. Only use URLs supplied "
            "in the available research context."
        ),
    )

    evidence_excerpt: str | None = Field(
        default=None,
        description=(
            "Exact quotation from the supporting source that supports "
            "the finding. Do not paraphrase or invent quotations, and never "
            "quote raw business profile JSON."
        ),
    )

    related_source_agent: str | None = Field(
        default=None,
        description=(
            "If this insight explicitly evaluates or builds on an upstream agent "
            "finding, name that source agent (e.g., 'market_research'); otherwise null."
        ),
    )

    referenced_finding_ids: list[str] = Field(
        default_factory=list,
        description="IDs of upstream findings (e.g. ['MR-1', 'BA-2']) referenced when synthesizing this finding.",
    )


class ContentDraftItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    content_format: str = Field(
        description="Format such as 'Instagram Reel script', 'Carousel post', 'Story sequence', or 'Caption'."
    )
    topic: str = Field(description="Topic or theme covered by this draft")
    target_audience: str = Field(description="Intended audience segment")
    purpose: str = Field(description="Objective of this content piece")
    hook: str | None = Field(
        default=None,
        description="Attention-grabbing opening hook for the post or Reel.",
    )
    draft_content: str = Field(
        description="Actual ready-to-review draft copy, full script, scene outline, or post body."
    )
    scene_outline: list[str] = Field(
        default_factory=list,
        description="Scene-by-scene outline for video or Reel drafts.",
    )
    caption: str | None = Field(
        default=None,
        description="Full ready-to-review social media caption.",
    )
    carousel_slides: list[str] = Field(
        default_factory=list,
        description="Slide-by-slide outline when format is a carousel.",
    )
    story_ideas: list[str] = Field(
        default_factory=list,
        description="Follow-up or standalone Story prompts.",
    )
    cta: str = Field(description="Specific call to action")
    related_strategic_priority: str = Field(
        description="Strategy priority this content draft supports"
    )
    proposed_schedule: str | None = Field(
        default=None,
        description="Proposed publishing date or cadence (draft only).",
    )
    content_calendar_slot: str | None = Field(
        default=None,
        description="Calendar slot label (e.g., 'Week 1 · Tuesday Morning').",
    )
    hashtags: list[str] = Field(default_factory=list)
    status: Literal["draft"] = "draft"


class CampaignPlanItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    campaign_name: str = Field(default="", description="Distinct name of the campaign")
    campaign_objective: str = Field(description="Measurable objective of the campaign plan")
    target_audience: str = Field(description="Target audience definition")
    related_strategic_priority: str | None = Field(
        default=None,
        description="Strategy priority this campaign executes.",
    )
    campaign_concept: str = Field(description="Core creative/execution concept")
    related_content_drafts: list[str] = Field(default_factory=list)
    channel: str = Field(description="Primary distribution channel(s)")
    proposed_schedule: str | None = Field(
        default=None,
        description="Optional proposed rollout schedule during draft stage.",
    )
    required_actions: list[str] = Field(
        default_factory=list,
        description="Concrete execution actions required once approved.",
    )
    required_resources: list[str] = Field(default_factory=list)
    budget: str | None = Field(
        default=None,
        description="Supplied and authorized budget note, or null if unspecified.",
    )
    dependencies: list[str] = Field(default_factory=list)
    success_criteria: list[str] = Field(
        default_factory=list,
        description="Clear success criteria used to evaluate this campaign.",
    )
    approval_requirements: list[str] = Field(default_factory=list)
    execution_state: Literal[
        "draft_prepared",
        "awaiting_approval",
        "approved",
        "execution_attempted",
        "executed",
        "execution_failed",
        "not_connected",
    ] = "draft_prepared"
    execution_actions: list[str] = Field(default_factory=list)


class PerformanceMetricsReport(BaseModel):
    model_config = ConfigDict(extra="forbid")

    measured_metrics: dict[str, Any] = Field(
        default_factory=dict,
        description="Only actual measured metrics from connected analytics; empty if unavailable.",
    )
    user_supplied_baselines: dict[str, Any] = Field(
        default_factory=dict,
        description="Only baseline figures explicitly supplied by the business owner.",
    )
    industry_benchmarks: list[str] = Field(
        default_factory=list,
        description="External market benchmarks clearly labeled as general industry context, not measured business results.",
    )
    proposed_kpis: list[str] = Field(
        default_factory=list,
        description="Recommended KPIs to track going forward (not measured metrics).",
    )
    kpi_comparisons: list[str] = Field(
        default_factory=list,
        description="Comparison of measured metrics vs supplied baselines when both exist.",
    )
    underperforming_areas: list[str] = Field(
        default_factory=list,
        description="Observed underperforming areas when real data exists.",
    )
    successful_activities: list[str] = Field(
        default_factory=list,
        description="Observed high-performing activities when real data exists.",
    )
    optimization_hypotheses: list[str] = Field(
        default_factory=list,
        description="Testable optimization experiments linked to strategy/campaign goals.",
    )
    measurement_requirements: list[str] = Field(
        default_factory=list,
        description="Tracking integrations or data needed before live optimization.",
    )
    next_measurement_period: str | None = Field(
        default=None,
        description="Suggested review cadence / next measurement window.",
    )


class AgentResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["completed", "failed"]

    summary: str

    findings: list[AgentFinding] = Field(default_factory=list)

    referenced_upstream_findings: list[str] = Field(
        default_factory=list,
        description=(
            "Attributed summaries of upstream agent insights referenced as inputs "
            "(never presented as this agent's own newly discovered findings)."
        ),
    )

    outputs: list[str] = Field(
        default_factory=list,
        description=(
            "Concrete, role-specific deliverables produced by this agent "
            "(not copied from upstream agents)."
        ),
    )

    recommendations: list[str] = Field(
        default_factory=list,
        description="Role-specific next actions proposed by this agent.",
    )

    limitations: list[str] = Field(
        default_factory=list,
        description=(
            "Missing business information, unavailable tools, uninspected assets, "
            "or analytical constraints affecting this agent's work."
        ),
    )

    content_drafts: list[ContentDraftItem] = Field(
        default_factory=list,
        description="Required for content_creation: actual structured marketing content drafts.",
    )

    campaign_plan: CampaignPlanItem | None = Field(
        default=None,
        description="Required for campaign_execution: executable campaign plan & truthful execution state.",
    )

    performance_report: PerformanceMetricsReport | None = Field(
        default=None,
        description="Required for performance_optimization: strict separation of measured vs baseline vs benchmark vs proposed KPIs.",
    )

    sources: list[str] = Field(default_factory=list)

    errors: list[str] = Field(default_factory=list)

    validation_status: Literal["passed", "failed_validation"] | None = None

    validation_errors: list[str] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Compact Role-Specific LLM Output Schemas
# Keeps Ollama structured generation focused on only the fields each role owns.
# ---------------------------------------------------------------------------


class PerformanceMetricEntry(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(description="Metric name")
    value: str = Field(description="Metric value as explicitly recorded or supplied")


class PerformanceReportLLMBlock(BaseModel):
    model_config = ConfigDict(extra="forbid")

    measured_metrics: list[PerformanceMetricEntry] = Field(
        default_factory=list,
        description="Leave empty unless live analytics data is actually connected and verified.",
    )
    user_supplied_baselines: list[PerformanceMetricEntry] = Field(
        default_factory=list,
        description="Baselines explicitly supplied by the user in business_goal or business_context.",
    )
    industry_benchmarks: list[str] = Field(default_factory=list)
    proposed_kpis: list[str] = Field(default_factory=list)
    kpi_comparisons: list[str] = Field(default_factory=list)
    underperforming_areas: list[str] = Field(default_factory=list)
    successful_activities: list[str] = Field(default_factory=list)
    optimization_hypotheses: list[str] = Field(default_factory=list)
    measurement_requirements: list[str] = Field(default_factory=list)
    next_measurement_period: str | None = None


class OrchestratorLLMResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["completed", "failed"] = "completed"
    summary: str
    findings: list[AgentFinding] = Field(default_factory=list)
    outputs: list[str] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)
    errors: list[str] = Field(default_factory=list)


class MarketResearchLLMResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["completed", "failed"] = "completed"
    summary: str
    findings: list[AgentFinding] = Field(default_factory=list)
    outputs: list[str] = Field(default_factory=list)
    sources: list[str] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)
    errors: list[str] = Field(default_factory=list)


class BusinessAuditLLMResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["completed", "failed"] = "completed"
    summary: str
    findings: list[AgentFinding] = Field(default_factory=list)
    outputs: list[str] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)
    errors: list[str] = Field(default_factory=list)


class SeoGeoLLMResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["completed", "failed"] = "completed"
    summary: str
    findings: list[AgentFinding] = Field(default_factory=list)
    outputs: list[str] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)
    errors: list[str] = Field(default_factory=list)


class StrategyLLMResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["completed", "failed"] = "completed"
    summary: str
    priorities: list[str] = Field(
        default_factory=list,
        description="Ordered strategic priorities, milestones, owners, and measurable KPIs.",
    )
    findings: list[AgentFinding] = Field(default_factory=list)
    referenced_upstream_findings: list[str] = Field(default_factory=list)
    outputs: list[str] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)
    errors: list[str] = Field(default_factory=list)


class ContentCreationLLMResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["completed", "failed"] = "completed"
    summary: str
    content_drafts: list[ContentDraftItem] = Field(default_factory=list)
    referenced_upstream_findings: list[str] = Field(default_factory=list)
    outputs: list[str] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)
    errors: list[str] = Field(default_factory=list)


class CampaignExecutionLLMResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["completed", "failed"] = "completed"
    summary: str
    campaign_plan: CampaignPlanItem | None = None
    referenced_upstream_findings: list[str] = Field(default_factory=list)
    outputs: list[str] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)
    errors: list[str] = Field(default_factory=list)


class PerformanceOptimizationLLMResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["completed", "failed"] = "completed"
    summary: str
    performance_report: PerformanceReportLLMBlock | None = None
    findings: list[AgentFinding] = Field(default_factory=list)
    referenced_upstream_findings: list[str] = Field(default_factory=list)
    outputs: list[str] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)
    errors: list[str] = Field(default_factory=list)
