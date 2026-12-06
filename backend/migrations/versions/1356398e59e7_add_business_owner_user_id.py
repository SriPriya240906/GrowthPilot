
"""add business owner user id

Revision ID: 1356398e59e7
Revises: c6f1496c42fc
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "1356398e59e7"
down_revision: Union[str, Sequence[str], None] = "c6f1496c42fc"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add authenticated business ownership."""
    op.add_column(
        "businesses",
        sa.Column("owner_user_id", sa.String(length=255), nullable=False),
    )

    op.create_index(
        "ix_businesses_owner_user_id",
        "businesses",
        ["owner_user_id"],
        unique=False,
    )


def downgrade() -> None:
    """Remove authenticated business ownership."""
    op.drop_index(
        "ix_businesses_owner_user_id",
        table_name="businesses",
    )

    op.drop_column("businesses", "owner_user_id")
