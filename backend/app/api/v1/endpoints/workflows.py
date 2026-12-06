"""
Workflow execution endpoints.
"""

from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps import CurrentUser
from app.crud import business as business_crud
from app.crud import execution as execution_crud
from app.db.session import get_db
from app.schemas.execution import (
    AgentExecutionDetailResponse,
    ApprovalDecisionRequest,
    ApprovalRequestResponse,
    WorkflowExecutionCreate,
    WorkflowExecutionResponse,
)
from app.services.workflow import (
    create_queued_execution,
    get_agent_execution_detail,
    request_execution_cancellation,
    resume_workflow_execution_background,
    run_workflow_execution_background,
)


router = APIRouter(prefix="/workflows", tags=["Workflows"])

DbSession = Annotated[Session, Depends(get_db)]


@router.post(
    "/executions",
    response_model=WorkflowExecutionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_workflow_execution(
    data: WorkflowExecutionCreate,
    current_user: CurrentUser,
    db: DbSession,
    request: Request,
    background_tasks: BackgroundTasks,
):
    """
    Queue and start a new workflow execution for a business goal.

    Returns immediately with status 'initialized' while LangGraph runs
    in the background.
    """

    # Verify business ownership
    business = business_crud.get_business(
        db=db,
        owner_user_id=current_user["sub"],
        business_id=data.business_id,
    )
    if not business:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Business not found",
        )

    # Verify goal ownership
    goal = business_crud.get_business_goal(
        db=db,
        owner_user_id=current_user["sub"],
        business_id=data.business_id,
        goal_id=data.goal_id,
    )
    if not goal:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Goal not found",
        )

    execution = create_queued_execution(
        db=db,
        business_id=str(data.business_id),
        goal_id=str(data.goal_id),
    )

    checkpointer = getattr(request.app.state, "langgraph_checkpointer", None)
    background_tasks.add_task(
        run_workflow_execution_background,
        str(execution.id),
        checkpointer,
    )

    return execution


@router.get(
    "/executions/{execution_id}",
    response_model=WorkflowExecutionResponse,
)
def get_workflow_execution(
    execution_id: UUID,
    current_user: CurrentUser,
    db: DbSession,
):
    """Get workflow execution details."""

    execution = execution_crud.get_workflow_execution(db, execution_id)
    if not execution:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Execution not found",
        )

    # Verify ownership
    business = business_crud.get_business(
        db=db,
        owner_user_id=current_user["sub"],
        business_id=execution.business_id,
    )
    if not business:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied",
        )

    return execution


@router.get(
    "/executions/{execution_id}/agents/{agent_id}",
    response_model=AgentExecutionDetailResponse,
)
def get_execution_agent_detail(
    execution_id: UUID,
    agent_id: str,
    current_user: CurrentUser,
    db: DbSession,
):
    """Get isolated task assignment, inputs, work performed, and output for a single agent."""

    execution = execution_crud.get_workflow_execution(db, execution_id)
    if not execution:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Execution not found",
        )

    business = business_crud.get_business(
        db=db,
        owner_user_id=current_user["sub"],
        business_id=execution.business_id,
    )
    if not business:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied",
        )

    try:
        return get_agent_execution_detail(execution, agent_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        )


@router.get(
    "/executions",
    response_model=list[WorkflowExecutionResponse],
)
def list_workflow_executions(
    business_id: UUID,
    current_user: CurrentUser,
    db: DbSession,
    limit: int = 50,
    offset: int = 0,
):
    """List workflow executions for a business."""

    # Verify business ownership
    business = business_crud.get_business(
        db=db,
        owner_user_id=current_user["sub"],
        business_id=business_id,
    )
    if not business:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Business not found",
        )

    executions = execution_crud.list_workflow_executions(
        db=db,
        business_id=business_id,
        limit=limit,
        offset=offset,
    )
    return executions


@router.post(
    "/executions/{execution_id}/resume",
    response_model=WorkflowExecutionResponse,
)
def resume_execution(
    execution_id: UUID,
    current_user: CurrentUser,
    db: DbSession,
    request: Request,
    background_tasks: BackgroundTasks,
):
    """Resume a paused workflow execution after an explicit approval decision."""

    execution = execution_crud.get_workflow_execution(db, execution_id)
    if not execution:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Execution not found",
        )

    # Verify ownership
    business = business_crud.get_business(
        db=db,
        owner_user_id=current_user["sub"],
        business_id=execution.business_id,
    )
    if not business:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied",
        )

    if execution.status != "pending_approval":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot resume execution in status '{execution.status}'.",
        )

    latest_approval = execution_crud.get_latest_approval_for_execution(
        db, execution.id
    )
    if not latest_approval or latest_approval.status not in {"approved", "rejected"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Execution requires an explicit approval decision before resuming.",
        )

    updated = execution_crud.update_workflow_execution(
        db=db,
        execution_id=execution.id,
        status="running",
        clear_error=True,
    )

    checkpointer = getattr(request.app.state, "langgraph_checkpointer", None)
    background_tasks.add_task(
        resume_workflow_execution_background,
        str(execution.id),
        "approved" if latest_approval.status == "approved" else "rejected",
        latest_approval.approval_reason or "",
        checkpointer,
    )

    return updated or execution


@router.post(
    "/executions/{execution_id}/cancel",
    response_model=WorkflowExecutionResponse,
)
def cancel_execution(
    execution_id: UUID,
    current_user: CurrentUser,
    db: DbSession,
):
    """Cancel an active or pending workflow execution."""

    execution = execution_crud.get_workflow_execution(db, execution_id)
    if not execution:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Execution not found",
        )

    business = business_crud.get_business(
        db=db,
        owner_user_id=current_user["sub"],
        business_id=execution.business_id,
    )
    if not business:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied",
        )

    if execution.status in {"completed", "failed", "cancelled"}:
        return execution

    pending_approval = execution_crud.get_pending_approval_for_execution(
        db, execution.id
    )
    if pending_approval is not None:
        execution_crud.reject_approval_request(
            db=db,
            approval_id=pending_approval.id,
            reason="Cancelled by user.",
        )

    request_execution_cancellation(str(execution.id))

    updated = execution_crud.update_workflow_execution(
        db=db,
        execution_id=execution.id,
        status="cancelled",
        error_message="Workflow cancelled by user.",
        completed_at=datetime.now(timezone.utc),
    )
    return updated or execution


# ---------------------------------------------------------------------------
# Approval endpoints
# ---------------------------------------------------------------------------

@router.get(
    "/approvals",
    response_model=list[ApprovalRequestResponse],
)
def list_pending_approvals(
    business_id: UUID,
    current_user: CurrentUser,
    db: DbSession,
    status: str = "pending",
):
    """List approval requests for a business (defaults to pending)."""

    # Verify business ownership
    business = business_crud.get_business(
        db=db,
        owner_user_id=current_user["sub"],
        business_id=business_id,
    )
    if not business:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Business not found",
        )

    return execution_crud.list_approvals(
        db=db,
        business_id=business_id,
        status_filter=status,
    )


@router.post(
    "/approvals/{approval_id}/approve",
    response_model=ApprovalRequestResponse,
)
def approve_request(
    approval_id: UUID,
    decision: ApprovalDecisionRequest,
    current_user: CurrentUser,
    db: DbSession,
    request: Request,
    background_tasks: BackgroundTasks,
):
    """Approve or reject an approval request and resume the paused LangGraph thread."""

    approval = execution_crud.get_approval_request(db, approval_id)
    if not approval:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Approval not found",
        )

    # Verify ownership
    execution = execution_crud.get_workflow_execution(
        db, approval.execution_id
    )
    if not execution:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Execution not found",
        )

    business = business_crud.get_business(
        db=db,
        owner_user_id=current_user["sub"],
        business_id=execution.business_id,
    )
    if not business:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied",
        )

    if approval.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Approval request has already been {approval.status}.",
        )

    if decision.approved:
        updated_approval = execution_crud.approve_approval_request(
            db=db,
            approval_id=approval_id,
            reason=decision.reason,
        )
    else:
        updated_approval = execution_crud.reject_approval_request(
            db=db,
            approval_id=approval_id,
            reason=decision.reason,
        )

    if execution.status == "pending_approval":
        execution_crud.update_workflow_execution(
            db=db,
            execution_id=execution.id,
            status="running",
            clear_error=True,
        )
        checkpointer = getattr(request.app.state, "langgraph_checkpointer", None)
        background_tasks.add_task(
            resume_workflow_execution_background,
            str(execution.id),
            "approved" if decision.approved else "rejected",
            decision.reason,
            checkpointer,
        )

    return updated_approval
