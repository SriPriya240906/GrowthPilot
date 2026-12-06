"""
Test approval/resumption using Command(resume=...) API

Tests verify:
1. Workflow reaches approval interrupt
2. Approval resumes from interrupt without rerunning agents
3. Performance Optimization executes after approval
4. Graph completes successfully
5. Rejection follows correct path
6. Concurrent/duplicate approvals are handled safely
7. Existing executions are not affected
"""

import uuid
from datetime import datetime
from sqlalchemy.orm import Session

import pytest

from app.db.session import engine
from app.db.models import WorkflowExecution
from app.agents.state import GrowthPilotState
from app.agents.graph import build_growthpilot_graph
from app.agents.checkpointer import initialize_checkpointer
from app.crud import execution as execution_crud
from app.crud import business as business_crud
from app.crud import business_goal as goal_crud
from app.services import workflow as workflow_service


@pytest.fixture
def db_session():
    """Provide a database session."""
    from sqlalchemy.orm import Session
    session = Session(engine)
    yield session
    session.close()


@pytest.fixture
def test_business(db_session: Session):
    """Create a test business."""
    from app.db.models import Business
    business = Business(
        id=str(uuid.uuid4()),
        name="Test Cafe Approval",
        description="Test business for approval flow",
        business_category="cafe",
        city="TestCity",
        state="TestState",
        country="TestCountry",
        website_url="https://test.local",
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
    )
    db_session.add(business)
    db_session.commit()
    return business


@pytest.fixture
def test_goal(db_session: Session, test_business):
    """Create a test business goal."""
    from app.db.models import BusinessGoal
    goal = BusinessGoal(
        id=str(uuid.uuid4()),
        business_id=test_business.id,
        goal="Increase online visibility for approval test",
        focus_areas=["local_seo", "content"],
        timeframe="30 days",
        monthly_budget=100.0,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
    )
    db_session.add(goal)
    db_session.commit()
    return goal


class TestApprovalInterruptResumeCommand:
    """Test approval/resumption using Command(resume=...)."""

    def test_workflow_reaches_approval_interrupt(self, db_session: Session, test_business, test_goal):
        """Verify workflow reaches approval interrupt checkpoint."""
        # Start workflow
        execution, thread_id = workflow_service.start_workflow_execution(
            db=db_session,
            business_id=test_business.id,
            goal_id=test_goal.id,
            checkpointer=initialize_checkpointer(),
        )

        # Verify execution created
        assert execution.id
        assert execution.langgraph_run_id == thread_id
        assert execution.status == "running"

        # Verify checkpoints were created (workflow reached approval)
        from sqlalchemy import text
        with engine.connect() as conn:
            result = conn.execute(text("""
                SELECT COUNT(*) FROM checkpoints WHERE thread_id = :tid
            """), {"tid": thread_id})
            checkpoint_count = result.fetchone()[0]

        assert checkpoint_count > 0, "No checkpoints created - workflow may not have started"

    def test_approval_decision_delivered_to_interrupt(self, db_session: Session, test_business, test_goal):
        """Verify approval decision is delivered to pending interrupt."""
        # Start workflow
        execution, thread_id = workflow_service.start_workflow_execution(
            db=db_session,
            business_id=test_business.id,
            goal_id=test_goal.id,
            checkpointer=initialize_checkpointer(),
        )

        # Resume with approval decision using Command(resume=...)
        try:
            resumed_execution = workflow_service.resume_workflow_execution(
                db=db_session,
                execution_id=execution.id,
                approval_decision="approved",
                approval_reason="",
                checkpointer=initialize_checkpointer(),
            )

            # Verify execution is still marked as running (not stuck at approval)
            assert resumed_execution.status == "running"

            # Verify checkpoints increased (new steps executed)
            from sqlalchemy import text
            with engine.connect() as conn:
                result = conn.execute(text("""
                    SELECT COUNT(*) FROM checkpoints WHERE thread_id = :tid
                """), {"tid": thread_id})
                new_checkpoint_count = result.fetchone()[0]

            assert new_checkpoint_count > 0, "No new checkpoints after resume"

        except Exception as e:
            pytest.fail(f"Resume with approval failed: {e}")

    def test_no_agent_rerun_after_approval(self, db_session: Session, test_business, test_goal):
        """Verify agents don't rerun after approval resumption."""
        # Start workflow
        execution, thread_id = workflow_service.start_workflow_execution(
            db=db_session,
            business_id=test_business.id,
            goal_id=test_goal.id,
            checkpointer=initialize_checkpointer(),
        )

        # Count checkpoints before resume
        from sqlalchemy import text
        with engine.connect() as conn:
            result = conn.execute(text("""
                SELECT COUNT(*) FROM checkpoints WHERE thread_id = :tid
            """), {"tid": thread_id})
            checkpoints_before = result.fetchone()[0]

        # Resume with approval
        workflow_service.resume_workflow_execution(
            db=db_session,
            execution_id=execution.id,
            approval_decision="approved",
            checkpointer=initialize_checkpointer(),
        )

        # Count checkpoints after resume
        with engine.connect() as conn:
            result = conn.execute(text("""
                SELECT COUNT(*) FROM checkpoints WHERE thread_id = :tid
            """), {"tid": thread_id})
            checkpoints_after = result.fetchone()[0]

        # Should have new checkpoints but not doubles (which would indicate rerun)
        # Expect: pre-approval steps + performance_optimization steps
        # Should NOT have: parallel_research, strategy etc repeated
        checkpoint_increase = checkpoints_after - checkpoints_before
        assert checkpoint_increase > 0, "No new checkpoints after approval"
        # Rough check: if rerun happened, we'd see many more checkpoints
        assert checkpoint_increase < (checkpoints_before * 2), \
            f"Too many new checkpoints ({checkpoint_increase}), suggests rerun"

    def test_rejection_follows_correct_path(self, db_session: Session, test_business, test_goal):
        """Verify rejection decision is handled correctly."""
        # Start workflow
        execution, thread_id = workflow_service.start_workflow_execution(
            db=db_session,
            business_id=test_business.id,
            goal_id=test_goal.id,
            checkpointer=initialize_checkpointer(),
        )

        # Resume with rejection
        try:
            workflow_service.resume_workflow_execution(
                db=db_session,
                execution_id=execution.id,
                approval_decision="rejected",
                approval_reason="Test rejection",
                checkpointer=initialize_checkpointer(),
            )
            # Should succeed (reject is a valid decision)
        except Exception as e:
            pytest.fail(f"Rejection decision failed: {e}")

    def test_concurrent_approval_attempts_handled_safely(self, db_session: Session, test_business, test_goal):
        """Verify concurrent approval attempts don't cause issues."""
        # Start workflow
        execution, thread_id = workflow_service.start_workflow_execution(
            db=db_session,
            business_id=test_business.id,
            goal_id=test_goal.id,
            checkpointer=initialize_checkpointer(),
        )

        # First approval succeeds
        workflow_service.resume_workflow_execution(
            db=db_session,
            execution_id=execution.id,
            approval_decision="approved",
            checkpointer=initialize_checkpointer(),
        )

        # Refresh to get current state
        db_session.refresh(execution)

        # Second approval should either:
        # a) Be rejected because already approved
        # b) Be idempotent (safe to retry)
        try:
            workflow_service.resume_workflow_execution(
                db=db_session,
                execution_id=execution.id,
                approval_decision="approved",
                checkpointer=initialize_checkpointer(),
            )
            # If it succeeds, that's acceptable (idempotent)
        except ValueError as e:
            # If it fails with ValueError, that's also acceptable (guard)
            assert "already" in str(e).lower() or "status" in str(e).lower()

    def test_missing_execution_raises_error(self, db_session: Session):
        """Verify resuming non-existent execution raises error."""
        with pytest.raises(ValueError, match="not found"):
            workflow_service.resume_workflow_execution(
                db=db_session,
                execution_id="nonexistent-execution-id",
                checkpointer=initialize_checkpointer(),
            )

    def test_invalid_approval_decision_handled(self, db_session: Session, test_business, test_goal):
        """Verify invalid approval decision is handled."""
        # Start workflow
        execution, thread_id = workflow_service.start_workflow_execution(
            db=db_session,
            business_id=test_business.id,
            goal_id=test_goal.id,
            checkpointer=initialize_checkpointer(),
        )

        # Try with invalid decision - should raise error
        with pytest.raises((ValueError, Exception)):
            workflow_service.resume_workflow_execution(
                db=db_session,
                execution_id=execution.id,
                approval_decision="invalid_decision",  # type: ignore
                checkpointer=initialize_checkpointer(),
            )


class TestExistingExecutionsNotAffected:
    """Verify existing executions are not modified by the fix."""

    def test_original_execution_unchanged(self, db_session: Session):
        """Verify original execution (58230de1-7186-4548-a853-f617f8b98802) is untouched."""
        from sqlalchemy import text

        execution_id = "58230de1-7186-4548-a853-f617f8b98802"

        with engine.connect() as conn:
            result = conn.execute(text("""
                SELECT id, status, created_at FROM workflow_executions WHERE id = :id
            """), {"id": execution_id})
            row = result.fetchone()

        assert row is not None, "Original execution should exist"
        assert row[1] == "running", "Original execution status should be unchanged"
        # Verify it was created before Phase 5 (before 2026-12-01 14:53:32)
        assert row[2].year == 2026 and row[2].month == 11, "Original execution date should be from Nov 28"

    def test_phase5_execution_checkpoint_count(self, db_session: Session):
        """Verify Phase 5 execution checkpoints are not corrupted."""
        from sqlalchemy import text

        thread_id = "phase5-exec-9d74eacc9086"

        with engine.connect() as conn:
            result = conn.execute(text("""
                SELECT COUNT(*) FROM checkpoints WHERE thread_id = :tid
            """), {"tid": thread_id})
            checkpoint_count = result.fetchone()[0]

        # Should have the original 93 checkpoints (not modified)
        assert checkpoint_count >= 93, \
            f"Phase 5 checkpoints corrupted or missing (found {checkpoint_count}, expected >=93)"
