/**
 * Integration hook - Connects real workflow data to the app store.
 *
 * Fetches latest execution and approvals from backend,
 * updates the store with real data (and clears stale data when empty or switching workspaces).
 */

import { useEffect } from "react";

import type { AgentId, ApprovalRequest } from "@/lib/types";
import { useAppStore } from "@/store/app-store";
import { useAgentExecutionData } from "./use-agent-execution";
import { usePendingApprovals, useWorkflowExecution } from "./use-workflow";

/**
 * Integrates real workflow data into the app store.
 * Call this hook in a layout or top-level component with businessId and executionId.
 */
export function useWorkflowIntegration(businessId: string | null, executionId: string | null) {
  const { dispatch } = useAppStore();

  // Fetch execution details (polls automatically while active)
  const { execution, isLoading: executionLoading, error: executionError } =
    useWorkflowExecution(executionId);

  // Fetch pending approvals for the business
  const { approvals, isLoading: approvalsLoading, error: approvalsError } =
    usePendingApprovals(businessId);

  // Transform execution data to display format (always returns all 8 agents)
  const { agents, tasks, activities } = useAgentExecutionData(execution);

  // Sync agents, tasks, activity, and active objective from real execution
  useEffect(() => {
    dispatch({
      type: "workflow/updateAgents",
      agents,
    });
    dispatch({
      type: "workflow/updateTasks",
      tasks,
    });
    dispatch({
      type: "workflow/updateActivity",
      activities,
    });

    const businessGoal = execution?.state_snapshot?.["business_goal"] as
      | Record<string, unknown>
      | undefined;
    const goalText = typeof businessGoal?.["goal"] === "string" ? businessGoal["goal"] : null;
    if (goalText) {
      dispatch({
        type: "workspace/update",
        patch: { objective: goalText },
      });
    }
  }, [execution, agents, tasks, activities, dispatch]);

  // Sync approvals (including clearing to [] when none are pending)
  useEffect(() => {
    const mappedApprovals: ApprovalRequest[] = approvals.map((a) => {
      const details = (a.details ?? {}) as Record<string, unknown>;
      return {
        id: a.id,
        title: a.title,
        agentId: mapBackendAgentName(a.agent),
        reason: a.description,
        proposal:
          typeof details["summary"] === "string" && details["summary"]
            ? details["summary"]
            : JSON.stringify(details).slice(0, 180),
        platform: typeof details["platform"] === "string" ? details["platform"] : "Multi-channel",
        impact: typeof details["impact"] === "string" ? details["impact"] : "External campaign actions",
        risk:
          details["risk"] === "high" || details["risk"] === "low" ? details["risk"] : "medium",
        status:
          a.status === "approved"
            ? "approved"
            : a.status === "rejected"
              ? "rejected"
              : "pending",
        requestedAt: a.created_at,
        relatedType:
          a.approval_type === "content" ||
          a.approval_type === "campaign" ||
          a.approval_type === "strategy"
            ? a.approval_type
            : "action",
        relatedId: a.execution_id,
        ...(a.approval_reason ? { reviewerNote: a.approval_reason } : {}),
      };
    });

    dispatch({
      type: "workflow/updateApprovals",
      approvals: mappedApprovals,
    });
  }, [approvals, dispatch]);

  return {
    execution,
    agents,
    tasks,
    activities,
    approvals,
    error: executionError ?? approvalsError ?? null,
    isLoading: executionLoading || approvalsLoading,
  };
}

function mapBackendAgentName(backendName: string): AgentId {
  const map: Record<string, AgentId> = {
    market_research: "market-research",
    business_audit: "business-audit",
    seo_geo: "seo-geo",
    strategy: "strategy",
    content_creation: "content",
    campaign_execution: "campaign",
    performance_optimization: "performance",
    orchestrator: "orchestrator",
  };
  return map[backendName] ?? "orchestrator";
}
