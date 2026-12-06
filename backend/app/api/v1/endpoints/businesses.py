from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import CurrentUser
from app.crud import business as business_crud
from app.db.session import get_db
from app.schemas.business import (
    BusinessCreate,
    BusinessResponse,
    BusinessUpdate,
)
from app.schemas.business_goal import (
    BusinessGoalCreate,
    BusinessGoalResponse,
    BusinessGoalUpdate,
)


router = APIRouter(prefix="/businesses", tags=["Businesses"])

DbSession = Annotated[Session, Depends(get_db)]


# ---------------------------------------------------------------------------
# Business endpoints
# ---------------------------------------------------------------------------

@router.post(
    "",
    response_model=BusinessResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_business(
    data: BusinessCreate,
    current_user: CurrentUser,
    db: DbSession,
):
    return business_crud.create_business(
        db=db,
        owner_user_id=current_user["sub"],
        data=data,
    )


@router.get("", response_model=list[BusinessResponse])
def list_businesses(
    current_user: CurrentUser,
    db: DbSession,
):
    return business_crud.list_businesses(
        db=db,
        owner_user_id=current_user["sub"],
    )


@router.get("/{business_id}", response_model=BusinessResponse)
def get_business(
    business_id: UUID,
    current_user: CurrentUser,
    db: DbSession,
):
    return business_crud.get_business(
        db=db,
        owner_user_id=current_user["sub"],
        business_id=business_id,
    )


@router.patch("/{business_id}", response_model=BusinessResponse)
def update_business(
    business_id: UUID,
    data: BusinessUpdate,
    current_user: CurrentUser,
    db: DbSession,
):
    return business_crud.update_business(
        db=db,
        owner_user_id=current_user["sub"],
        business_id=business_id,
        data=data,
    )


@router.delete("/{business_id}")
def delete_business(
    business_id: UUID,
    current_user: CurrentUser,
    db: DbSession,
):
    business_crud.delete_business(
        db=db,
        owner_user_id=current_user["sub"],
        business_id=business_id,
    )
    return {"message": "Business deactivated successfully."}


# ---------------------------------------------------------------------------
# Business goal endpoints
# ---------------------------------------------------------------------------

@router.post(
    "/{business_id}/goals",
    response_model=BusinessGoalResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_business_goal(
    business_id: UUID,
    data: BusinessGoalCreate,
    current_user: CurrentUser,
    db: DbSession,
):
    return business_crud.create_business_goal(
        db=db,
        owner_user_id=current_user["sub"],
        business_id=business_id,
        data=data,
    )


@router.get(
    "/{business_id}/goals",
    response_model=list[BusinessGoalResponse],
)
def list_business_goals(
    business_id: UUID,
    current_user: CurrentUser,
    db: DbSession,
):
    return business_crud.list_business_goals(
        db=db,
        owner_user_id=current_user["sub"],
        business_id=business_id,
    )


@router.get(
    "/{business_id}/goals/{goal_id}",
    response_model=BusinessGoalResponse,
)
def get_business_goal(
    business_id: UUID,
    goal_id: UUID,
    current_user: CurrentUser,
    db: DbSession,
):
    return business_crud.get_business_goal(
        db=db,
        owner_user_id=current_user["sub"],
        business_id=business_id,
        goal_id=goal_id,
    )


@router.patch(
    "/{business_id}/goals/{goal_id}",
    response_model=BusinessGoalResponse,
)
def update_business_goal(
    business_id: UUID,
    goal_id: UUID,
    data: BusinessGoalUpdate,
    current_user: CurrentUser,
    db: DbSession,
):
    return business_crud.update_business_goal(
        db=db,
        owner_user_id=current_user["sub"],
        business_id=business_id,
        goal_id=goal_id,
        data=data,
    )


@router.delete("/{business_id}/goals/{goal_id}")
def delete_business_goal(
    business_id: UUID,
    goal_id: UUID,
    current_user: CurrentUser,
    db: DbSession,
):
    business_crud.delete_business_goal(
        db=db,
        owner_user_id=current_user["sub"],
        business_id=business_id,
        goal_id=goal_id,
    )
    return {"message": "Business goal deleted successfully."}
