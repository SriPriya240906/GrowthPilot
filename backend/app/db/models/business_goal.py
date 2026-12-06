

from datetime import datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class BusinessGoal(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """
    A growth objective submitted for a business.

    Goals are the starting point for Orchestrator planning,
    agent delegation, execution and continuous optimization.
    """

    __tablename__ = "business_goals"

    __table_args__ = (
        CheckConstraint(
            "char_length(goal) BETWEEN 10 AND 140",
            name="goal_length",
        ),
        CheckConstraint(
            "monthly_budget IS NULL OR monthly_budget >= 0",
            name="nonnegative_monthly_budget",
        ),
        CheckConstraint(
            "timeframe IN ('30 days', '60 days', '90 days', '6 months')",
            name="valid_timeframe",
        ),
        CheckConstraint(
            "status IN ('planning', 'active', 'paused', 'completed', 'cancelled')",
            name="valid_status",
        ),
        CheckConstraint(
            "current_progress BETWEEN 0 AND 100",
            name="valid_current_progress",
        ),
        Index("ix_business_goals_business_id", "business_id"),
        Index("ix_business_goals_status", "status"),
        Index("ix_business_goals_created_at", "created_at"),
    )

    business_id: Mapped[UUID] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False,
    )

    goal: Mapped[str] = mapped_column(String(140), nullable=False)

    focus_areas: Mapped[list[str]] = mapped_column(
        JSONB,
        nullable=False,
        default=list,
        server_default=text("'[]'::jsonb"),
    )

    timeframe: Mapped[str] = mapped_column(String(20), nullable=False)

    monthly_budget: Mapped[Decimal | None] = mapped_column(
        Numeric(12, 2),
        nullable=True,
    )

    currency: Mapped[str] = mapped_column(
        String(3),
        nullable=False,
        default="USD",
        server_default=text("'USD'"),
    )

    notes: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
        default="",
        server_default=text("''"),
    )

    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="planning",
        server_default=text("'planning'"),
    )

    started_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    success_criteria: Mapped[dict[str, Any]] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
        server_default=text("'{}'::jsonb"),
    )

    current_progress: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    def __repr__(self) -> str:
        return (
            f"<BusinessGoal(id={self.id}, "
            f"goal={self.goal!r}, status={self.status!r})>"
        )
