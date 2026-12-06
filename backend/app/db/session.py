from collections.abc import Generator
from fastapi import HTTPException, status
from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings


def create_database_engine() -> Engine | None:
    """
    Create the SQLAlchemy engine when a database URL is configured.

    The application can start without PostgreSQL configured.
    Actual database operations require DATABASE_URL.
    """
    if settings.database_url is None:
        return None

    database_url = settings.database_url.get_secret_value()

    return create_engine(
        database_url,
        pool_pre_ping=True,
        pool_recycle=1800,
    )


# Shared engine for the application
engine = create_database_engine()


# Centralized session factory
SessionLocal = (
    sessionmaker(
        bind=engine,
        class_=Session,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
    )
    if engine is not None
    else None
)


def get_db() -> Generator[Session, None, None]:
    """
    FastAPI dependency that provides a database session.

    Each request gets its own session, which is closed afterward.
    """
    if SessionLocal is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database is not configured. Set DATABASE_URL.",
        )

    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()
