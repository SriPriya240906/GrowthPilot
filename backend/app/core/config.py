from functools import lru_cache
from typing import Literal
import json

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "GrowthPilot AI"
    app_version: str = "1.0.0"
    environment: Literal["development", "testing", "production"] = "development"
    debug: bool = True
    api_v1_prefix: str = "/api/v1"

    # Raw env var as string (can be comma-separated or JSON)
    frontend_origins_raw: str = Field(
        default="",
        alias="frontend_origins",
        validation_alias="frontend_origins",
    )

    @field_validator("frontend_origins_raw", mode="before")
    @classmethod
    def _validate_origins_raw(cls, v):
        """Accept frontend_origins env var as string or list."""
        if isinstance(v, str):
            return v
        if isinstance(v, list):
            # Already parsed as list (from JSON), convert back to string
            return ",".join(str(x) for x in v)
        return ""

    @property
    def frontend_origins(self) -> list[str]:
        """
        Parse frontend_origins_raw into a list of valid URLs.
        
        Supports multiple formats:
        - JSON array in .env: FRONTEND_ORIGINS=["https://app.vercel.app"]
        - Comma-separated in env var: FRONTEND_ORIGINS=https://app.vercel.app,https://staging.vercel.app
        - Single origin: FRONTEND_ORIGINS=https://app.vercel.app
        
        Returns list of origins with whitespace trimmed.
        Empty/unset returns default localhost origins.
        """
        raw = self.frontend_origins_raw
        
        if not raw or not raw.strip():
            return [
                "http://localhost:8080",
                "http://127.0.0.1:8080",
            ]
        
        # Try to parse as JSON first (from .env file)
        try:
            if raw.strip().startswith("["):
                parsed = json.loads(raw)
                if isinstance(parsed, list):
                    origins = [str(o).strip() for o in parsed if str(o).strip()]
                    return origins if origins else self._default_origins()
        except (json.JSONDecodeError, ValueError):
            pass
        
        # Fall back to comma-separated parsing
        origins = [
            origin.strip()
            for origin in raw.split(",")
            if origin.strip()
        ]
        
        return origins if origins else self._default_origins()

    @staticmethod
    def _default_origins() -> list[str]:
        """Return default localhost origins."""
        return [
            "http://localhost:8080",
            "http://127.0.0.1:8080",
        ]

    # Clerk authentication
    clerk_issuer: str
    clerk_jwks_url: str

    # LLM configuration
    llm_provider: Literal["ollama", "openai"] = "ollama"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "qwen3:4b"
    ollama_temperature: float = Field(default=0.0, ge=0.0, le=2.0)
    ollama_num_predict: int = Field(default=2048, ge=1, le=8192)
    ollama_timeout_seconds: float = Field(default=90.0, ge=5.0, le=600.0)

    openai_api_key: SecretStr | None = None
    openai_model: str = "gpt-4o-mini"

    # Research provider
    olostep_api_key: SecretStr | None = None

    # Database
    database_url: SecretStr | None = None

    log_level: str = "INFO"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
