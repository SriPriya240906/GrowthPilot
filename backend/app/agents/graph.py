from datetime import datetime, timezone

from langgraph.graph import END, START, StateGraph
from langgraph.types import Send

from app.agents.state import GrowthPilotState
from app.agents.orchestrator import (
    orchestrator_node,
    PARALLEL_TASKS,
    validate_specialist_outputs,
)
from app.agents.approvals import (
    prepare_campaign_approval_node,
    campaign_approval_node,
    route_before_approval,
    route_after_approval,
)
from app.agents.specialists import (
    market_research_node,
    business_audit_node,
    seo_geo_node,
    strategy_node,
    content_creation_node,
    campaign_execution_node,
    performance_optimization_node,
)


def route_after_orchestrator(state: GrowthPilotState):
    """Dispatch the initial three specialists concurrently."""

    # Only stop at orchestrator if orchestrator itself failed (from initial setup).
    # Specialist failures are handled at research_complete_node after all three
    # parallel specialists have executed.
    failed_at_orchestrator = (
        state.get("failed_tasks") and 
        "orchestrator" in state.get("failed_tasks", [])
    )

    if failed_at_orchestrator:
        return END

    return [
        Send("market_research", state),
        Send("business_audit", state),
        Send("seo_geo", state),
    ]


def make_parallel_node(node):
    """Prevent concurrent specialists from overwriting pending_tasks."""

    def wrapped_node(state: GrowthPilotState):
        update = node(state)
        update.pop("pending_tasks", None)
        return update

    return wrapped_node


def research_complete_node(state: GrowthPilotState):
    """
    Synchronize the three parallel specialists.
    
    Allow workflow to continue if at least one specialist succeeded.
    Stop only if ALL three parallel specialists failed.
    """

    remaining_tasks = [
        task
        for task in state.get("pending_tasks", [])
        if task not in PARALLEL_TASKS
    ]

    # Analyze parallel specialist outcomes
    failed_specialists = [
        agent for agent in PARALLEL_TASKS
        if agent in state.get("failed_tasks", [])
    ]
    completed_specialists = [
        agent for agent in PARALLEL_TASKS
        if agent in state.get("completed_tasks", [])
    ]

    # Only fail the workflow if ALL three parallel specialists failed
    all_parallel_failed = (
        len(failed_specialists) == len(PARALLEL_TASKS) and
        len(completed_specialists) == 0
    )

    validation = validate_specialist_outputs(state)

    return {
        "pending_tasks": remaining_tasks,
        "next_action": (
            "workflow_failed" if all_parallel_failed else "strategy"
        ),
        "execution_history": [{
            "agent": "orchestrator",
            "event": (
                "parallel_research_all_failed"
                if all_parallel_failed
                else "parallel_research_completed"
            ),
            "agents": PARALLEL_TASKS,
            "failed_specialists": failed_specialists,
            "completed_specialists": completed_specialists,
            "partial_success": not all_parallel_failed and len(failed_specialists) > 0,
            "validation_results": validation["validation_results"],
            "blocked_or_incomplete": validation["blocked_or_incomplete"],
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }],
    }


def route_after_research(state: GrowthPilotState) -> str:
    """
    Route after parallel research specialists.
    
    Continue to strategy if at least one specialist succeeded.
    Stop only if all three research specialists failed.
    """
    if state.get("next_action") == "workflow_failed":
        return END

    # Only stop if all three parallel specialists failed
    failed_specialists = [
        agent for agent in PARALLEL_TASKS
        if agent in state.get("failed_tasks", [])
    ]
    completed_specialists = [
        agent for agent in PARALLEL_TASKS
        if agent in state.get("completed_tasks", [])
    ]
    all_parallel_failed = (
        len(failed_specialists) == len(PARALLEL_TASKS)
        and len(completed_specialists) == 0
    )

    if all_parallel_failed:
        return END

    return "strategy"


def route_after_specialist(state: GrowthPilotState) -> str:
    """
    Route after sequential specialists (strategy, content_creation, campaign_execution).
    
    Downstream specialist failures do not auto-terminate the workflow.
    The workflow proceeds to the next specialist, which will handle unavailable inputs.
    """
    return "continue"


def build_growthpilot_graph(checkpointer=None):
    builder = StateGraph(GrowthPilotState)

    # Orchestrator
    builder.add_node("orchestrator", orchestrator_node)

    # Parallel research specialists
    builder.add_node(
        "market_research",
        make_parallel_node(market_research_node),
    )
    builder.add_node(
        "business_audit",
        make_parallel_node(business_audit_node),
    )
    builder.add_node(
        "seo_geo",
        make_parallel_node(seo_geo_node),
    )

    # Parallel synchronization
    builder.add_node("research_complete", research_complete_node)

    # Sequential specialists
    builder.add_node("strategy", strategy_node)
    builder.add_node("content_creation", content_creation_node)
    builder.add_node("campaign_execution", campaign_execution_node)

    # Human approval workflow
    builder.add_node(
        "prepare_campaign_approval",
        prepare_campaign_approval_node,
    )
    builder.add_node(
        "campaign_approval",
        campaign_approval_node,
    )

    # Performance optimization
    builder.add_node(
        "performance_optimization",
        performance_optimization_node,
    )

    # Initial workflow
    builder.add_edge(START, "orchestrator")

    builder.add_conditional_edges(
        "orchestrator",
        route_after_orchestrator,
    )

    # Parallel research fan-in
    builder.add_edge(
        ["market_research", "business_audit", "seo_geo"],
        "research_complete",
    )

    builder.add_conditional_edges(
        "research_complete",
        route_after_research,
        {
            "strategy": "strategy",
            END: END,
        },
    )

    # Strategy -> Content
    builder.add_conditional_edges(
        "strategy",
        route_after_specialist,
        {
            "continue": "content_creation",
            END: END,
        },
    )

    # Content -> Campaign preparation
    builder.add_conditional_edges(
        "content_creation",
        route_after_specialist,
        {
            "continue": "campaign_execution",
            END: END,
        },
    )

    # Campaign preparation -> Approval request
    builder.add_conditional_edges(
        "campaign_execution",
        route_after_specialist,
        {
            "continue": "prepare_campaign_approval",
            END: END,
        },
    )

    # Persist the approval request before pausing, unless campaign preparation failed.
    builder.add_conditional_edges(
        "prepare_campaign_approval",
        route_before_approval,
        {
            "await_approval": "campaign_approval",
            "failed": END,
        },
    )

    # Resume only after an explicit decision.
    builder.add_conditional_edges(
        "campaign_approval",
        route_after_approval,
        {
            "approved": "performance_optimization",
            "rejected": END,
        },
    )

    builder.add_edge("performance_optimization", END)

    return builder.compile(checkpointer=checkpointer)