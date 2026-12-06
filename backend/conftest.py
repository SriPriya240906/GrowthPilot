"""
Pytest configuration and fixtures for GrowthPilot AI tests.
"""

import os
import sys
from pathlib import Path

# Add backend app to path
backend_path = Path(__file__).parent
sys.path.insert(0, str(backend_path))

# Set test environment
os.environ["ENVIRONMENT"] = "testing"
os.environ["DEBUG"] = "true"

# Set up minimal required environment variables if not present
if "CLERK_ISSUER" not in os.environ:
    os.environ["CLERK_ISSUER"] = "https://test.clerk.example.com"
if "CLERK_JWKS_URL" not in os.environ:
    os.environ["CLERK_JWKS_URL"] = "https://test.clerk.example.com/.well-known/jwks.json"


import pytest


@pytest.fixture
def mock_checkpointer():
    """Return a mock checkpointer for testing without PostgreSQL."""
    from unittest.mock import MagicMock
    return MagicMock()
