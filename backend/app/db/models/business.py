from typing import Any

from sqlalchemy import Boolean, Index, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Business(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """A business workspace owned by an authenticated Clerk user."""

    __tablename__ = "businesses"

    __table_args__ = (
        Index("ix_businesses_name", "name"),
        Index("ix_businesses_city_country", "city", "country"),
        Index("ix_businesses_is_active", "is_active"),
        Index("ix_businesses_owner_user_id", "owner_user_id"),
    )

    # Ownership comes exclusively from the verified Clerk JWT.
    owner_user_id: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    # Business identity
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    business_category: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )
    business_type: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )

    # Physical location
    address_line1: Mapped[str | None] = mapped_column(
        String(255), nullable=True
    )
    address_line2: Mapped[str | None] = mapped_column(
        String(255), nullable=True
    )
    city: Mapped[str | None] = mapped_column(String(100), nullable=True)
    state: Mapped[str | None] = mapped_column(String(100), nullable=True)
    postal_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
    country: Mapped[str | None] = mapped_column(String(100), nullable=True)
    timezone: Mapped[str | None] = mapped_column(String(64), nullable=True)

    # Online presence
    website_url: Mapped[str | None] = mapped_column(
        String(2048), nullable=True
    )
    social_profiles: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict
    )

    # Business context shared with agents
    products_services: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, nullable=False, default=list
    )
    target_audience: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict
    )
    unique_selling_points: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, default=list
    )
    competitor_names: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, default=list
    )

    # Communication and brand preferences
    preferred_language: Mapped[str | None] = mapped_column(
        String(50), nullable=True
    )
    brand_voice: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )

    # Workspace availability
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default="true",
    )

    def __repr__(self) -> str:
        return (
            f"<Business(id={self.id}, "
            f"name={self.name!r}, "
            f"owner_user_id={self.owner_user_id!r})>"
        )
