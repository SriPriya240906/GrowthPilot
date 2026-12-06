import { describe, expect, it } from "vitest";

import {
  DEFAULT_AGENTS,
  FRONTEND_TO_BACKEND_AGENT,
  getAgentTaskAssignment,
  getBackendAgentOutput,
} from "@/hooks/use-agent-execution";
import type { AgentId } from "@/lib/types";
import type { WorkflowExecutionResponse } from "@/services/workflows";

function makeExecution(overrides: Partial<WorkflowExecutionResponse> = {}): WorkflowExecutionResponse {
  return {
    id: "exec-1",
    business_id: "biz-1",
    goal_id: "goal-1",
    langgraph_run_id: "thread-1",
    status: "completed",
    state_snapshot: {
      task_assignments: {
        orchestrator: {
          agent_id: "orchestrator",
          task_title: "Coordinate workflow",
          assigned_task: "Orchestrator task",
          business_id: "biz-1",
          goal_id: "goal-1",
          execution_id: "exec-1",
          business_context: { business_name: "Cedar Bakery" },
          required_inputs: ["business_profile"],
          expected_outputs: ["Task assignments"],
          dependencies: [],
          tool_permissions: ["ollama_structured_llm"],
        },
        market_research: {
          agent_id: "market_research",
          task_title: "Research market",
          assigned_task: "Market research task",
          business_id: "biz-1",
          goal_id: "goal-1",
          execution_id: "exec-1",
          business_context: { business_name: "Cedar Bakery" },
          required_inputs: ["olostep_web_search"],
          expected_outputs: ["Competitor findings"],
          dependencies: ["orchestrator"],
          tool_permissions: ["olostep_search_web"],
        },
        business_audit: {
          agent_id: "business_audit",
          task_title: "Audit digital presence",
          assigned_task: "Business audit task",
          business_id: "biz-1",
          goal_id: "goal-1",
          execution_id: "exec-1",
          business_context: { business_name: "Cedar Bakery" },
          required_inputs: ["business_profile"],
          expected_outputs: ["Audit findings"],
          dependencies: ["orchestrator"],
          tool_permissions: ["ollama_structured_llm"],
        },
      },
      completed_tasks: ["orchestrator", "market_research", "business_audit", "strategy"],
      failed_tasks: [],
      execution_history: [],
    },
    agent_results: {
      market_research: {
        agent: "market_research",
        agent_id: "market_research",
        status: "completed",
        summary: "Market research unique summary",
        outputs: ["Competitor landscape"],
        findings: [],
        sources: ["https://example.com/research"],
        upstream_inputs: {},
        work_performed: ["Executed Olostep web search"],
        tool_activity: [{ tool: "olostep.search_web", status: "completed" }],
        errors: [],
      },
      business_audit: {
        agent: "business_audit",
        agent_id: "business_audit",
        status: "completed",
        summary: "Business audit unique summary",
        outputs: ["Audit checklist"],
        findings: [],
        sources: [],
        upstream_inputs: {},
        work_performed: ["Audited business profile"],
        tool_activity: [{ tool: "ollama.structured_llm", status: "completed" }],
        errors: [],
      },
      strategy: {
        agent: "strategy",
        agent_id: "strategy",
        status: "completed",
        summary: "Strategy unique summary",
        outputs: ["90-day roadmap"],
        findings: [],
        sources: [],
        upstream_inputs: {
          market_research: { summary: "Market research unique summary" },
          business_audit: { summary: "Business audit unique summary" },
        },
        work_performed: ["Synthesized upstream inputs"],
        tool_activity: [{ tool: "ollama.structured_llm", status: "completed" }],
        errors: [],
      },
    },
    started_at: "2026-12-04T10:00:00Z",
    completed_at: "2026-12-04T10:05:00Z",
    error_message: null,
    created_at: "2026-12-04T10:00:00Z",
    updated_at: "2026-12-04T10:05:00Z",
    ...overrides,
  };
}

describe("agent-specific execution isolation", () => {
  it("maps all eight agents to distinct backend result keys", () => {
    const keys = DEFAULT_AGENTS.map((a) => FRONTEND_TO_BACKEND_AGENT[a.id]);
    expect(DEFAULT_AGENTS).toHaveLength(8);
    expect(new Set(keys).size).toBe(8);
  });

  it("isolates outputs and task assignments per agent", () => {
    const execution = makeExecution();

    const mrOutput = getBackendAgentOutput(execution, "market-research");
    const baOutput = getBackendAgentOutput(execution, "business-audit");
    const seoOutput = getBackendAgentOutput(execution, "seo-geo");

    expect(mrOutput?.summary).toBe("Market research unique summary");
    expect(mrOutput?.outputs).toEqual(["Competitor landscape"]);
    expect(baOutput?.summary).toBe("Business audit unique summary");
    expect(baOutput?.outputs).toEqual(["Audit checklist"]);
    expect(baOutput?.summary).not.toBe(mrOutput?.summary);

    // Unpopulated agent must return null rather than leaking another agent's output
    expect(seoOutput).toBeNull();

    const mrTask = getAgentTaskAssignment(execution, "market-research");
    const baTask = getAgentTaskAssignment(execution, "business-audit");
    expect(mrTask?.task_title).toBe("Research market");
    expect(baTask?.task_title).toBe("Audit digital presence");
  });

  it("keeps upstream inputs separate from an agent's own output", () => {
    const execution = makeExecution();
    const strategyOutput = getBackendAgentOutput(execution, "strategy");

    expect(strategyOutput?.summary).toBe("Strategy unique summary");
    expect(strategyOutput?.outputs).toEqual(["90-day roadmap"]);
    expect(strategyOutput?.upstreamInputs?.["market_research"]).toEqual({
      summary: "Market research unique summary",
    });
  });

  it("handles historical executions without task assignments or work logs gracefully", () => {
    const legacy = makeExecution({
      state_snapshot: {
        completed_tasks: ["market_research"],
        failed_tasks: [],
        execution_history: [],
      },
      agent_results: {
        market_research: {
          agent: "market_research",
          status: "completed",
          summary: "Legacy summary",
          findings: [],
          sources: [],
          errors: [],
        },
      },
    });

    const agentIds: AgentId[] = ["market-research", "seo-geo"];
    const mrAssignment = getAgentTaskAssignment(legacy, agentIds[0] as AgentId);
    const mrOutput = getBackendAgentOutput(legacy, agentIds[0] as AgentId);
    const seoOutput = getBackendAgentOutput(legacy, agentIds[1] as AgentId);

    expect(mrAssignment).toBeNull();
    expect(mrOutput?.workPerformed).toBeNull();
    expect(mrOutput?.summary).toBe("Legacy summary");
    expect(seoOutput).toBeNull();
  });
});

