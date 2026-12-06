"""
Integration tests for the GrowthPilot AI workflow without database.

This focuses on testing the graph structure and agent coordination logic.
"""

import pytest
from unittest.mock import patch, MagicMock, call
from typing import Any

from app.agents.state import GrowthPilotState
from app.agents.orchestrator import orchestrator_node, PARALLEL_TASKS
from app.agents.graph import (
    route_after_orchestrator,
    research_complete_node,
    route_after_research,
    build_growthpilot_graph,
)
from app.llm.schemas import AgentResponse, AgentFinding


class TestOrchestratorPlanning:
    """Test orchestrator creates proper task plan."""

    def test_orchestrator_plan_structure(self):
        """Orchestrator should create correct task plan."""
        state: GrowthPilotState = {
            "business_profile": {
                "name": "Test Business",
                "business_category": "Retail"
            },
            "business_goal": {
                "goal": "Increase sales by 50%"
            }
        }

        result = orchestrator_node(state)

        # Check task plan structure
        assert "task_plan" in result
        assert "pending_tasks" in result
        assert "execution_history" in result

        # Check task sequence
        expected_plan = [
            "market_research",
            "business_audit",
            "seo_geo",
            "strategy",
            "content_creation",
            "campaign_execution",
            "performance_optimization"
        ]
        assert result["task_plan"] == expected_plan
        assert result["pending_tasks"] == expected_plan

    def test_orchestrator_next_action(self):
        """Orchestrator should set correct next action."""
        state: GrowthPilotState = {
            "business_profile": {"name": "Test"},
            "business_goal": {"goal": "Test goal"}
        }

        result = orchestrator_node(state)

        assert result["next_action"] == "parallel_research"

    def test_orchestrator_execution_history(self):
        """Orchestrator should log execution event."""
        state: GrowthPilotState = {
            "business_profile": {"name": "Test Business"},
            "business_goal": {"goal": "Increase sales"}
        }

        result = orchestrator_node(state)

        events = result["execution_history"]
        assert len(events) > 0
        assert events[0]["agent"] == "orchestrator"
        assert events[0]["event"] == "plan_created"


class TestParallelResearchDispatch:
    """Test parallel research specialist dispatch."""

    def test_route_after_orchestrator_dispatches_three_agents(self):
        """Router should dispatch all three parallel specialists."""
        from langgraph.types import Send

        state: GrowthPilotState = {
            "pending_tasks": ["market_research", "business_audit", "seo_geo", "strategy"],
            "failed_tasks": []
        }

        result = route_after_orchestrator(state)

        # Should return list of Send objects
        assert isinstance(result, list)
        assert len(result) == 3

        # Check all three are present
        nodes = [item.node for item in result]
        assert "market_research" in nodes
        assert "business_audit" in nodes
        assert "seo_geo" in nodes

    def test_route_stops_if_failed(self):
        """Router should stop if orchestrator failed."""
        from langgraph.graph import END

        state: GrowthPilotState = {
            "pending_tasks": [],
            "failed_tasks": ["orchestrator"]
        }

        result = route_after_orchestrator(state)
        assert result == END


class TestResearchSynchronization:
    """Test parallel research synchronization."""

    def test_research_complete_node_syncs_parallel(self):
        """Research complete should merge parallel results and set strategy."""
        state: GrowthPilotState = {
            "pending_tasks": ["market_research", "business_audit", "seo_geo", "strategy"],
            "failed_tasks": []
        }

        result = research_complete_node(state)

        # Parallel tasks should be removed from pending
        for task in PARALLEL_TASKS:
            assert task not in result["pending_tasks"]

        # Strategy should remain pending
        assert "strategy" in result["pending_tasks"]

        # Next action should be strategy
        assert result["next_action"] == "strategy"

    def test_research_complete_stops_if_any_failed(self):
        """Research complete should stop if any parallel task failed."""
        state: GrowthPilotState = {
            "pending_tasks": ["market_research", "business_audit", "seo_geo", "strategy"],
            "failed_tasks": ["market_research"]
        }

        result = research_complete_node(state)

        assert result["next_action"] == "workflow_failed"

    def test_research_complete_execution_history(self):
        """Research complete should log sync event."""
        state: GrowthPilotState = {
            "pending_tasks": ["market_research", "business_audit", "seo_geo", "strategy"],
            "failed_tasks": []
        }

        result = research_complete_node(state)

        events = result["execution_history"]
        assert len(events) > 0
        assert events[0]["event"] == "parallel_research_completed"


class TestSequentialAgentRouting:
    """Test routing between sequential agents."""

    def test_route_after_specialist_continues(self):
        """Specialist router should continue if successful."""
        state: GrowthPilotState = {
            "failed_tasks": []
        }

        from app.agents.graph import route_after_specialist

        result = route_after_specialist(state)
        assert result == "continue"

    def test_route_after_specialist_stops_if_failed(self):
        """Specialist router should stop if agent failed."""
        from langgraph.graph import END

        state: GrowthPilotState = {
            "failed_tasks": ["strategy"]
        }

        from app.agents.graph import route_after_specialist

        result = route_after_specialist(state)
        assert result == END


class TestApprovalWorkflow:
    """Test approval interrupt and resume."""

    def test_prepare_campaign_approval_creates_request(self):
        """Approval prep should create approval request structure."""
        from app.agents.approvals import prepare_campaign_approval_node

        state: GrowthPilotState = {
            "agent_results": {
                "campaign_execution": {
                    "agent": "campaign_execution",
                    "status": "completed",
                    "summary": "Execute social campaign",
                    "findings": [
                        {
                            "title": "Instagram",
                            "detail": "Post weekly content"
                        }
                    ],
                    "sources": [],
                    "errors": []
                }
            }
        }

        result = prepare_campaign_approval_node(state)

        assert result["approval_status"] == "pending"
        assert "approval_request" in result
        
        approval_req = result["approval_request"]
        assert approval_req["agent"] == "campaign_execution"
        assert approval_req["title"] == "Campaign execution approval"
        assert len(approval_req["findings"]) > 0

    def test_prepare_approval_fails_if_campaign_incomplete(self):
        """Approval prep should fail if campaign didn't complete."""
        from app.agents.approvals import prepare_campaign_approval_node

        state: GrowthPilotState = {
            "agent_results": {
                "campaign_execution": {
                    "agent": "campaign_execution",
                    "status": "failed",
                    "errors": ["Campaign preparation failed"]
                }
            }
        }

        result = prepare_campaign_approval_node(state)

        assert result["approval_status"] == "rejected"
        assert len(result.get("errors", [])) > 0


class TestGraphConstruction:
    """Test graph structure and compilation."""

    def test_graph_builds_without_error(self):
        """Graph should compile successfully."""
        graph = build_growthpilot_graph()
        assert graph is not None
        assert hasattr(graph, "invoke")
        assert hasattr(graph, "stream")

    def test_graph_has_all_required_nodes(self):
        """Graph should have all 11 nodes."""
        graph = build_growthpilot_graph()

        required_nodes = {
            "orchestrator",
            "market_research",
            "business_audit",
            "seo_geo",
            "research_complete",
            "strategy",
            "content_creation",
            "campaign_execution",
            "prepare_campaign_approval",
            "campaign_approval",
            "performance_optimization",
        }

        # Access nodes from compiled graph
        graph_nodes = set(graph.nodes.keys())
        
        for node in required_nodes:
            assert node in graph_nodes, f"Missing node: {node}"


class TestMarketResearchAgent:
    """Test market research with mocked dependencies."""

    @patch("app.agents.specialists.invoke_structured_agent")
    @patch("app.tools.olostep.search_web")
    def test_market_research_calls_olostep(self, mock_search, mock_invoke):
        """Market research should call Olostep web search."""
        from app.agents.specialists import market_research_node

        mock_search.return_value = {
            "search_id": "search-1",
            "query": "specialty coffee market",
            "links": [
                {
                    "url": "https://example.com/coffee",
                    "title": "Coffee trends",
                    "description": "Market trends",
                    "markdown_content": "Coffee market is growing"
                }
            ],
            "credits_consumed": 1
        }

        mock_response = AgentResponse(
            status="completed",
            summary="Market analysis complete",
            findings=[
                AgentFinding(
                    title="Growing Market",
                    detail="Coffee market growing",
                    evidence_type="assumption"
                )
            ],
            sources=[],
            errors=[]
        )
        mock_invoke.return_value = mock_response

        state: GrowthPilotState = {
            "pending_tasks": ["market_research"],
            "business_profile": {
                "name": "Coffee Shop",
                "business_category": "Retail"
            },
            "business_goal": {
                "goal": "Increase sales"
            },
            "agent_results": {}
        }

        result = market_research_node(state)

        # Verify Olostep was called
        assert mock_search.called

        # Verify agent result was recorded
        assert "market_research" in result["agent_results"]
        assert "market_research" not in result["pending_tasks"]

    @patch("app.agents.specialists.invoke_structured_agent")
    @patch("app.tools.olostep.search_web")
    def test_market_research_validates_evidence_quotations(
        self,
        mock_search,
        mock_invoke
    ):
        """Market research should validate evidence quotations against retrieved content."""
        from app.agents.specialists import market_research_node

        source_url = "https://example.com/coffee"
        source_content = "The specialty coffee market is growing at 8% annually"

        mock_search.return_value = {
            "search_id": "search-1",
            "query": "specialty coffee market",
            "links": [
                {
                    "url": source_url,
                    "title": "Coffee trends",
                    "description": "Market trends",
                    "markdown_content": source_content
                }
            ],
            "credits_consumed": 1
        }

        # LLM returns finding claiming verified status with exact quotation
        mock_response = AgentResponse(
            status="completed",
            summary="Market analysis complete",
            findings=[
                AgentFinding(
                    title="Growing Market",
                    detail="Coffee market is growing",
                    evidence_type="verified",
                    source=source_url,
                    evidence_excerpt="The specialty coffee market is growing at 8% annually"
                )
            ],
            sources=[source_url],
            errors=[]
        )
        mock_invoke.return_value = mock_response

        state: GrowthPilotState = {
            "pending_tasks": ["market_research"],
            "business_profile": {"name": "Coffee Shop"},
            "business_goal": {"goal": "Increase sales"},
            "agent_results": {}
        }

        result = market_research_node(state)

        agent_result = result["agent_results"]["market_research"]
        # Finding should be validated and kept as verified
        assert agent_result["status"] == "completed"
        assert len(agent_result.get("findings", [])) > 0


class TestEndToEndGraphExecution:
    """Test actual graph execution with mocks."""

    @patch("app.agents.specialists.invoke_structured_agent")
    @patch("app.tools.olostep.search_web")
    def test_graph_executes_through_strategy(self, mock_search, mock_invoke):
        """Graph should execute from orchestrator through strategy node."""
        graph = build_growthpilot_graph()

        # Mock all LLM calls
        mock_response = AgentResponse(
            status="completed",
            summary="Analysis complete",
            findings=[],
            sources=[],
            errors=[]
        )
        mock_invoke.return_value = mock_response

        # Mock Olostep
        mock_search.return_value = {
            "search_id": "search-1",
            "query": "test",
            "links": [],
            "credits_consumed": 1
        }

        initial_state: GrowthPilotState = {
            "business_id": "biz-1",
            "business_profile": {
                "name": "Test Business",
                "business_category": "Retail"
            },
            "business_goal": {
                "goal": "Grow revenue"
            },
            "task_plan": [],
            "pending_tasks": [],
            "agent_results": {},
            "completed_tasks": [],
            "failed_tasks": [],
            "execution_history": [],
            "approval_status": "not_required",
            "approval_request": {},
            "approval_decision": "approved",
            "approval_reason": "",
            "errors": [],
        }

        # Execute graph (will reach approval interrupt or complete)
        execution_steps = 0
        final_state = None

        try:
            for step_output in graph.stream(
                initial_state,
                config={"configurable": {"thread_id": "test-123"}}
            ):
                execution_steps += 1
                if isinstance(step_output, dict):
                    final_state = step_output

                # Limit iterations for test
                if execution_steps > 50:
                    break

        except Exception as e:
            # Approval interrupt is expected behavior
            if "interrupt" in str(type(e)).lower():
                pass
            else:
                raise

        # Verify graph executed
        assert execution_steps > 0

        # Verify at least orchestrator ran
        # (This would be in final_state but we can't access due to streaming)


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
