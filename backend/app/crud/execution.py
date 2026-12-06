from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import and_, select
from sqlalchemy.orm import Session

from app.db.models.execution import WorkflowExecution, ApprovalRequest
from app.schemas.execution import WorkflowExecutionCreate, ApprovalRequestCreate


def create_workflow_execution(
    db: Session,
    business_id: UUID,
    goal_id: UUID,
    langgraph_run_id: str,
) -> WorkflowExecution:
    """Create a new workflow execution."""

    execution = WorkflowExecution(
        business_id=business_id,
        goal_id=goal_id,
        langgraph_run_id=langgraph_run_id,
        status="initialized",
    )
    db.add(execution)
    db.commit()
    db.refresh(execution)
    return execution


def get_workflow_execution(
    db: Session,
    execution_id: UUID,
) -> WorkflowExecution | None:
    """Get a workflow execution by ID."""

    return db.scalar(
        select(WorkflowExecution).where(
            WorkflowExecution.id == execution_id
        )
    )


def list_workflow_executions(
    db: Session,
    business_id: UUID,
    limit: int = 50,
    offset: int = 0,
) -> list[WorkflowExecution]:
    """List workflow executions for a business."""

    return db.scalars(
        select(WorkflowExecution)
        .where(WorkflowExecution.business_id == business_id)
        .order_by(WorkflowExecution.created_at.desc())
        .limit(limit)
        .offset(offset)
    ).all()


def update_workflow_execution(
    db: Session,
    execution_id: UUID,
    status: str | None = None,
    state_snapshot: dict | None = None,
    agent_results: dict | None = None,
    error_message: str | None = None,
    started_at: datetime | None = None,
    completed_at: datetime | None = None,
    clear_error: bool = False,
) -> WorkflowExecution | None:
    """Update workflow execution status and results."""

    execution = get_workflow_execution(db, execution_id)
    if not execution:
        return None

    if status is not None:
        execution.status = status

    if state_snapshot is not None:
        execution.state_snapshot = state_snapshot

    if agent_results is not None:
        # Merge agent results instead of replacing
        execution.agent_results = {
            **execution.agent_results,
            **agent_results,
        }

    if clear_error:
        execution.error_message = None
    elif error_message is not None:
        execution.error_message = error_message[:1000]

    if started_at is not None:
        execution.started_at = started_at

    if completed_at is not None:
        execution.completed_at = completed_at

    db.commit()
    db.refresh(execution)
    return execution


def create_approval_request(
    db: Session,
    execution_id: UUID,
    approval_type: str,
    agent: str,
    title: str,
    description: str,
    details: dict | None = None,
) -> ApprovalRequest:
    """Create a new approval request."""

    approval = ApprovalRequest(
        execution_id=execution_id,
        approval_type=approval_type,
        agent=agent,
        title=title,
        description=description,
        details=details or {},
        status="pending",
    )
    db.add(approval)
    db.commit()
    db.refresh(approval)
    return approval


def list_pending_approvals(
    db: Session,
    business_id: UUID,
) -> list[ApprovalRequest]:
    """List pending approvals for a business."""

    return list(
        db.scalars(
            select(ApprovalRequest)
            .join(WorkflowExecution, ApprovalRequest.execution_id == WorkflowExecution.id)
            .where(
                and_(
                    WorkflowExecution.business_id == business_id,
                    ApprovalRequest.status == "pending",
                )
            )
            .order_by(ApprovalRequest.created_at.asc())
        ).all()
    )


def list_approvals(
    db: Session,
    business_id: UUID,
    status_filter: str | None = "pending",
) -> list[ApprovalRequest]:
    """List approval requests for a business, optionally filtered by status."""

    conditions = [WorkflowExecution.business_id == business_id]
    if status_filter and status_filter != "all":
        conditions.append(ApprovalRequest.status == status_filter)

    return list(
        db.scalars(
            select(ApprovalRequest)
            .join(WorkflowExecution, ApprovalRequest.execution_id == WorkflowExecution.id)
            .where(and_(*conditions))
            .order_by(ApprovalRequest.created_at.desc())
        ).all()
    )


def get_pending_approval_for_execution(
    db: Session,
    execution_id: UUID,
) -> ApprovalRequest | None:
    """Return an existing pending approval request for an execution, if any."""

    return db.scalar(
        select(ApprovalRequest)
        .where(
            and_(
                ApprovalRequest.execution_id == execution_id,
                ApprovalRequest.status == "pending",
            )
        )
        .order_by(ApprovalRequest.created_at.desc())
    )


def get_latest_approval_for_execution(
    db: Session,
    execution_id: UUID,
) -> ApprovalRequest | None:
    """Return the most recent approval request for an execution."""

    return db.scalar(
        select(ApprovalRequest)
        .where(ApprovalRequest.execution_id == execution_id)
        .order_by(ApprovalRequest.created_at.desc())
    )


def get_approval_request(
    db: Session,
    approval_id: UUID,
) -> ApprovalRequest | None:
    """Get an approval request by ID."""

    return db.scalar(
        select(ApprovalRequest).where(ApprovalRequest.id == approval_id)
    )


def approve_approval_request(
    db: Session,
    approval_id: UUID,
    reason: str = "",
) -> ApprovalRequest | None:
    """Approve an approval request."""

    approval = get_approval_request(db, approval_id)
    if not approval:
        return None

    approval.status = "approved"
    approval.approval_reason = reason[:1000] if reason else ""
    approval.approved_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(approval)
    return approval


def reject_approval_request(
    db: Session,
    approval_id: UUID,
    reason: str = "",
) -> ApprovalRequest | None:
    """Reject an approval request."""

    approval = get_approval_request(db, approval_id)
    if not approval:
        return None

    approval.status = "rejected"
    approval.approval_reason = reason[:1000] if reason else ""

    db.commit()
    db.refresh(approval)
    return approval
