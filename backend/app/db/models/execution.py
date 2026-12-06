from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    String,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class WorkflowExecution(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """
    A single run of the GrowthPilot multi-agent workflow
    for a business goal.
    
    Tracks execution status, agent outputs, approvals, and results.
    """

    __tablename__ = "workflow_executions"

    __table_args__ = (
        CheckConstraint(
            "status IN ('initialized', 'running', 'pending_approval', 'completed', 'failed', 'cancelled')",
            name="valid_execution_status",
        ),
        Index("ix_workflow_executions_business_id", "business_id"),
        Index("ix_workflow_executions_goal_id", "goal_id"),
        Index("ix_workflow_executions_status", "status"),
        Index("ix_workflow_executions_created_at", "created_at"),
    )

    business_id: Mapped[UUID] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False,
    )

    goal_id: Mapped[UUID] = mapped_column(
        ForeignKey("business_goals.id", ondelete="CASCADE"),
        nullable=False,
    )

    # LangGraph checkpoint ID for resuming execution
    langgraph_run_id: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
        unique=True,
    )

    status: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="initialized",
        server_default=text("'initialized'"),
    )

    # Serialized LangGraph state snapshot
    state_snapshot: Mapped[dict[str, Any]] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
        server_default=text("'{}'::jsonb"),
    )

    # Agent results keyed by agent name
    agent_results: Mapped[dict[str, Any]] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
        server_default=text("'{}'::jsonb"),
    )

    # Execution timeline
    started_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    # Error tracking
    error_message: Mapped[str | None] = mapped_column(
        String(1000),
        nullable=True,
    )

    def __repr__(self) -> str:
        return (
            f"<WorkflowExecution(id={self.id}, "
            f"business_id={self.business_id}, "
            f"status={self.status!r})>"
        )


class ApprovalRequest(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """
    A human approval request during workflow execution.
    
    Agents generating campaigns or consequential content
    must pause execution pending user approval before proceeding.
    """

    __tablename__ = "approval_requests"

    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'approved', 'rejected')",
            name="valid_approval_status",
        ),
        CheckConstraint(
            "approval_type IN ('campaign', 'content_publish', 'strategy')",
            name="valid_approval_type",
        ),
        Index("ix_approval_requests_execution_id", "execution_id"),
        Index("ix_approval_requests_status", "status"),
        Index("ix_approval_requests_created_at", "created_at"),
    )

    execution_id: Mapped[UUID] = mapped_column(
        ForeignKey("workflow_executions.id", ondelete="CASCADE"),
        nullable=False,
    )

    approval_type: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
    )

    status: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="pending",
        server_default=text("'pending'"),
    )

    # What is being requested
    agent: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    title: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
    )

    description: Mapped[str] = mapped_column(
        String(2000),
        nullable=False,
    )

    # Serialized details (campaign metadata, content text, etc)
    details: Mapped[dict[str, Any]] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
        server_default=text("'{}'::jsonb"),
    )

    # User decision
    approved_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    approval_reason: Mapped[str | None] = mapped_column(
        String(1000),
        nullable=True,
    )

    def __repr__(self) -> str:
        return (
            f"<ApprovalRequest(id={self.id}, "
            f"approval_type={self.approval_type!r}, "
            f"status={self.status!r})>"
        )
