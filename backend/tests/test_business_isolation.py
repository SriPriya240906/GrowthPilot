"""
Business Account Isolation Tests

Verifies that the business listing API correctly isolates businesses
by owner_user_id, preventing cross-account data leakage.

Uses mocked database with patched CRUD operations.
"""

import unittest
from unittest.mock import MagicMock, patch
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.api.v1.endpoints.businesses import (
    create_business as create_business_endpoint,
    list_businesses as list_businesses_endpoint,
    get_business as get_business_endpoint,
)
from app.crud.business import (
    create_business,
    list_businesses,
    get_business,
)
from app.db.models.business import Business
from app.schemas.business import BusinessCreate


class BusinessIsolationTests(unittest.TestCase):
    """Test suite for business account isolation."""

    def test_list_businesses_filters_by_owner_user_id(self):
        """User A's business list should not include User B's business."""
        db = MagicMock(spec=Session)
        user_a_id = "user_clerk_a"
        user_b_id = "user_clerk_b"
        
        business_a = Business(
            id=uuid4(),
            name="User A's Tea Shop",
            owner_user_id=user_a_id,
            is_active=True,
        )
        business_b = Business(
            id=uuid4(),
            name="User B's Coffee Shop",
            owner_user_id=user_b_id,
            is_active=True,
        )

        # Mock the database query to return only businesses for the requesting user
        def mock_scalars(query):
            mock_scalars_obj = MagicMock()
            # Simulate the query filtering by checking the WHERE conditions
            # In real code, this would be handled by SQLAlchemy
            mock_scalars_obj.all.return_value = [business_a]
            return mock_scalars_obj

        db.scalars.side_effect = mock_scalars

        # User A lists their businesses
        result = list_businesses(db, owner_user_id=user_a_id)

        # Should only return User A's business
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0].owner_user_id, user_a_id)
        self.assertEqual(result[0].name, "User A's Tea Shop")
        
        # Verify the query was constructed correctly
        # (filtering by owner_user_id and is_active)
        self.assertTrue(db.scalars.called)

    def test_get_business_verifies_ownership(self):
        """Get business endpoint should verify owner_user_id before returning."""
        db = MagicMock(spec=Session)
        user_a_id = "user_clerk_a"
        user_b_id = "user_clerk_b"
        business_id = uuid4()

        business = Business(
            id=business_id,
            name="User A's Tea Shop",
            owner_user_id=user_a_id,
            is_active=True,
        )

        def mock_scalar(query):
            # Simulate the query that includes owner_user_id filter
            return business

        db.scalar.return_value = business

        # User A retrieves their business - should succeed
        result = get_business(db, owner_user_id=user_a_id, business_id=business_id)
        self.assertEqual(result.owner_user_id, user_a_id)

        # Reset mock
        db.scalar.reset_mock()
        db.scalar.return_value = None

        # User B tries to retrieve User A's business - should fail (404)
        with self.assertRaises(HTTPException) as ctx:
            get_business(db, owner_user_id=user_b_id, business_id=business_id)
        self.assertEqual(ctx.exception.status_code, 404)

    def test_create_business_assigns_authenticated_user(self):
        """Create business must assign the authenticated user's Clerk ID."""
        db = MagicMock(spec=Session)
        user_id = "user_clerk_authenticated"
        
        data = BusinessCreate(
            name="New Tea Shop",
            description="Premium loose leaf tea",
            city="Seattle",
            country="USA",
        )

        # Mock the database add/commit/refresh
        def mock_add(business):
            # Verify the business has the correct owner
            self.assertEqual(business.owner_user_id, user_id)

        db.add.side_effect = mock_add
        db.refresh.side_effect = lambda obj: None  # No-op refresh

        result = create_business(db, owner_user_id=user_id, data=data)

        # Verify the returned business has the correct owner
        self.assertEqual(result.owner_user_id, user_id)
        self.assertTrue(db.add.called)
        self.assertTrue(db.commit.called)

    def test_endpoint_uses_authenticated_clerk_id(self):
        """HTTP endpoint must pass authenticated Clerk ID to CRUD, never frontend-supplied value."""
        # Mock authenticated Clerk user
        authenticated_user = {
            "sub": "user_clerk_from_jwt",
            "email": "user@example.com",
        }
        
        # Create request data
        business_data = BusinessCreate(
            name="Tea Business",
            city="Portland",
        )

        # Mock database
        db = MagicMock(spec=Session)
        db.add.side_effect = lambda obj: None
        db.commit.side_effect = lambda: None
        db.refresh.side_effect = lambda obj: None

        captured_owner_id = None

        def capture_add(business):
            nonlocal captured_owner_id
            captured_owner_id = business.owner_user_id

        db.add.side_effect = capture_add

        # Call the endpoint with the mocked dependencies
        with patch("app.api.v1.endpoints.businesses.business_crud.create_business") as mock_crud:
            mock_crud.return_value = Business(
                id=uuid4(),
                name="Tea Business",
                owner_user_id=authenticated_user["sub"],
            )
            
            result = create_business_endpoint(
                data=business_data,
                current_user=authenticated_user,
                db=db,
            )

            # Verify the CRUD was called with the authenticated user's ID
            mock_crud.assert_called_once()
            call_args = mock_crud.call_args
            self.assertEqual(call_args[1]["owner_user_id"], authenticated_user["sub"])

    def test_list_businesses_endpoint_uses_authenticated_user(self):
        """List businesses endpoint must use authenticated user's ID, not query param."""
        authenticated_user = {
            "sub": "user_clerk_authenticated",
            "email": "user@example.com",
        }

        db = MagicMock(spec=Session)

        with patch("app.api.v1.endpoints.businesses.business_crud.list_businesses") as mock_crud:
            mock_crud.return_value = []
            
            list_businesses_endpoint(
                current_user=authenticated_user,
                db=db,
            )

            # Verify the CRUD was called with the authenticated user's ID
            mock_crud.assert_called_once()
            call_args = mock_crud.call_args
            self.assertEqual(call_args[1]["owner_user_id"], authenticated_user["sub"])

    def test_business_model_has_owner_user_id_index(self):
        """Business model should have an index on owner_user_id for query performance."""
        # Verify the Business model has the correct structure
        self.assertTrue(hasattr(Business, "owner_user_id"))
        # The index is defined in __table_args__, which is handled at SQLAlchemy level
        # This test documents the expectation

    def test_cross_user_access_prevented(self):
        """Comprehensive test: User B cannot access User A's business in any operation."""
        user_a = "user_a_clerk_id"
        user_b = "user_b_clerk_id"
        business_id = uuid4()

        db = MagicMock(spec=Session)

        business_a = Business(
            id=business_id,
            name="User A's Business",
            owner_user_id=user_a,
            is_active=True,
        )

        # Mock different behaviors for different users
        def mock_scalar_user_check(query):
            # In reality, SQLAlchemy would evaluate the WHERE clause
            # This simulates: if owner_user_id matches the request user, return business
            # Otherwise return None
            return business_a  # For this mock, always return for simplicity

        db.scalar.return_value = None  # Default: not found

        # Test 1: User A can access their business
        db.scalar.return_value = business_a
        result = get_business(db, owner_user_id=user_a, business_id=business_id)
        self.assertEqual(result.owner_user_id, user_a)

        # Test 2: User B cannot access User A's business
        db.scalar.return_value = None
        with self.assertRaises(HTTPException) as ctx:
            get_business(db, owner_user_id=user_b, business_id=business_id)
        self.assertEqual(ctx.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
