
from contextlib import ExitStack
from typing import Optional

from langgraph.checkpoint.postgres import PostgresSaver

from app.core.config import settings


_checkpointer: Optional[PostgresSaver] = None
_exit_stack: Optional[ExitStack] = None


def initialize_checkpointer() -> PostgresSaver:
    """Initialize PostgreSQL-backed LangGraph checkpoint storage."""
    global _checkpointer, _exit_stack

    if _checkpointer is not None:
        return _checkpointer

    database_url = settings.database_url

    if hasattr(database_url, "get_secret_value"):
        database_url = database_url.get_secret_value()

    if not database_url:
        raise RuntimeError("DATABASE_URL is not configured.")

    # Convert SQLAlchemy's psycopg driver URL to a psycopg-compatible URL.
    if database_url.startswith("postgresql+psycopg://"):
        database_url = database_url.replace(
            "postgresql+psycopg://",
            "postgresql://",
            1,
        )

    stack = ExitStack()

    try:
        checkpointer = stack.enter_context(
            PostgresSaver.from_conn_string(database_url)
        )

        # Create LangGraph checkpoint tables if they don't exist.
        checkpointer.setup()

        _exit_stack = stack
        _checkpointer = checkpointer

        return checkpointer

    except Exception:
        stack.close()
        raise


def get_checkpointer() -> PostgresSaver:
    """Return the initialized checkpointer."""
    if _checkpointer is None:
        raise RuntimeError(
            "Checkpointer is not initialized. "
            "Call initialize_checkpointer() first."
        )

    return _checkpointer


def close_checkpointer() -> None:
    """Close the PostgreSQL checkpoint connection."""
    global _checkpointer, _exit_stack

    if _exit_stack is not None:
        _exit_stack.close()

    _exit_stack = None
    _checkpointer = None
