/**
 * Hook for extracting and transforming all 8 specialized agent execution states,
 * task assignments, inputs, work performed, and outputs from real LangGraph state.
 */

import { useMemo } from "react";

import type { ActivityEvent, Agent, AgentId, AgentStatus, AgentTask } from "@/lib/types";
import type {
  AgentExecutionDetailResponse,
  AgentTaskAssignment,
  WorkflowExecutionResponse,
} from "@/services/workflows";

export interface AgentGroupDefinition {
  id: string;
  title: string;
  description: string;
  agentIds: AgentId[];
}

export const AGENT_GROUPS: AgentGroupDefinition[] = [
  {
    id: "orchestrator",
    title: "Orchestrator",
    description:
      "Main coordinator — analyzes goals, assigns explicit tasks, coordinates dependencies, verifies outputs, and enforces approvals.",
    agentIds: ["orchestrator"],
  },
  {
    id: "research",
    title: "Research team",
    description:
      "Parallel specialists — investigate market competitors, audit digital presence, and assess SEO/GEO visibility.",
    agentIds: ["market-research", "business-audit", "seo-geo"],
  },
  {
    id: "planning",
    title: "Planning",
    description: "Synthesizes research, audit, and SEO findings into a prioritized growth strategy.",
    agentIds: ["strategy"],
  },
  {
    id: "production",
    title: "Production",
    description: "Creates brand-aligned marketing copy, social drafts, scripts, and schedules based on strategy.",
    agentIds: ["content"],
  },
  {
    id: "execution",
    title: "Execution",
    description: "Converts strategy and content into actionable campaign plans gated behind human approval.",
    agentIds: ["campaign"],
  },
  {
    id: "optimization",
    title: "Optimization",
    description:
      "Evaluates available performance metrics against the goal, distinguishes missing data, and recommends next-cycle improvements.",
    agentIds: ["performance"],
  },
];

export const DEFAULT_AGENTS: Agent[] = [
  {
    id: "orchestrator",
    name: "Orchestrator",
    shortName: "Orchestrator",
    purpose:
      "Understands the business goal and context, creates the execution plan, assigns tasks to specialists, and enforces human approval.",
    capabilities: ["Goal analysis", "Task assignment", "Parallel coordination", "Approval gating"],
    status: "idle",
    currentTask: "Idle — create a growth plan to start orchestration",
    lastExecution: "",
    tasksCompleted: 0,
    successRate: 0,
    avgDurationMin: 0,
  },
  {
    id: "market-research",
    name: "Market Research",
    shortName: "Market Research",
    purpose:
      "Researches market conditions, customer behaviour, trends, and competitors using Olostep web research and separates verified facts from assumptions.",
    capabilities: ["Market analysis", "Competitor research", "Web evidence", "Opportunity discovery"],
    status: "idle",
    currentTask: "Idle — awaiting workflow execution",
    lastExecution: "",
    tasksCompleted: 0,
    successRate: 0,
    avgDurationMin: 0,
  },
  {
    id: "business-audit",
    name: "Business Audit",
    shortName: "Business Audit",
    purpose:
      "Inspects the business profile, website metadata, and online presence to identify strengths, weaknesses, and missing information.",
    capabilities: ["Presence audit", "Strengths & gaps", "Conversion review", "Evidence-backed findings"],
    status: "idle",
    currentTask: "Idle — awaiting workflow execution",
    lastExecution: "",
    tasksCompleted: 0,
    successRate: 0,
    avgDurationMin: 0,
  },
  {
    id: "seo-geo",
    name: "SEO/GEO",
    shortName: "SEO/GEO",
    purpose:
      "Analyzes search visibility, keywords, local search, and Generative Engine Optimization (AI search visibility) opportunities.",
    capabilities: ["Keyword research", "On-page & local SEO", "GEO visibility", "Search recommendations"],
    status: "idle",
    currentTask: "Idle — awaiting workflow execution",
    lastExecution: "",
    tasksCompleted: 0,
    successRate: 0,
    avgDurationMin: 0,
  },
  {
    id: "strategy",
    name: "Strategy",
    shortName: "Strategy",
    purpose:
      "Combines research, audit, and SEO findings into a prioritized growth strategy with objectives, timelines, and KPIs.",
    capabilities: ["Growth strategy", "Action prioritization", "KPI definition", "Goal rationale"],
    status: "idle",
    currentTask: "Idle — awaiting workflow execution",
    lastExecution: "",
    tasksCompleted: 0,
    successRate: 0,
    avgDurationMin: 0,
  },
  {
    id: "content",
    name: "Content Creation",
    shortName: "Content",
    purpose:
      "Generates brand-aligned captions, post ideas, scripts, and content schedules grounded in the growth strategy.",
    capabilities: ["Marketing copy", "Social drafts", "Scripts & captions", "Content schedule"],
    status: "idle",
    currentTask: "Idle — awaiting workflow execution",
    lastExecution: "",
    tasksCompleted: 0,
    successRate: 0,
    avgDurationMin: 0,
  },
  {
    id: "campaign",
    name: "Campaign Execution",
    shortName: "Campaigns",
    purpose:
      "Converts strategy and content into actionable campaign plans with channels, schedule, budget assumptions, KPIs, and human approval gating.",
    capabilities: ["Campaign planning", "Channel strategy", "Budget & KPIs", "Approval gating"],
    status: "idle",
    currentTask: "Idle — awaiting workflow execution",
    lastExecution: "",
    tasksCompleted: 0,
    successRate: 0,
    avgDurationMin: 0,
  },
  {
    id: "performance",
    name: "Performance Optimization",
    shortName: "Performance",
    purpose:
      "Evaluates available performance metrics against the goal, reports missing integrations honestly, and recommends next-cycle optimizations.",
    capabilities: ["Outcome evaluation", "Goal comparison", "Honest reporting", "Optimization cycle"],
    status: "idle",
    currentTask: "Idle — awaiting workflow execution",
    lastExecution: "",
    tasksCompleted: 0,
    successRate: 0,
    avgDurationMin: 0,
  },
];

export const FRONTEND_TO_BACKEND_AGENT: Record<AgentId, string> = {
  orchestrator: "orchestrator",
  "market-research": "market_research",
  "business-audit": "business_audit",
  "seo-geo": "seo_geo",
  strategy: "strategy",
  content: "content_creation",
  campaign: "campaign_execution",
  performance: "performance_optimization",
};

export const BACKEND_TO_FRONTEND_AGENT: Record<string, AgentId> = {
  orchestrator: "orchestrator",
  market_research: "market-research",
  business_audit: "business-audit",
  seo_geo: "seo-geo",
  strategy: "strategy",
  content_creation: "content",
  campaign_execution: "campaign",
  performance_optimization: "performance",
  approval: "campaign",
};

export interface StructuredFinding {
  title: string;
  detail: string;
  evidence_type: "verified" | "assumption" | "recommendation";
  source: string | null;
  evidence_excerpt: string | null;
}

export interface ToolActivityEntry {
  tool: string;
  status: string;
  query?: string;
  sources_found?: number;
  credits_consumed?: number | null;
  warning?: string | null;
  findings_count?: number;
  outputs_count?: number;
}

export interface BackendAgentOutput {
  agent: string;
  agentId: string;
  status: "completed" | "failed" | "skipped" | string;
  taskTitle: string | null;
  assignedTask: string | null;
  inputContext: Record<string, unknown> | null;
  upstreamInputs: Record<string, unknown> | null;
  workPerformed: string[] | null;
  summary: string;
  findings: StructuredFinding[];
  outputs: string[];
  sources: string[];
  evidence: StructuredFinding[];
  toolActivity: ToolActivityEntry[] | null;
  errors: string[];
  startedAt: string | null;
  completedAt: string | null;
}

export function parseRawAgentOutput(
  raw: Record<string, unknown> | null | undefined,
  fallbackBackendName: string,
): BackendAgentOutput | null {
  if (!raw || typeof raw !== "object") return null;

  const findingsRaw = Array.isArray(raw["findings"]) ? raw["findings"] : [];
  const findings: StructuredFinding[] = findingsRaw
    .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === "object"))
    .map((f) => ({
      title: String(f["title"] ?? "Finding"),
      detail: String(f["detail"] ?? ""),
      evidence_type:
        f["evidence_type"] === "verified" || f["evidence_type"] === "recommendation"
          ? f["evidence_type"]
          : "assumption",
      source: typeof f["source"] === "string" ? f["source"] : null,
      evidence_excerpt: typeof f["evidence_excerpt"] === "string" ? f["evidence_excerpt"] : null,
    }));

  const evidenceRaw = Array.isArray(raw["evidence"]) ? raw["evidence"] : [];
  const evidence: StructuredFinding[] = evidenceRaw
    .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === "object"))
    .map((e) => ({
      title: String(e["title"] ?? "Evidence"),
      detail: String(e["detail"] ?? ""),
      evidence_type:
        e["evidence_type"] === "verified" || e["evidence_type"] === "recommendation"
          ? e["evidence_type"]
          : "assumption",
      source: typeof e["source"] === "string" ? e["source"] : null,
      evidence_excerpt: typeof e["evidence_excerpt"] === "string" ? e["evidence_excerpt"] : null,
    }));

  const toolRaw = Array.isArray(raw["tool_activity"]) ? raw["tool_activity"] : null;
  const toolActivity: ToolActivityEntry[] | null = toolRaw
    ? toolRaw
        .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === "object"))
        .map((t) => ({
          tool: String(t["tool"] ?? "tool"),
          status: String(t["status"] ?? "unknown"),
          ...(typeof t["query"] === "string" ? { query: t["query"] } : {}),
          ...(typeof t["sources_found"] === "number" ? { sources_found: t["sources_found"] } : {}),
          ...(typeof t["credits_consumed"] === "number" || t["credits_consumed"] === null
            ? { credits_consumed: t["credits_consumed"] as number | null }
            : {}),
          ...(typeof t["warning"] === "string" || t["warning"] === null
            ? { warning: t["warning"] as string | null }
            : {}),
          ...(typeof t["findings_count"] === "number"
            ? { findings_count: t["findings_count"] }
            : {}),
          ...(typeof t["outputs_count"] === "number"
            ? { outputs_count: t["outputs_count"] }
            : {}),
        }))
    : null;

  return {
    agent: String(raw["agent"] ?? fallbackBackendName),
    agentId: String(raw["agent_id"] ?? raw["agent"] ?? fallbackBackendName),
    status: String(raw["status"] ?? "completed"),
    taskTitle: typeof raw["task_title"] === "string" ? raw["task_title"] : null,
    assignedTask: typeof raw["assigned_task"] === "string" ? raw["assigned_task"] : null,
    inputContext:
      raw["input_context"] && typeof raw["input_context"] === "object"
        ? (raw["input_context"] as Record<string, unknown>)
        : null,
    upstreamInputs:
      raw["upstream_inputs"] && typeof raw["upstream_inputs"] === "object"
        ? (raw["upstream_inputs"] as Record<string, unknown>)
        : null,
    workPerformed: Array.isArray(raw["work_performed"])
      ? raw["work_performed"].map(String)
      : null,
    summary: String(raw["summary"] ?? ""),
    findings,
    outputs: Array.isArray(raw["outputs"]) ? raw["outputs"].map(String) : [],
    sources: Array.isArray(raw["sources"]) ? raw["sources"].map(String) : [],
    evidence,
    toolActivity,
    errors: Array.isArray(raw["errors"]) ? raw["errors"].map(String) : [],
    startedAt: typeof raw["started_at"] === "string" ? raw["started_at"] : null,
    completedAt: typeof raw["completed_at"] === "string" ? raw["completed_at"] : null,
  };
}

/** Strictly isolated getter: reads ONLY the specified agent's result key. */
export function getBackendAgentOutput(
  execution: WorkflowExecutionResponse | null,
  agentId: AgentId,
): BackendAgentOutput | null {
  if (!execution) return null;
  const backendName = FRONTEND_TO_BACKEND_AGENT[agentId];
  const snapshotResults =
    (execution.state_snapshot?.["agent_results"] as Record<string, unknown> | undefined) ?? {};
  const raw = (execution.agent_results?.[backendName] ?? snapshotResults[backendName]) as
    | Record<string, unknown>
    | undefined;
  return parseRawAgentOutput(raw, backendName);
}

/** Strictly isolated getter: reads ONLY the specified agent's Orchestrator assignment. */
export function getAgentTaskAssignment(
  execution: WorkflowExecutionResponse | null,
  agentId: AgentId,
): AgentTaskAssignment | null {
  if (!execution) return null;
  const backendName = FRONTEND_TO_BACKEND_AGENT[agentId];
  const assignments = execution.state_snapshot?.["task_assignments"] as
    | Record<string, unknown>
    | undefined;
  if (!assignments || typeof assignments !== "object") return null;
  const raw = assignments[backendName];
  if (!raw || typeof raw !== "object") return null;
  return raw as AgentTaskAssignment;
}

export function mapBackendDetailStatus(status: string): AgentStatus {
  if (status === "running") return "running";
  if (status === "queued") return "queued";
  if (status === "completed") return "completed";
  if (status === "failed") return "error";
  if (status === "skipped") return "skipped";
  if (status === "waiting_for_approval") return "waiting";
  return "idle";
}

export function extractOutputFromAgentDetail(
  detail: AgentExecutionDetailResponse | null,
  agentId: AgentId,
): BackendAgentOutput | null {
  if (!detail?.result) return null;
  return parseRawAgentOutput(detail.result, FRONTEND_TO_BACKEND_AGENT[agentId]);
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

function deriveAgentStatusAndTask(
  agent: Agent,
  execution: WorkflowExecutionResponse,
  completedTasks: Set<string>,
  failedTasks: Set<string>,
  result: BackendAgentOutput | null,
  assignment: AgentTaskAssignment | null,
): { status: AgentStatus; currentTask: string; errorMessage?: string } {
  const backendName = FRONTEND_TO_BACKEND_AGENT[agent.id];
  const execStatus = execution.status;
  const stateSnapshot = execution.state_snapshot ?? {};
  const approvalStatus = stateSnapshot["approval_status"];

  const isResultSkipped = result?.status === "skipped";
  const isResultFailed = result?.status === "failed";
  const isResultCompleted = result?.status === "completed";

  if (isResultSkipped) {
    return {
      status: "skipped",
      currentTask: result?.summary || "Skipped in this workflow execution",
    };
  }

  if (failedTasks.has(backendName) || isResultFailed) {
    const errText =
      result?.errors?.[0] ||
      result?.summary ||
      (backendName === "orchestrator" ? execution.error_message : null) ||
      `${agent.name} failed during execution`;
    return {
      status: "error",
      currentTask: errText,
      errorMessage: errText,
    };
  }

  if (backendName === "campaign_execution" && execStatus === "pending_approval") {
    return {
      status: "waiting",
      currentTask: "Waiting for human approval before any external campaign action",
    };
  }

  if (completedTasks.has(backendName) || isResultCompleted) {
    return {
      status: "completed",
      currentTask: result?.summary || assignment?.task_title || `${agent.name} completed`,
    };
  }

  // Handle terminal workflow states for agents that did not run
  if (execStatus === "failed") {
    return {
      status: "skipped",
      currentTask: "Not run — workflow stopped due to an earlier failure",
    };
  }
  if (execStatus === "cancelled") {
    return {
      status: "skipped",
      currentTask: "Not run — workflow was cancelled or rejected",
    };
  }
  if (execStatus === "completed") {
    return {
      status: "skipped",
      currentTask: "Skipped in this workflow run",
    };
  }

  if (execStatus === "initialized") {
    return {
      status: "queued",
      currentTask: assignment?.task_title || "Queued — waiting for backend worker to start",
    };
  }

  if (execStatus === "pending_approval") {
    if (backendName === "performance_optimization") {
      return {
        status: "waiting",
        currentTask: "Waiting for human approval of campaign plan",
      };
    }
    return {
      status: "queued",
      currentTask: assignment?.task_title || "Queued",
    };
  }

  // execStatus === "running"
  const parallelDone = ["market_research", "business_audit", "seo_geo"].every(
    (name) => completedTasks.has(name) || failedTasks.has(name),
  );
  const orchestratorDone = completedTasks.has("orchestrator") || completedTasks.size > 0;

  if (backendName === "orchestrator") {
    return {
      status: "running",
      currentTask: assignment?.task_title || "Analyzing goal and assigning specialist tasks",
    };
  }

  if (backendName === "market_research" || backendName === "business_audit" || backendName === "seo_geo") {
    return orchestratorDone
      ? {
          status: "running",
          currentTask: assignment?.task_title || "Executing parallel research and analysis",
        }
      : {
          status: "queued",
          currentTask: assignment?.task_title || "Queued — waiting for Orchestrator plan",
        };
  }

  if (backendName === "strategy") {
    return parallelDone
      ? {
          status: "running",
          currentTask: assignment?.task_title || "Synthesizing research, audit, and SEO findings",
        }
      : {
          status: "queued",
          currentTask: assignment?.task_title || "Queued — waiting for parallel research team",
        };
  }

  if (backendName === "content_creation") {
    const strategyDone = completedTasks.has("strategy") || failedTasks.has("strategy");
    return strategyDone
      ? {
          status: "running",
          currentTask: assignment?.task_title || "Generating strategy-aligned content drafts",
        }
      : {
          status: "queued",
          currentTask: assignment?.task_title || "Queued — waiting for Strategy agent",
        };
  }

  if (backendName === "campaign_execution") {
    const contentDone = completedTasks.has("content_creation") || failedTasks.has("content_creation");
    return contentDone
      ? {
          status: "running",
          currentTask: assignment?.task_title || "Preparing campaign execution plan for approval",
        }
      : {
          status: "queued",
          currentTask: assignment?.task_title || "Queued — waiting for Content Creation",
        };
  }

  if (backendName === "performance_optimization") {
    const approved = approvalStatus === "approved" || stateSnapshot["approval_decision"] === "approved";
    return approved
      ? {
          status: "running",
          currentTask: assignment?.task_title || "Evaluating approved campaign and metric availability",
        }
      : {
          status: "queued",
          currentTask: assignment?.task_title || "Queued — runs after Campaign approval",
        };
  }

  return { status: "queued", currentTask: assignment?.task_title || "Queued" };
}

/** Extract agent status and details from execution state */
export function useAgentExecutionData(execution: WorkflowExecutionResponse | null) {
  return useMemo(() => {
    if (!execution) {
      return {
        agents: DEFAULT_AGENTS,
        tasks: [] as AgentTask[],
        activities: [] as ActivityEvent[],
      };
    }

    const stateSnapshot = execution.state_snapshot ?? {};
    const executionHistory = Array.isArray(stateSnapshot["execution_history"])
      ? (stateSnapshot["execution_history"] as Record<string, unknown>[])
      : [];

    const completedTasks = new Set(asStringArray(stateSnapshot["completed_tasks"]));
    const failedTasks = new Set(asStringArray(stateSnapshot["failed_tasks"]));

    const agents: Agent[] = DEFAULT_AGENTS.map((baseAgent) => {
      const backendName = FRONTEND_TO_BACKEND_AGENT[baseAgent.id];
      const result = getBackendAgentOutput(execution, baseAgent.id);
      const assignment = getAgentTaskAssignment(execution, baseAgent.id);
      const derived = deriveAgentStatusAndTask(
        baseAgent,
        execution,
        completedTasks,
        failedTasks,
        result,
        assignment,
      );

      const matchingHistory = [...executionHistory]
        .reverse()
        .find((h) => h["agent"] === backendName);
      const lastTimestamp =
        result?.completedAt ??
        (typeof matchingHistory?.["timestamp"] === "string"
          ? matchingHistory["timestamp"]
          : derived.status === "completed" || derived.status === "error" || derived.status === "waiting"
            ? execution.updated_at || execution.started_at || execution.created_at
            : "");

      return {
        ...baseAgent,
        status: derived.status,
        currentTask: derived.currentTask,
        lastExecution: lastTimestamp,
        tasksCompleted: derived.status === "completed" ? 1 : 0,
        successRate: derived.status === "error" ? 0 : derived.status === "completed" ? 100 : 0,
        avgDurationMin: 0,
        ...(result?.summary ? { summary: result.summary } : {}),
        ...(derived.errorMessage ? { error: derived.errorMessage } : {}),
      };
    });

    const tasks: AgentTask[] = executionHistory
      .filter((h) => typeof h["agent"] === "string" && typeof h["event"] === "string")
      .map((h, idx) => {
        const eventStr = String(h["event"]);
        const agentRaw = String(h["agent"]);
        const ts =
          typeof h["timestamp"] === "string"
            ? h["timestamp"]
            : execution.updated_at || execution.created_at;
        const outputStr = typeof h["output"] === "string" ? h["output"] : undefined;
        const errorStr =
          typeof h["error"] === "string"
            ? h["error"]
            : typeof h["reason"] === "string" && eventStr.includes("failed")
              ? h["reason"]
              : undefined;

        return {
          id: `${agentRaw}-${idx}`,
          agentId: BACKEND_TO_FRONTEND_AGENT[agentRaw] ?? "orchestrator",
          title: formatEventTitle(agentRaw, eventStr),
          status: eventToTaskStatus(eventStr),
          progress: eventStr.includes("failed")
            ? 0
            : eventStr.includes("completed") || eventStr.includes("plan_created") || eventStr.includes("granted")
              ? 100
              : 50,
          startedAt: ts,
          updatedAt: ts,
          ...(outputStr ? { output: outputStr } : {}),
          ...(errorStr ? { error: errorStr } : {}),
        };
      });

    const activities: ActivityEvent[] = [...executionHistory]
      .reverse()
      .filter((h) => typeof h["agent"] === "string" && typeof h["event"] === "string")
      .map((h, idx) => {
        const agentRaw = String(h["agent"]);
        const eventStr = String(h["event"]);
        const ts =
          typeof h["timestamp"] === "string"
            ? h["timestamp"]
            : execution.updated_at || execution.created_at;
        const detailStr =
          typeof h["error"] === "string"
            ? h["error"]
            : typeof h["reason"] === "string"
              ? h["reason"]
              : typeof h["output"] === "string"
                ? h["output"]
                : undefined;

        return {
          id: `activity-${idx}-${agentRaw}`,
          agentId: agentRaw === "user" ? "user" : (BACKEND_TO_FRONTEND_AGENT[agentRaw] ?? "orchestrator"),
          kind: eventToActivityKind(eventStr),
          message: eventToActivityMessage(agentRaw, eventStr),
          timestamp: ts,
          status:
            eventStr.includes("failed") || eventStr.includes("rejected")
              ? "failed"
              : eventStr.includes("completed") || eventStr.includes("plan_created") || eventStr.includes("granted")
                ? "success"
                : eventStr.includes("requested")
                  ? "pending"
                  : "info",
          ...(detailStr ? { detail: detailStr } : {}),
        };
      });

    return {
      agents,
      tasks,
      activities,
    };
  }, [execution]);
}

function formatEventTitle(agent: string, event: string): string {
  const names: Record<string, string> = {
    orchestrator: "Orchestrator",
    market_research: "Market Research",
    business_audit: "Business Audit",
    seo_geo: "SEO/GEO",
    strategy: "Strategy",
    content_creation: "Content Creation",
    campaign_execution: "Campaign Execution",
    performance_optimization: "Performance Optimization",
    approval: "Campaign Approval",
  };
  const label = names[agent] ?? agent;
  return `${label}: ${event.replaceAll("_", " ")}`;
}

function eventToActivityKind(event: string): ActivityEvent["kind"] {
  if (event.includes("approval_requested")) return "approval_requested";
  if (event.includes("approval_granted")) return "approval_granted";
  if (event.includes("approval_rejected")) return "approval_rejected";
  if (event.includes("failed")) return "failed";
  if (event.includes("completed")) return "completed";
  if (event.includes("plan_created")) return "plan_created";
  if (event.includes("skipped")) return "tool_execution";
  return "task_created";
}

function eventToActivityMessage(agent: string, event: string): string {
  if (event === "plan_created") return "created execution plan";
  if (event === "planning_failed") return "failed to create execution plan";
  if (event === "parallel_research_completed") return "synchronized parallel research results";
  if (event === "parallel_research_all_failed") return "stopped workflow — all parallel research agents failed";
  if (event === "approval_requested") return "requested human approval for campaign plan";
  if (event === "approval_granted") return "received approval to proceed";
  if (event === "approval_rejected") return "campaign approval rejected";
  if (event === "approval_request_failed") return "could not request approval because campaign preparation failed";
  if (event.includes("completed")) return "completed analysis";
  if (event.includes("failed")) return "execution failed";
  if (event.includes("skipped")) return "was skipped";
  return event.replaceAll("_", " ");
}

function eventToTaskStatus(event: string): AgentTask["status"] {
  if (event.includes("failed") || event.includes("rejected")) return "failed";
  if (event.includes("approval_requested")) return "waiting_approval";
  if (event.includes("completed") || event.includes("plan_created") || event.includes("granted")) return "completed";
  if (event.includes("skipped")) return "queued";
  return "running";
}
