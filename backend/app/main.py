
from contextlib import asynccontextmanager
from collections.abc import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.api.v1.router import api_router
from app.agents.checkpointer import (
    initialize_checkpointer,
    get_checkpointer,
    close_checkpointer,
)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Manage application startup and shutdown resources."""

    # Initialize PostgreSQL-backed LangGraph checkpoint storage.
    initialize_checkpointer()
    app.state.langgraph_checkpointer = get_checkpointer()

    print("LangGraph PostgreSQL checkpointer initialized.")

    try:
        yield
    finally:
        close_checkpointer()
        print("LangGraph PostgreSQL checkpointer closed.")


# Initialize the FastAPI application.
app = FastAPI(
    title=settings.app_name,
    description=(
        "Autonomous Multi-Agent Digital Growth Firm "
        "for Small Businesses"
    ),
    version=settings.app_version,
    debug=settings.debug,
    lifespan=lifespan,
)

# Configure frontend communication.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.frontend_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register the versioned API.
app.include_router(
    api_router,
    prefix=settings.api_v1_prefix,
)


# Root endpoint.
@app.get("/", tags=["System"])
async def root():
    return {
        "message": f"{settings.app_name} Backend is running!",
        "status": "healthy",
        "version": settings.app_version,
    }


# General health check.
@app.get("/api/health", tags=["System"])
async def health_check():
    return {
        "status": "healthy",
        "service": settings.app_name,
        "version": settings.app_version,
    }
