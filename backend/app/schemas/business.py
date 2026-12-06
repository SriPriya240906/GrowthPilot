from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, HttpUrl


class BusinessCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str | None = None
    business_category: str | None = Field(default=None, max_length=100)
    business_type: str | None = Field(default=None, max_length=100)

    address_line1: str | None = Field(default=None, max_length=255)
    address_line2: str | None = Field(default=None, max_length=255)
    city: str | None = Field(default=None, max_length=100)
    state: str | None = Field(default=None, max_length=100)
    postal_code: str | None = Field(default=None, max_length=20)
    country: str | None = Field(default=None, max_length=100)
    timezone: str | None = Field(default=None, max_length=64)

    website_url: HttpUrl | None = None
    social_profiles: dict[str, str] = Field(default_factory=dict)

    products_services: list[dict] = Field(default_factory=list)
    target_audience: dict = Field(default_factory=dict)
    unique_selling_points: list[str] = Field(default_factory=list)
    competitor_names: list[str] = Field(default_factory=list)

    preferred_language: str | None = Field(default=None, max_length=50)
    brand_voice: str | None = Field(default=None, max_length=100)


class BusinessUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    business_category: str | None = Field(default=None, max_length=100)
    business_type: str | None = Field(default=None, max_length=100)

    address_line1: str | None = Field(default=None, max_length=255)
    address_line2: str | None = Field(default=None, max_length=255)
    city: str | None = Field(default=None, max_length=100)
    state: str | None = Field(default=None, max_length=100)
    postal_code: str | None = Field(default=None, max_length=20)
    country: str | None = Field(default=None, max_length=100)
    timezone: str | None = Field(default=None, max_length=64)

    website_url: HttpUrl | None = None
    social_profiles: dict[str, str] | None = None

    products_services: list[dict] | None = None
    target_audience: dict | None = None
    unique_selling_points: list[str] | None = None
    competitor_names: list[str] | None = None

    preferred_language: str | None = Field(default=None, max_length=50)
    brand_voice: str | None = Field(default=None, max_length=100)
    is_active: bool | None = None


class BusinessResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    description: str | None
    business_category: str | None
    business_type: str | None

    address_line1: str | None
    address_line2: str | None
    city: str | None
    state: str | None
    postal_code: str | None
    country: str | None
    timezone: str | None

    website_url: str | None
    social_profiles: dict
    products_services: list
    target_audience: dict
    unique_selling_points: list[str]
    competitor_names: list[str]

    preferred_language: str | None
    brand_voice: str | None
    is_active: bool

    created_at: datetime
    updated_at: datetime
