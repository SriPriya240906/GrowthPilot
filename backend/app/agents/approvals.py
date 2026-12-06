from datetime import datetime, timezone
from typing import Any

from langgraph.types import interrupt

from app.agents.state import GrowthPilotState


def prepare_campaign_approval_node(
    state: GrowthPilotState,
) -> dict[str, Any]:
    """
    Prepare and persist the campaign proposal before pausing
    the workflow for human approval.
    """

    now = datetime.now(timezone.utc).isoformat()
    campaign_result = (
        state.get("agent_results", {}).get("campaign_execution", {})
    )

    if campaign_result.get("status") != "completed":
        return {
            "approval_status": "not_required",
            "next_action": "workflow_failed",
            "errors": [
                "Campaign approval cannot be requested because "
                "campaign preparation did not complete successfully."
            ],
            "execution_history": [{
                "agent": "campaign_execution",
                "event": "approval_request_failed",
                "error": "Campaign preparation did not complete successfully.",
                "timestamp": now,
            }],
        }

    approval_request = {
        "agent": "campaign_execution",
        "title": "Campaign execution approval",
        "summary": campaign_result.get("summary", ""),
        "findings": campaign_result.get("findings", []),
        "sources": campaign_result.get("sources", []),
        "actions_requiring_approval": [
            "Publishing content",
            "Sending messages",
            "Launching advertising campaigns",
            "Spending advertising budget",
            "Modifying external business accounts",
        ],
    }

    return {
        "approval_status": "pending",
        "approval_request": approval_request,
        "next_action": "awaiting_human_approval",
        "execution_history": [{
            "agent": "campaign_execution",
            "event": "approval_requested",
            "approval_status": "pending",
            "output": campaign_result.get("summary", ""),
            "timestamp": now,
        }],
    }


def route_before_approval(state: GrowthPilotState) -> str:
    """Only interrupt for human approval when campaign preparation succeeded."""

    if (
        state.get("next_action") == "workflow_failed"
        or state.get("approval_status") != "pending"
    ):
        return "failed"

    return "await_approval"


def campaign_approval_node(
    state: GrowthPilotState,
) -> dict[str, Any]:
    """
    Pause execution until an authorized caller resumes the graph
    with an explicit approval or rejection decision.

    Expected resume value:
        {"decision": "approved"}
        {"decision": "rejected", "reason": "Optional explanation"}
    """

    decision = interrupt({
        "type": "human_approval_required",
        "approval_request": state.get("approval_request", {}),
        "allowed_decisions": ["approved", "rejected"],
    })

    if not isinstance(decision, dict):
        raise ValueError(
            "Approval must be supplied as a decision object."
        )

    selected_decision = decision.get("decision")

    if selected_decision not in {"approved", "rejected"}:
        raise ValueError(
            "Invalid approval decision. "
            "Expected 'approved' or 'rejected'."
        )

    reason = decision.get("reason", "")

    if not isinstance(reason, str):
        raise ValueError("Approval reason must be a string.")

    reason = reason.strip()[:1000]

    now = datetime.now(timezone.utc).isoformat()
    existing_campaign_result = (state.get("agent_results") or {}).get("campaign_execution")

    if selected_decision == "approved":
        updated_agent_results: dict[str, Any] = {}
        if isinstance(existing_campaign_result, dict) and existing_campaign_result:
            campaign_copy = dict(existing_campaign_result)
            campaign_plan = dict(campaign_copy.get("campaign_plan") or {})
            campaign_plan["execution_state"] = "not_connected"
            campaign_plan.setdefault("execution_actions", []).append(
                "Human approval granted internally; external publishing/spend skipped (no external integration connected)."
            )
            campaign_copy["campaign_plan"] = campaign_plan
            campaign_copy["work_performed"] = [
                *(campaign_copy.get("work_performed") or []),
                "Recorded human approval decision; external campaign execution not attempted because publishing integrations are unavailable.",
            ]
            campaign_copy["limitations"] = [
                *(campaign_copy.get("limitations") or []),
                "Plan approved internally, but external social/ad publishing integrations are not connected (not_connected).",
            ]
            updated_agent_results["campaign_execution"] = campaign_copy

        result_payload: dict[str, Any] = {
            "approval_status": "approved",
            "approval_decision": "approved",
            "approval_reason": reason,
            "next_action": "performance_optimization",
            "execution_history": [{
                "agent": "campaign_execution",
                "event": "approval_granted",
                "approval_status": "approved",
                "output": reason or "Campaign plan approved by user.",
                "timestamp": now,
            }],
        }
        if updated_agent_results:
            result_payload["agent_results"] = updated_agent_results
        return result_payload

    rejected_agent_results: dict[str, Any] = {}
    if isinstance(existing_campaign_result, dict) and existing_campaign_result:
        campaign_copy = dict(existing_campaign_result)
        campaign_plan = dict(campaign_copy.get("campaign_plan") or {})
        campaign_plan["execution_state"] = "draft_prepared"
        campaign_copy["campaign_plan"] = campaign_plan
        campaign_copy["limitations"] = [
            *(campaign_copy.get("limitations") or []),
            f"Campaign execution rejected by human reviewer{': ' + reason if reason else '.'}",
        ]
        rejected_agent_results["campaign_execution"] = campaign_copy

    rejected_payload: dict[str, Any] = {
        "approval_status": "rejected",
        "approval_decision": "rejected",
        "approval_reason": reason,
        "next_action": "workflow_rejected",
        "execution_history": [{
            "agent": "campaign_execution",
            "event": "approval_rejected",
            "approval_status": "rejected",
            "reason": reason,
            "timestamp": now,
        }],
    }
    if rejected_agent_results:
        rejected_payload["agent_results"] = rejected_agent_results
    return rejected_payload


def route_after_approval(state: GrowthPilotState) -> str:
    """Only approved workflows may continue."""

    if state.get("approval_status") == "approved":
        return "approved"

    return "rejected"