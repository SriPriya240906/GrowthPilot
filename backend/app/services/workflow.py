"""
Workflow execution service that orchestrates LangGraph execution.
"""

from datetime import datetime, timezone
import json
import logging
import threading
import uuid
from typing import Any, Literal
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from langgraph.types import Command

from app.agents.graph import build_growthpilot_graph
from app.agents.state import GrowthPilotState
from app.crud import execution as execution_crud
from app.db.models.business import Business
from app.db.models.business_goal import BusinessGoal
from app.db.models.execution import WorkflowExecution
from app.db.session import SessionLocal

logger = logging.getLogger(__name__)

_cancel_lock = threading.Lock()
_cancel_events: dict[str, threading.Event] = {}


def request_execution_cancellation(execution_id: str) -> None:
    """Signal any active background worker for this execution to stop."""

    with _cancel_lock:
        event = _cancel_events.get(execution_id)
        if event is None:
            event = threading.Event()
            _cancel_events[execution_id] = event
        event.set()


def _get_cancel_event(execution_id: str) -> threading.Event:
    with _cancel_lock:
        event = _cancel_events.get(execution_id)
        if event is None:
            event = threading.Event()
            _cancel_events[execution_id] = event
        return event


def _clear_cancel_event(execution_id: str) -> None:
    with _cancel_lock:
        _cancel_events.pop(execution_id, None)


def _is_execution_cancelled(db: Session, execution_id: UUID) -> bool:
    """Check both the in-memory cancel signal and authoritative DB status."""

    if _get_cancel_event(str(execution_id)).is_set():
        return True

    current_status = db.scalar(
        select(WorkflowExecution.status).where(WorkflowExecution.id == execution_id)
    )
    return current_status == "cancelled"


def _build_initial_state(
    business: Business,
    goal: BusinessGoal,
    execution_id: str | UUID,
) -> GrowthPilotState:
    """Build the initial LangGraph state with execution, business, and goal context."""

    location_parts = [business.city, business.state, business.country]
    location = ", ".join(
        str(part).strip() for part in location_parts if part and str(part).strip()
    )

    return {
        "execution_id": str(execution_id),
        "business_id": str(business.id),
        "goal_id": str(goal.id),
        "business_profile": {
            "id": str(business.id),
            "name": business.name,
            "business_name": business.name,
            "description": business.description,
            "business_category": business.business_category,
            "business_type": business.business_type,
            "category": business.business_category,
            "type": business.business_type,
            "city": business.city,
            "state": business.state,
            "country": business.country,
            "location": location,
            "website_url": business.website_url,
            "website": business.website_url,
            "social_profiles": business.social_profiles or {},
            "products_services": business.products_services or [],
            "target_audience": business.target_audience or {},
            "unique_selling_points": business.unique_selling_points or [],
            "competitor_names": business.competitor_names or [],
            "preferred_language": business.preferred_language,
            "brand_voice": business.brand_voice,
        },
        "business_goal": {
            "id": str(goal.id),
            "goal": goal.goal,
            "focus_areas": goal.focus_areas or [],
            "timeframe": goal.timeframe,
            "monthly_budget": (
                float(goal.monthly_budget) if goal.monthly_budget is not None else None
            ),
            "currency": goal.currency,
            "notes": goal.notes,
            "success_criteria": goal.success_criteria or {},
        },
        "task_plan": [],
        "task_assignments": {},
        "pending_tasks": [],
        "next_action": "orchestrator",
        "agent_results": {},
        "completed_tasks": [],
        "failed_tasks": [],
        "execution_history": [],
        "approval_status": "not_required",
        "approval_request": {},
        "approval_decision": "approved",
        "approval_reason": "",
        "errors": [],
    }


def _ensure_execution_context(
    state: dict[str, Any],
    execution: WorkflowExecution,
) -> dict[str, Any]:
    """Ensure execution, business, and goal IDs exist in state without altering legacy fields."""

    enriched = dict(state)
    enriched.setdefault("execution_id", str(execution.id))
    enriched.setdefault("business_id", str(execution.business_id))
    enriched.setdefault("goal_id", str(execution.goal_id))
    return enriched


def _merge_state_update(
    accumulated: dict[str, Any],
    step_output: dict[str, Any],
) -> dict[str, Any]:
    """Merge a LangGraph updates-mode step dict into accumulated state (fallback when checkpointer is None)."""

    merged = dict(accumulated)
    for node_name, update in step_output.items():
        if node_name == "__interrupt__" or not isinstance(update, dict):
            continue
        for key, value in update.items():
            if key == "agent_results" and isinstance(value, dict):
                merged["agent_results"] = {
                    **(merged.get("agent_results") or {}),
                    **value,
                }
            elif key in {"completed_tasks", "failed_tasks", "execution_history", "errors"} and isinstance(value, list):
                merged[key] = [*(merged.get(key) or []), *value]
            else:
                merged[key] = value
    return merged


def _extract_graph_state(
    compiled_graph: Any,
    config: dict[str, Any],
    fallback_state: dict[str, Any],
    checkpointer: Any,
) -> tuple[dict[str, Any], bool]:
    """Read authoritative full state and interrupt flag from LangGraph checkpointer when available."""

    if checkpointer is not None:
        try:
            snapshot = compiled_graph.get_state(config)
            values = dict(snapshot.values) if isinstance(snapshot.values, dict) else fallback_state
            tasks = getattr(snapshot, "tasks", ()) or ()
            has_interrupt = bool(getattr(snapshot, "next", ())) and any(
                bool(getattr(task, "interrupts", None)) for task in tasks
            )
            return values, has_interrupt
        except Exception:
            logger.exception("Failed reading LangGraph state snapshot; using fallback state.")

    return fallback_state, False


def _persist_terminal_or_interrupt_state(
    db: Session,
    execution_id: UUID,
    full_state: dict[str, Any],
    is_interrupted: bool,
) -> WorkflowExecution | None:
    """Persist final or approval-paused state and create ApprovalRequest on interrupt."""

    serialized = _serialize_state(full_state)
    agent_results = full_state.get("agent_results", {})

    if is_interrupted:
        existing_pending = execution_crud.get_pending_approval_for_execution(
            db, execution_id
        )
        if existing_pending is None:
            approval_req = full_state.get("approval_request") or {}
            title = (
                approval_req.get("title")
                or "Campaign execution approval"
            )
            description = (
                approval_req.get("summary")
                or "Campaign plan is ready and requires your explicit approval before any external action."
            )
            execution_crud.create_approval_request(
                db=db,
                execution_id=execution_id,
                approval_type="campaign",
                agent=approval_req.get("agent") or "campaign_execution",
                title=str(title)[:500],
                description=str(description)[:2000],
                details=_serialize_state(approval_req) if isinstance(approval_req, dict) else {},
            )

        return execution_crud.update_workflow_execution(
            db=db,
            execution_id=execution_id,
            status="pending_approval",
            state_snapshot=serialized,
            agent_results=agent_results,
        )

    now = datetime.now(timezone.utc)
    next_action = full_state.get("next_action")
    approval_status = full_state.get("approval_status")
    failed_tasks = list(full_state.get("failed_tasks") or [])
    errors = list(full_state.get("errors") or [])

    failed_from_results = [
        name
        for name, res in (agent_results or {}).items()
        if isinstance(res, dict) and res.get("status") == "failed"
    ]
    all_failed_agents = list(dict.fromkeys([*failed_tasks, *failed_from_results]))
    required_agents = {
        "orchestrator",
        "strategy",
        "content_creation",
        "campaign_execution",
        "performance_optimization",
    }
    required_failed = [a for a in all_failed_agents if a in required_agents]
    all_parallel_failed = all(
        a in all_failed_agents for a in ("market_research", "business_audit", "seo_geo")
    )

    if (
        next_action in {"workflow_failed", "provide_business_goal"}
        or "orchestrator" in all_failed_agents
        or bool(required_failed)
        or all_parallel_failed
    ):
        err_msg = (
            "; ".join(str(e) for e in errors if e)
            or f"Required agent(s) failed: {', '.join(required_failed or all_failed_agents)}."
        )
        serialized["partial_failure"] = bool(
            any(
                isinstance(res, dict) and res.get("status") == "completed"
                for res in (agent_results or {}).values()
            )
        )
        return execution_crud.update_workflow_execution(
            db=db,
            execution_id=execution_id,
            status="failed",
            state_snapshot=serialized,
            agent_results=agent_results,
            error_message=err_msg,
            completed_at=now,
        )

    if next_action == "workflow_rejected" or approval_status == "rejected":
        return execution_crud.update_workflow_execution(
            db=db,
            execution_id=execution_id,
            status="cancelled",
            state_snapshot=serialized,
            agent_results=agent_results,
            completed_at=now,
        )

    partial_error_msg: str | None = None
    if all_failed_agents:
        serialized["partial_failure"] = True
        serialized["failed_tasks"] = all_failed_agents
        partial_error_msg = (
            f"Completed with failed specialist(s): {', '.join(all_failed_agents)}"
            + (f" — {'; '.join(str(e) for e in errors if e)}" if errors else "")
        )

    return execution_crud.update_workflow_execution(
        db=db,
        execution_id=execution_id,
        status="completed",
        state_snapshot=serialized,
        agent_results=agent_results,
        error_message=partial_error_msg,
        completed_at=now,
    )


def _execute_graph_stream(
    db: Session,
    execution: WorkflowExecution,
    compiled_graph: Any,
    graph_input: Any,
    initial_fallback_state: dict[str, Any],
    checkpointer: Any,
) -> WorkflowExecution | None:
    """Stream LangGraph execution and persist incremental + final/interrupt state."""

    config = {"configurable": {"thread_id": execution.langgraph_run_id}}
    fallback_state = dict(initial_fallback_state)
    saw_interrupt = False

    logger.info(
        "Starting LangGraph stream for execution %s (thread_id=%s).",
        execution.id,
        execution.langgraph_run_id,
    )

    for step_output in compiled_graph.stream(
        graph_input,
        config=config,
        stream_mode="updates",
    ):
        if _is_execution_cancelled(db, execution.id):
            logger.info(
                "Execution %s was cancelled; halting graph stream.",
                execution.id,
            )
            return execution_crud.get_workflow_execution(db, execution.id)

        if isinstance(step_output, dict):
            logger.info(
                "Execution %s completed step keys: %s",
                execution.id,
                list(step_output.keys()),
            )
            if "__interrupt__" in step_output:
                saw_interrupt = True
            fallback_state = _merge_state_update(fallback_state, step_output)

        # Persist incremental progress so polling UI reflects live agent updates.
        current_state, _ = _extract_graph_state(
            compiled_graph, config, fallback_state, checkpointer
        )
        current_state = _ensure_execution_context(current_state, execution)
        execution_crud.update_workflow_execution(
            db=db,
            execution_id=execution.id,
            status="running",
            state_snapshot=_serialize_state(current_state),
            agent_results=current_state.get("agent_results", {}),
        )

    if _is_execution_cancelled(db, execution.id):
        logger.info(
            "Execution %s was cancelled; skipping terminal status overwrite.",
            execution.id,
        )
        return execution_crud.get_workflow_execution(db, execution.id)

    final_state, checkpoint_interrupted = _extract_graph_state(
        compiled_graph, config, fallback_state, checkpointer
    )
    final_state = _ensure_execution_context(final_state, execution)
    return _persist_terminal_or_interrupt_state(
        db=db,
        execution_id=execution.id,
        full_state=final_state,
        is_interrupted=saw_interrupt or checkpoint_interrupted,
    )


def create_queued_execution(
    db: Session,
    business_id: str,
    goal_id: str,
) -> WorkflowExecution:
    """Create a queued workflow execution record immediately without blocking the request."""

    business_uuid = UUID(str(business_id))
    goal_uuid = UUID(str(goal_id))

    business = db.scalar(
        select(Business).where(Business.id == business_uuid)
    )
    goal = db.scalar(
        select(BusinessGoal).where(BusinessGoal.id == goal_uuid)
    )

    if not business or not goal:
        raise ValueError("Business or goal not found")

    langgraph_run_id = str(uuid.uuid4())
    execution = execution_crud.create_workflow_execution(
        db=db,
        business_id=business.id,
        goal_id=goal.id,
        langgraph_run_id=langgraph_run_id,
    )

    initial_state = _build_initial_state(
        business,
        goal,
        execution_id=str(execution.id),
    )
    execution_crud.update_workflow_execution(
        db=db,
        execution_id=execution.id,
        status="initialized",
        state_snapshot=_serialize_state(initial_state),
        agent_results={},
    )
    db.refresh(execution)
    return execution


def run_workflow_execution_background(
    execution_id: str,
    checkpointer: Any = None,
) -> None:
    """Run a queued workflow execution in a background task with its own DB session."""

    if SessionLocal is None:
        logger.error("SessionLocal is not configured; cannot run background workflow.")
        return

    db = SessionLocal()
    exec_uuid = UUID(execution_id)
    try:
        execution = execution_crud.get_workflow_execution(db, exec_uuid)
        if not execution:
            logger.error("Execution %s not found for background run.", execution_id)
            return

        if execution.status in {"completed", "failed", "cancelled"} or _is_execution_cancelled(db, exec_uuid):
            logger.info("Skipping background run for execution %s (status=%s).", execution_id, execution.status)
            return

        business = db.scalar(
            select(Business).where(Business.id == execution.business_id)
        )
        goal = db.scalar(
            select(BusinessGoal).where(BusinessGoal.id == execution.goal_id)
        )
        if not business or not goal:
            execution_crud.update_workflow_execution(
                db=db,
                execution_id=execution.id,
                status="failed",
                error_message="Business or goal no longer exists.",
                completed_at=datetime.now(timezone.utc),
            )
            return

        initial_state = _build_initial_state(
            business,
            goal,
            execution_id=str(execution.id),
        )
        execution_crud.update_workflow_execution(
            db=db,
            execution_id=execution.id,
            status="running",
            started_at=datetime.now(timezone.utc),
            clear_error=True,
        )

        compiled_graph = build_growthpilot_graph(checkpointer=checkpointer)
        _execute_graph_stream(
            db=db,
            execution=execution,
            compiled_graph=compiled_graph,
            graph_input=initial_state,
            initial_fallback_state=dict(initial_state),
            checkpointer=checkpointer,
        )

    except Exception as exc:
        logger.exception("Workflow execution %s failed.", execution_id)
        if not _is_execution_cancelled(db, exec_uuid):
            try:
                execution_crud.update_workflow_execution(
                    db=db,
                    execution_id=exec_uuid,
                    status="failed",
                    error_message=f"{type(exc).__name__}: {exc}",
                    completed_at=datetime.now(timezone.utc),
                )
            except Exception:
                logger.exception("Failed persisting failure state for execution %s.", execution_id)
    finally:
        _clear_cancel_event(execution_id)
        db.close()


def resume_workflow_execution_background(
    execution_id: str,
    approval_decision: Literal["approved", "rejected"],
    approval_reason: str = "",
    checkpointer: Any = None,
) -> None:
    """Resume an interrupted workflow execution in a background task with its own DB session."""

    if SessionLocal is None:
        logger.error("SessionLocal is not configured; cannot resume background workflow.")
        return

    db = SessionLocal()
    exec_uuid = UUID(execution_id)
    try:
        execution = execution_crud.get_workflow_execution(db, exec_uuid)
        if not execution:
            logger.error("Execution %s not found for background resume.", execution_id)
            return

        if _is_execution_cancelled(db, exec_uuid):
            logger.info("Skipping background resume for cancelled execution %s.", execution_id)
            return

        compiled_graph = build_growthpilot_graph(checkpointer=checkpointer)
        approval_input: dict[str, Any] = {"decision": approval_decision}
        if approval_reason:
            approval_input["reason"] = approval_reason

        execution_crud.update_workflow_execution(
            db=db,
            execution_id=execution.id,
            status="running",
            clear_error=True,
        )

        _execute_graph_stream(
            db=db,
            execution=execution,
            compiled_graph=compiled_graph,
            graph_input=Command(resume=approval_input),
            initial_fallback_state=_ensure_execution_context(
                dict(execution.state_snapshot or {}),
                execution,
            ),
            checkpointer=checkpointer,
        )

    except Exception as exc:
        logger.exception("Resuming workflow execution %s failed.", execution_id)
        if not _is_execution_cancelled(db, exec_uuid):
            try:
                execution_crud.update_workflow_execution(
                    db=db,
                    execution_id=exec_uuid,
                    status="failed",
                    error_message=f"{type(exc).__name__}: {exc}",
                    completed_at=datetime.now(timezone.utc),
                )
            except Exception:
                logger.exception("Failed persisting resume failure state for execution %s.", execution_id)
    finally:
        _clear_cancel_event(execution_id)
        db.close()


def start_workflow_execution(
    db: Session,
    business_id: str,
    goal_id: str,
    checkpointer: Any = None,
) -> tuple[WorkflowExecution, str]:
    """
    Create and synchronously execute a workflow execution (for CLI/tests).
    HTTP endpoints should use create_queued_execution + run_workflow_execution_background.
    """

    execution = create_queued_execution(db=db, business_id=business_id, goal_id=goal_id)
    business = db.scalar(select(Business).where(Business.id == execution.business_id))
    goal = db.scalar(select(BusinessGoal).where(BusinessGoal.id == execution.goal_id))
    if not business or not goal:
        raise ValueError("Business or goal not found")

    initial_state = _build_initial_state(
        business,
        goal,
        execution_id=str(execution.id),
    )
    execution_crud.update_workflow_execution(
        db=db,
        execution_id=execution.id,
        status="running",
        started_at=datetime.now(timezone.utc),
    )

    compiled_graph = build_growthpilot_graph(checkpointer=checkpointer)
    try:
        updated = _execute_graph_stream(
            db=db,
            execution=execution,
            compiled_graph=compiled_graph,
            graph_input=initial_state,
            initial_fallback_state=dict(initial_state),
            checkpointer=checkpointer,
        )
        return (updated or execution), execution.langgraph_run_id
    except Exception as exc:
        execution_crud.update_workflow_execution(
            db=db,
            execution_id=execution.id,
            status="failed",
            error_message=f"{type(exc).__name__}: {exc}",
            completed_at=datetime.now(timezone.utc),
        )
        raise


def resume_workflow_execution(
    db: Session,
    execution_id: str,
    approval_decision: Literal["approved", "rejected"] = "approved",
    approval_reason: str = "",
    checkpointer: Any = None,
) -> WorkflowExecution:
    """
    Synchronously resume a paused workflow execution at the approval interrupt.
    """

    execution = execution_crud.get_workflow_execution(db, UUID(execution_id))
    if not execution:
        raise ValueError(f"Execution {execution_id} not found")

    if execution.status not in ["pending_approval", "running"]:
        raise ValueError(
            f"Cannot resume execution with status '{execution.status}'. "
            "Only 'pending_approval' or 'running' executions can be resumed."
        )

    compiled_graph = build_growthpilot_graph(checkpointer=checkpointer)

    try:
        approval_input: dict[str, Any] = {"decision": approval_decision}
        if approval_reason:
            approval_input["reason"] = approval_reason

        updated = _execute_graph_stream(
            db=db,
            execution=execution,
            compiled_graph=compiled_graph,
            graph_input=Command(resume=approval_input),
            initial_fallback_state=_ensure_execution_context(
                dict(execution.state_snapshot or {}),
                execution,
            ),
            checkpointer=checkpointer,
        )
        return updated or execution

    except Exception as exc:
        execution_crud.update_workflow_execution(
            db=db,
            execution_id=execution.id,
            status="failed",
            error_message=f"{type(exc).__name__}: {exc}",
            completed_at=datetime.now(timezone.utc),
        )
        raise


AGENT_ID_ALIASES: dict[str, str] = {
    "orchestrator": "orchestrator",
    "market_research": "market_research",
    "market-research": "market_research",
    "business_audit": "business_audit",
    "business-audit": "business_audit",
    "seo_geo": "seo_geo",
    "seo-geo": "seo_geo",
    "strategy": "strategy",
    "content_creation": "content_creation",
    "content": "content_creation",
    "campaign_execution": "campaign_execution",
    "campaign": "campaign_execution",
    "performance_optimization": "performance_optimization",
    "performance": "performance_optimization",
}


def resolve_agent_id(agent_id: str) -> str:
    """Resolve frontend or backend agent identifier to canonical backend ID."""

    canonical = AGENT_ID_ALIASES.get(agent_id.strip().lower())
    if not canonical:
        raise ValueError(f"Unknown agent ID: {agent_id}")
    return canonical


def get_agent_execution_detail(
    execution: WorkflowExecution,
    agent_id: str,
) -> dict[str, Any]:
    """
    Extract strictly isolated task assignment, inputs, work, and outputs
    for one specific agent from a WorkflowExecution record.

    Historical executions without recorded task assignments or extended metadata
    return None/unrecorded markers rather than fabricated values.
    """

    canonical_id = resolve_agent_id(agent_id)
    snapshot = execution.state_snapshot if isinstance(execution.state_snapshot, dict) else {}
    raw_results = (
        execution.agent_results
        if isinstance(execution.agent_results, dict) and execution.agent_results
        else snapshot.get("agent_results")
    )
    all_results = raw_results if isinstance(raw_results, dict) else {}

    task_assignments = snapshot.get("task_assignments")
    assignment = (
        task_assignments.get(canonical_id)
        if isinstance(task_assignments, dict)
        else None
    )
    if not isinstance(assignment, dict):
        assignment = None

    raw_result = all_results.get(canonical_id)
    result = dict(raw_result) if isinstance(raw_result, dict) else None

    completed_tasks = set(snapshot.get("completed_tasks") or [])
    failed_tasks = set(snapshot.get("failed_tasks") or [])
    history = [
        h
        for h in (snapshot.get("execution_history") or [])
        if isinstance(h, dict) and h.get("agent") == canonical_id
    ]

    exec_status = execution.status
    result_status = result.get("status") if result else None

    if result_status == "skipped" or any(h.get("event") == "skipped" for h in history):
        derived_status = "skipped"
    elif canonical_id in failed_tasks or result_status == "failed":
        derived_status = "failed"
    elif canonical_id == "campaign_execution" and exec_status == "pending_approval":
        derived_status = "waiting_for_approval"
    elif canonical_id in completed_tasks or result_status == "completed":
        derived_status = "completed"
    elif exec_status == "pending_approval" and canonical_id == "performance_optimization":
        derived_status = "waiting_for_approval"
    elif exec_status in {"failed", "cancelled"}:
        derived_status = "skipped" if canonical_id != "orchestrator" else "failed"
    elif exec_status == "completed":
        derived_status = "skipped"
    elif exec_status == "initialized":
        derived_status = "queued"
    elif exec_status == "running":
        parallel_done = {"market_research", "business_audit", "seo_geo"}.issubset(
            completed_tasks | failed_tasks
        )
        orchestrator_done = "orchestrator" in completed_tasks or bool(completed_tasks)
        is_active = (
            (canonical_id == "orchestrator")
            or (canonical_id in {"market_research", "business_audit", "seo_geo"} and orchestrator_done)
            or (canonical_id == "strategy" and parallel_done)
            or (canonical_id == "content_creation" and ("strategy" in completed_tasks or "strategy" in failed_tasks))
            or (canonical_id == "campaign_execution" and ("content_creation" in completed_tasks or "content_creation" in failed_tasks))
            or (canonical_id == "performance_optimization" and snapshot.get("approval_decision") == "approved" and "campaign_execution" in completed_tasks)
        )
        derived_status = "running" if is_active else "queued"
    else:
        derived_status = "idle"

    has_recorded_assignment = assignment is not None
    has_recorded_work = bool(result and isinstance(result.get("work_performed"), list))
    profile = snapshot.get("business_profile") if isinstance(snapshot.get("business_profile"), dict) else {}
    goal_ctx = snapshot.get("business_goal") if isinstance(snapshot.get("business_goal"), dict) else {}
    business_name = profile.get("business_name") or profile.get("name")
    goal_text = goal_ctx.get("goal")

    return {
        "execution_id": str(execution.id),
        "business_id": str(execution.business_id),
        "goal_id": str(execution.goal_id),
        "execution_status": exec_status,
        "agent_id": canonical_id,
        "status": derived_status,
        "has_recorded_assignment": has_recorded_assignment,
        "has_recorded_work": has_recorded_work,
        "business_name": str(business_name) if business_name else None,
        "goal_text": str(goal_text) if goal_text else None,
        "approval_status": str(snapshot.get("approval_status")) if snapshot.get("approval_status") else None,
        "execution_started_at": getattr(execution, "started_at", None),
        "execution_completed_at": getattr(execution, "completed_at", None),
        "execution_error_message": getattr(execution, "error_message", None),
        "task_assignment": assignment,
        "result": result,
        "execution_history": history,
    }


def _serialize_state(state: Any) -> dict[str, Any]:
    """
    Convert GrowthPilotState to JSON-serializable dict.
    """

    if not isinstance(state, dict):
        return {}

    serialized: dict[str, Any] = {}
    for key, value in state.items():
        try:
            json.dumps(value)
            serialized[key] = value
        except (TypeError, ValueError):
            serialized[key] = json.loads(json.dumps(value, default=str))

    return serialized
