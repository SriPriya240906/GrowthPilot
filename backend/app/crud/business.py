from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import Business, BusinessGoal
from app.schemas.business import BusinessCreate, BusinessUpdate
from app.schemas.business_goal import BusinessGoalCreate, BusinessGoalUpdate


def _not_found() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Resource not found.",
    )


def _business_values(data: BusinessCreate | BusinessUpdate, **kwargs) -> dict:
    values = data.model_dump(**kwargs)

    website_url = values.get("website_url")
    if website_url is not None:
        values["website_url"] = str(website_url)

    return values


# ---------------------------------------------------------------------------
# Business operations
# ---------------------------------------------------------------------------

def create_business(
    db: Session,
    owner_user_id: str,
    data: BusinessCreate,
) -> Business:
    business = Business(
        owner_user_id=owner_user_id,
        **_business_values(data),
    )
    db.add(business)
    db.commit()
    db.refresh(business)
    return business


def list_businesses(
    db: Session,
    owner_user_id: str,
) -> list[Business]:
    statement = (
        select(Business)
        .where(
            Business.owner_user_id == owner_user_id,
            Business.is_active.is_(True),
        )
        .order_by(Business.created_at.desc())
    )
    return list(db.scalars(statement).all())


def get_business(
    db: Session,
    owner_user_id: str,
    business_id: UUID,
) -> Business:
    statement = select(Business).where(
        Business.id == business_id,
        Business.owner_user_id == owner_user_id,
        Business.is_active.is_(True),
    )
    business = db.scalar(statement)

    if business is None:
        raise _not_found()

    return business


def update_business(
    db: Session,
    owner_user_id: str,
    business_id: UUID,
    data: BusinessUpdate,
) -> Business:
    business = get_business(db, owner_user_id, business_id)

    values = _business_values(data, exclude_unset=True)
    for field, value in values.items():
        setattr(business, field, value)

    db.commit()
    db.refresh(business)
    return business


def delete_business(
    db: Session,
    owner_user_id: str,
    business_id: UUID,
) -> None:
    business = get_business(db, owner_user_id, business_id)
    business.is_active = False
    db.commit()


# ---------------------------------------------------------------------------
# Business goal operations
# ---------------------------------------------------------------------------

def _get_owned_business(
    db: Session,
    owner_user_id: str,
    business_id: UUID,
) -> Business:
    return get_business(db, owner_user_id, business_id)


def create_business_goal(
    db: Session,
    owner_user_id: str,
    business_id: UUID,
    data: BusinessGoalCreate,
) -> BusinessGoal:
    _get_owned_business(db, owner_user_id, business_id)

    goal = BusinessGoal(
        business_id=business_id,
        **data.model_dump(),
    )
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return goal


def list_business_goals(
    db: Session,
    owner_user_id: str,
    business_id: UUID,
) -> list[BusinessGoal]:
    _get_owned_business(db, owner_user_id, business_id)

    statement = (
        select(BusinessGoal)
        .where(BusinessGoal.business_id == business_id)
        .order_by(BusinessGoal.created_at.desc())
    )
    return list(db.scalars(statement).all())


def get_business_goal(
    db: Session,
    owner_user_id: str,
    business_id: UUID,
    goal_id: UUID,
) -> BusinessGoal:
    _get_owned_business(db, owner_user_id, business_id)

    statement = select(BusinessGoal).where(
        BusinessGoal.id == goal_id,
        BusinessGoal.business_id == business_id,
    )
    goal = db.scalar(statement)

    if goal is None:
        raise _not_found()

    return goal


def update_business_goal(
    db: Session,
    owner_user_id: str,
    business_id: UUID,
    goal_id: UUID,
    data: BusinessGoalUpdate,
) -> BusinessGoal:
    goal = get_business_goal(db, owner_user_id, business_id, goal_id)

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(goal, field, value)

    db.commit()
    db.refresh(goal)
    return goal


def delete_business_goal(
    db: Session,
    owner_user_id: str,
    business_id: UUID,
    goal_id: UUID,
) -> None:
    goal = get_business_goal(db, owner_user_id, business_id, goal_id)
    db.delete(goal)
    db.commit()
