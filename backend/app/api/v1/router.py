from fastapi import APIRouter

from app.api.v1.endpoints.businesses import router as businesses_router
from app.api.v1.endpoints.workflows import router as workflows_router


api_router = APIRouter()


@api_router.get("/health", tags=["System"])
async def api_health():
    """Check the availability of the versioned API."""
    return {
        "status": "healthy",
        "service": "GrowthPilot AI API",
        "version": "v1",
    }


api_router.include_router(businesses_router)
api_router.include_router(workflows_router)
