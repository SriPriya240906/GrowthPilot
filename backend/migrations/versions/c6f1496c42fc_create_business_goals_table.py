
"""create business goals table

Revision ID: c6f1496c42fc
Revises: 88c7da6f3c1a
Create Date: 2026-11-23 15:14:45.101151
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "c6f1496c42fc"
down_revision: Union[str, Sequence[str], None] = "88c7da6f3c1a"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create the business goals table."""

    op.create_table(
        "business_goals",
        sa.Column("business_id", sa.Uuid(), nullable=False),
        sa.Column("goal", sa.String(length=140), nullable=False),
        sa.Column(
            "focus_areas",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column("timeframe", sa.String(length=20), nullable=False),
        sa.Column(
            "monthly_budget",
            sa.Numeric(precision=12, scale=2),
            nullable=True,
        ),
        sa.Column(
            "currency",
            sa.String(length=3),
            server_default=sa.text("'USD'"),
            nullable=False,
        ),
        sa.Column(
            "notes",
            sa.String(length=500),
            server_default=sa.text("''"),
            nullable=False,
        ),
        sa.Column(
            "status",
            sa.String(length=20),
            server_default=sa.text("'planning'"),
            nullable=False,
        ),
        sa.Column(
            "started_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
        sa.Column(
            "completed_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
        sa.Column(
            "success_criteria",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.Column(
            "current_progress",
            sa.Integer(),
            server_default=sa.text("0"),
            nullable=False,
        ),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "status IN ('planning', 'active', 'paused', 'completed', 'cancelled')",
            name=op.f("ck_business_goals_valid_status"),
        ),
        sa.CheckConstraint(
            "timeframe IN ('30 days', '60 days', '90 days', '6 months')",
            name=op.f("ck_business_goals_valid_timeframe"),
        ),
        sa.CheckConstraint(
            "char_length(goal) BETWEEN 10 AND 140",
            name=op.f("ck_business_goals_goal_length"),
        ),
        sa.CheckConstraint(
            "current_progress BETWEEN 0 AND 100",
            name=op.f("ck_business_goals_valid_current_progress"),
        ),
        sa.CheckConstraint(
            "monthly_budget IS NULL OR monthly_budget >= 0",
            name=op.f("ck_business_goals_nonnegative_monthly_budget"),
        ),
        sa.ForeignKeyConstraint(
            ["business_id"],
            ["businesses.id"],
            name=op.f("fk_business_goals_business_id_businesses"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint(
            "id",
            name=op.f("pk_business_goals"),
        ),
    )

    op.create_index(
        "ix_business_goals_business_id",
        "business_goals",
        ["business_id"],
        unique=False,
    )

    op.create_index(
        "ix_business_goals_created_at",
        "business_goals",
        ["created_at"],
        unique=False,
    )

    op.create_index(
        "ix_business_goals_status",
        "business_goals",
        ["status"],
        unique=False,
    )


def downgrade() -> None:
    """Remove the business goals table."""

    op.drop_index(
        "ix_business_goals_status",
        table_name="business_goals",
    )

    op.drop_index(
        "ix_business_goals_created_at",
        table_name="business_goals",
    )

    op.drop_index(
        "ix_business_goals_business_id",
        table_name="business_goals",
    )

    op.drop_table("business_goals")
