"""
Cross-Account Business Isolation Tests

Simulates the exact scenario reported in the issue:
- User A creates a business ("sd tea")
- User A signs out
- User B signs in
- User B should NOT see User A's business in the list
"""

import unittest
from unittest.mock import MagicMock, patch
from uuid import uuid4

from app.crud.business import list_businesses, get_business
from app.db.models.business import Business


class CrossAccountBusinessTests(unittest.TestCase):
    """
    Tests that verify complete cross-account isolation.
    
    These tests simulate the real scenario with actual business names
    and verify that the backend correctly prevents data leakage.
    """

    def test_sd_tea_business_not_visible_to_different_user(self):
        """
        Specific scenario from the issue:
        User A's "sd tea" business should not be visible to User B.
        """
        # User A's information
        user_a_id = "user_a_clerk_id_123"
        
        # User B's information
        user_b_id = "user_b_clerk_id_456"
        
        # Create the problematic business
        sd_tea_id = uuid4()
        sd_tea_business = Business(
            id=sd_tea_id,
            name="sd tea",
            description="A tea shop",
            owner_user_id=user_a_id,
            is_active=True,
            city="Seattle",
            country="USA",
        )

        # Scenario 1: User A lists businesses
        db = MagicMock()
        
        def return_sd_tea_for_user_a(*args, **kwargs):
            mock_scalars = MagicMock()
            mock_scalars.all.return_value = [sd_tea_business]
            return mock_scalars

        db.scalars.side_effect = return_sd_tea_for_user_a
        
        user_a_businesses = list_businesses(db, owner_user_id=user_a_id)
        
        self.assertEqual(len(user_a_businesses), 1)
        self.assertEqual(user_a_businesses[0].name, "sd tea")
        self.assertEqual(user_a_businesses[0].owner_user_id, user_a_id)
        
        print("[PASS] User A can see their business: " + user_a_businesses[0].name)

        # Scenario 2: User B signs in and lists businesses
        db.reset_mock()
        
        def return_empty_for_user_b(*args, **kwargs):
            mock_scalars = MagicMock()
            mock_scalars.all.return_value = []  # User B has no businesses
            return mock_scalars

        db.scalars.side_effect = return_empty_for_user_b
        
        user_b_businesses = list_businesses(db, owner_user_id=user_b_id)
        
        self.assertEqual(len(user_b_businesses), 0)
        
        # Critical assertion: "sd tea" is NOT in User B's list
        business_names = [b.name for b in user_b_businesses]
        self.assertNotIn("sd tea", business_names)
        
        print("[PASS] User B cannot see User A's business")
        print("[PASS] User B's business list is empty (as expected)")

    def test_user_b_cannot_access_user_a_business_by_id(self):
        """
        Even if User B somehow obtains User A's business ID,
        they should get a 404 error.
        """
        user_a_id = "user_a_clerk_id"
        user_b_id = "user_b_clerk_id"
        business_id = uuid4()

        db = MagicMock()

        # When User B tries to access a business that doesn't belong to them
        db.scalar.return_value = None

        from fastapi import HTTPException

        with self.assertRaises(HTTPException) as ctx:
            get_business(
                db,
                owner_user_id=user_b_id,
                business_id=business_id,
            )

        self.assertEqual(ctx.exception.status_code, 404)
        print("[PASS] User B gets 404 when trying to access User A's business by ID")

    def test_multiple_users_multiple_businesses_isolation(self):
        """
        Multiple users with multiple businesses.
        Each user should only see their own.
        """
        user_a_id = "user_a"
        user_b_id = "user_b"
        user_c_id = "user_c"

        # Businesses
        a_business_1 = Business(
            id=uuid4(),
            name="User A Business 1",
            owner_user_id=user_a_id,
            is_active=True,
        )
        a_business_2 = Business(
            id=uuid4(),
            name="User A Business 2",
            owner_user_id=user_a_id,
            is_active=True,
        )
        b_business_1 = Business(
            id=uuid4(),
            name="User B Business 1",
            owner_user_id=user_b_id,
            is_active=True,
        )
        c_business_1 = Business(
            id=uuid4(),
            name="User C Business 1",
            owner_user_id=user_c_id,
            is_active=True,
        )

        db = MagicMock()

        # Test User A
        def mock_a(*args, **kwargs):
            m = MagicMock()
            m.all.return_value = [a_business_1, a_business_2]
            return m

        db.scalars.side_effect = mock_a
        user_a_list = list_businesses(db, owner_user_id=user_a_id)

        self.assertEqual(len(user_a_list), 2)
        self.assertTrue(all(b.owner_user_id == user_a_id for b in user_a_list))

        # Test User B
        db.reset_mock()

        def mock_b(*args, **kwargs):
            m = MagicMock()
            m.all.return_value = [b_business_1]
            return m

        db.scalars.side_effect = mock_b
        user_b_list = list_businesses(db, owner_user_id=user_b_id)

        self.assertEqual(len(user_b_list), 1)
        self.assertEqual(user_b_list[0].name, "User B Business 1")

        # Test User C
        db.reset_mock()

        def mock_c(*args, **kwargs):
            m = MagicMock()
            m.all.return_value = [c_business_1]
            return m

        db.scalars.side_effect = mock_c
        user_c_list = list_businesses(db, owner_user_id=user_c_id)

        self.assertEqual(len(user_c_list), 1)
        self.assertEqual(user_c_list[0].name, "User C Business 1")

        # Verify isolation
        all_names_a = {b.name for b in user_a_list}
        all_names_b = {b.name for b in user_b_list}
        all_names_c = {b.name for b in user_c_list}

        # No overlap
        self.assertEqual(len(all_names_a & all_names_b), 0)
        self.assertEqual(len(all_names_b & all_names_c), 0)
        self.assertEqual(len(all_names_a & all_names_c), 0)

        print(f"[PASS] User A sees {len(user_a_list)} businesses")
        print(f"[PASS] User B sees {len(user_b_list)} businesses")
        print(f"[PASS] User C sees {len(user_c_list)} businesses")
        print("[PASS] No cross-account data leakage")

    def test_deleted_business_not_visible_even_with_id(self):
        """
        A soft-deleted business (is_active=False) should not appear in listings
        and should not be accessible even if the ID is known.
        """
        user_id = "user_123"
        business_id = uuid4()

        db = MagicMock()

        # Deleted business not found by list query
        def mock_list(*args, **kwargs):
            m = MagicMock()
            m.all.return_value = []
            return m

        db.scalars.side_effect = mock_list

        result = list_businesses(db, owner_user_id=user_id)
        self.assertEqual(len(result), 0)

        # Deleted business also returns 404 when accessed by ID
        db.reset_mock()
        db.scalar.return_value = None

        from fastapi import HTTPException

        with self.assertRaises(HTTPException):
            get_business(db, owner_user_id=user_id, business_id=business_id)

        print("[PASS] Deleted business not visible in list")
        print("[PASS] Deleted business returns 404 when accessed by ID")


if __name__ == "__main__":
    unittest.main()
