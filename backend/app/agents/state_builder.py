
from app.agents.state import GrowthPilotState
from app.db.models import Business, BusinessGoal


def build_initial_state(
    business: Business,
    goal: BusinessGoal,
) -> GrowthPilotState:
    """
    Convert database business and goal records into LangGraph state.

    This function does not query the database. The caller supplies
    already-loaded records after verifying business ownership.
    """

    if business.id != goal.business_id:
        raise ValueError(
            "The growth goal does not belong to the supplied business."
        )

    business_profile = {
        "id": str(business.id),
        "name": business.name,
        "description": business.description,
        "business_category": business.business_category,
        "business_type": business.business_type,
        "address_line1": business.address_line1,
        "address_line2": business.address_line2,
        "city": business.city,
        "state": business.state,
        "postal_code": business.postal_code,
        "country": business.country,
        "timezone": business.timezone,
        "website_url": business.website_url,
        "social_profiles": business.social_profiles or {},
        "products_services": business.products_services or [],
        "target_audience": business.target_audience or {},
        "unique_selling_points": business.unique_selling_points or [],
        "competitor_names": business.competitor_names or [],
        "preferred_language": business.preferred_language,
        "brand_voice": business.brand_voice,
    }

    business_goal = {
        "id": str(goal.id),
        "goal": goal.goal,
        "focus_areas": goal.focus_areas or [],
        "timeframe": goal.timeframe,
        "monthly_budget": (
            str(goal.monthly_budget)
            if goal.monthly_budget is not None
            else None
        ),
        "currency": goal.currency,
        "notes": goal.notes,
        "success_criteria": goal.success_criteria or {},
    }

    return {
        "business_id": str(business.id),
        "business_profile": business_profile,
        "business_goal": business_goal,
        "task_plan": [],
        "agent_results": {},
        "pending_tasks": [],
        "completed_tasks": [],
        "failed_tasks": [],
        "execution_history": [],
        "approval_status": "not_required",
        "next_action": "orchestrator",
        "errors": [],
    }
