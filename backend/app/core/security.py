from functools import lru_cache
from typing import Any

import jwt
from jwt import PyJWKClient, PyJWKClientError
from fastapi import HTTPException, status

from app.core.config import settings


@lru_cache(maxsize=1)
def get_jwks_client() -> PyJWKClient:
    """Create a cached Clerk JWKS client."""
    return PyJWKClient(
        settings.clerk_jwks_url,
        cache_keys=True,
        lifespan=3600,
        timeout=10,
    )


def verify_clerk_token(token: str) -> dict[str, Any]:
    """Verify a Clerk JWT and return its trusted claims."""
    try:
        signing_key = get_jwks_client().get_signing_key_from_jwt(token)

        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            issuer=settings.clerk_issuer,
            options={
                "verify_aud": False,
                "require": ["exp", "iat", "sub", "iss"],
            },
            leeway=5,
        )

        subject = claims.get("sub")
        if not isinstance(subject, str) or not subject.strip():
            raise jwt.InvalidTokenError("Missing subject claim")

        return claims

    except (jwt.InvalidTokenError, PyJWKClientError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from None
