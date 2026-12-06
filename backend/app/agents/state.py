from operator import add, or_
from typing import Annotated, Any, Literal, TypedDict


AgentStatus = Literal[
    "pending",
    "running",
    "completed",
    "failed",
    "skipped",
]

ApprovalStatus = Literal[
    "not_required",
    "pending",
    "approved",
    "rejected",
]

ApprovalDecision = Literal["approved", "rejected"]


class TaskAssignment(TypedDict, total=False):
    """Explicit task assignment created by the Orchestrator for one agent."""

    agent_id: str
    task_title: str
    assigned_task: str
    business_id: str
    goal_id: str
    execution_id: str
    business_context: dict[str, Any]
    required_inputs: list[str]
    expected_outputs: list[str]
    dependencies: list[str]
    tool_permissions: list[str]


class AgentResult(TypedDict, total=False):
    """Structured output produced by an individual agent."""

    agent: str
    agent_id: str
    status: AgentStatus
    task_title: str
    assigned_task: str
    expected_deliverables: list[str]
    input_context: dict[str, Any]
    upstream_inputs: dict[str, Any]
    work_performed: list[str]
    summary: str
    findings: list[dict[str, Any]]
    new_findings: list[dict[str, Any]]
    referenced_upstream_findings: list[str]
    referenced_finding_ids: list[str]
    outputs: list[str]
    recommendations: list[str]
    limitations: list[str]
    content_drafts: list[dict[str, Any]]
    campaign_plan: dict[str, Any]
    performance_report: dict[str, Any]
    validation_status: str
    validation_errors: list[str]
    sources: list[str]
    evidence: list[dict[str, Any]]
    tool_activity: list[dict[str, Any]]
    errors: list[str]
    started_at: str
    completed_at: str


class GrowthPilotState(TypedDict, total=False):
    """Shared state passed between GrowthPilot's LangGraph agents."""

    # Execution & business context
    execution_id: str
    business_id: str
    goal_id: str
    business_profile: dict[str, Any]
    business_goal: dict[str, Any]

    # Orchestrator planning
    task_plan: list[str]
    task_assignments: dict[str, TaskAssignment]
    pending_tasks: list[str]
    next_action: str

    # Shared agent communication
    agent_results: Annotated[dict[str, AgentResult], or_]

    # Workflow tracking
    completed_tasks: Annotated[list[str], add]
    failed_tasks: Annotated[list[str], add]
    execution_history: Annotated[list[dict[str, Any]], add]

    # Human authorization
    approval_status: ApprovalStatus
    approval_request: dict[str, Any]
    approval_decision: ApprovalDecision
    approval_reason: str

    # Error tracking
    errors: Annotated[list[str], add]
