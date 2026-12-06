"""Add workflow execution and approval request tables

Revision ID: 2024_workflow_exec
Revises: 1356398e59e7
Create Date: 2026-11-24 10:00:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "2024_workflow_exec"
down_revision: Union[str, Sequence[str], None] = "1356398e59e7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create workflow execution and approval tables."""

    # Create workflow_executions table
    op.create_table(
        "workflow_executions",
        sa.Column("business_id", sa.Uuid(), nullable=False),
        sa.Column("goal_id", sa.Uuid(), nullable=False),
        sa.Column("langgraph_run_id", sa.String(length=255), nullable=False),
        sa.Column("status", sa.String(length=50), server_default=sa.text("'initialized'"), nullable=False),
        sa.Column("state_snapshot", postgresql.JSONB(astext_type=sa.Text()), server_default=sa.text("'{}'::jsonb"), nullable=False),
        sa.Column("agent_results", postgresql.JSONB(astext_type=sa.Text()), server_default=sa.text("'{}'::jsonb"), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("error_message", sa.String(length=1000), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("status IN ('initialized', 'running', 'pending_approval', 'completed', 'failed', 'cancelled')", name=op.f("ck_workflow_executions_valid_execution_status")),
        sa.ForeignKeyConstraint(["business_id"], ["businesses.id"], name=op.f("fk_workflow_executions_business_id_businesses"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["goal_id"], ["business_goals.id"], name=op.f("fk_workflow_executions_goal_id_business_goals"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_workflow_executions")),
        sa.UniqueConstraint("langgraph_run_id", name=op.f("uq_workflow_executions_langgraph_run_id")),
    )

    op.create_index("ix_workflow_executions_business_id", "workflow_executions", ["business_id"], unique=False)
    op.create_index("ix_workflow_executions_goal_id", "workflow_executions", ["goal_id"], unique=False)
    op.create_index("ix_workflow_executions_status", "workflow_executions", ["status"], unique=False)
    op.create_index("ix_workflow_executions_created_at", "workflow_executions", ["created_at"], unique=False)

    # Create approval_requests table
    op.create_table(
        "approval_requests",
        sa.Column("execution_id", sa.Uuid(), nullable=False),
        sa.Column("approval_type", sa.String(length=50), nullable=False),
        sa.Column("status", sa.String(length=50), server_default=sa.text("'pending'"), nullable=False),
        sa.Column("agent", sa.String(length=100), nullable=False),
        sa.Column("title", sa.String(length=500), nullable=False),
        sa.Column("description", sa.String(length=2000), nullable=False),
        sa.Column("details", postgresql.JSONB(astext_type=sa.Text()), server_default=sa.text("'{}'::jsonb"), nullable=False),
        sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("approval_reason", sa.String(length=1000), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("status IN ('pending', 'approved', 'rejected')", name=op.f("ck_approval_requests_valid_approval_status")),
        sa.CheckConstraint("approval_type IN ('campaign', 'content_publish', 'strategy')", name=op.f("ck_approval_requests_valid_approval_type")),
        sa.ForeignKeyConstraint(["execution_id"], ["workflow_executions.id"], name=op.f("fk_approval_requests_execution_id_workflow_executions"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_approval_requests")),
    )

    op.create_index("ix_approval_requests_execution_id", "approval_requests", ["execution_id"], unique=False)
    op.create_index("ix_approval_requests_status", "approval_requests", ["status"], unique=False)
    op.create_index("ix_approval_requests_created_at", "approval_requests", ["created_at"], unique=False)


def downgrade() -> None:
    """Drop workflow execution and approval tables."""

    op.drop_index("ix_approval_requests_created_at", table_name="approval_requests")
    op.drop_index("ix_approval_requests_status", table_name="approval_requests")
    op.drop_index("ix_approval_requests_execution_id", table_name="approval_requests")
    op.drop_table("approval_requests")

    op.drop_index("ix_workflow_executions_created_at", table_name="workflow_executions")
    op.drop_index("ix_workflow_executions_status", table_name="workflow_executions")
    op.drop_index("ix_workflow_executions_goal_id", table_name="workflow_executions")
    op.drop_index("ix_workflow_executions_business_id", table_name="workflow_executions")
    op.drop_table("workflow_executions")
