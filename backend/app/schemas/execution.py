from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class WorkflowExecutionCreate(BaseModel):
    """Request to create a workflow execution."""

    business_id: UUID
    goal_id: UUID


class WorkflowExecutionResponse(BaseModel):
    """Workflow execution details."""

    id: UUID
    business_id: UUID
    goal_id: UUID
    langgraph_run_id: str
    status: str
    state_snapshot: dict[str, Any] = Field(default_factory=dict)
    agent_results: dict[str, Any] = Field(default_factory=dict)
    started_at: datetime | None = None
    completed_at: datetime | None = None
    error_message: str | None = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ApprovalRequestCreate(BaseModel):
    """Request to create an approval request."""

    approval_type: str
    agent: str
    title: str
    description: str
    details: dict[str, Any] = Field(default_factory=dict)


class ApprovalRequestResponse(BaseModel):
    """Approval request details."""

    id: UUID
    execution_id: UUID
    approval_type: str
    status: str
    agent: str
    title: str
    description: str
    details: dict[str, Any] = Field(default_factory=dict)
    approved_at: datetime | None = None
    approval_reason: str | None = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ApprovalDecisionRequest(BaseModel):
    """Request to approve or reject."""

    approved: bool
    reason: str = ""


class AgentExecutionDetailResponse(BaseModel):
    """Isolated execution task, inputs, work, and output for one agent."""

    execution_id: UUID
    business_id: UUID
    goal_id: UUID
    execution_status: str
    agent_id: str
    status: str
    has_recorded_assignment: bool = False
    has_recorded_work: bool = False
    business_name: str | None = None
    goal_text: str | None = None
    approval_status: str | None = None
    execution_started_at: datetime | None = None
    execution_completed_at: datetime | None = None
    execution_error_message: str | None = None
    task_assignment: dict[str, Any] | None = None
    result: dict[str, Any] | None = None
    execution_history: list[dict[str, Any]] = Field(default_factory=list)
