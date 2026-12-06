from datetime import datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


Timeframe = Literal["30 days", "60 days", "90 days", "6 months"]
GoalStatus = Literal["planning", "active", "paused", "completed", "cancelled"]


class BusinessGoalCreate(BaseModel):
    goal: str = Field(min_length=10, max_length=140)
    focus_areas: list[str] = Field(default_factory=list)
    timeframe: Timeframe
    monthly_budget: Decimal | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )
    currency: str = Field(default="USD", min_length=3, max_length=3)
    notes: str = Field(default="", max_length=500)
    success_criteria: dict = Field(default_factory=dict)


class BusinessGoalUpdate(BaseModel):
    goal: str | None = Field(default=None, min_length=10, max_length=140)
    focus_areas: list[str] | None = None
    timeframe: Timeframe | None = None
    monthly_budget: Decimal | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    notes: str | None = Field(default=None, max_length=500)
    status: GoalStatus | None = None
    success_criteria: dict | None = None
    current_progress: int | None = Field(default=None, ge=0, le=100)


class BusinessGoalResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    business_id: UUID
    goal: str
    focus_areas: list[str]
    timeframe: Timeframe
    monthly_budget: Decimal | None
    currency: str
    notes: str
    status: GoalStatus
    success_criteria: dict
    current_progress: int
    started_at: datetime | None
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime