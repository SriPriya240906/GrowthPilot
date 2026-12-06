/**
 * Workflow execution service - single authenticated backend client.
 *
 * Connects to FastAPI endpoints with fresh Clerk JWT authentication.
 * No demo data. All calls go to backend only.
 */

import { ApiError, apiRequest } from "@/lib/api";

/** Backend response types */
export type BackendExecutionStatus =
  | "initialized"
  | "running"
  | "pending_approval"
  | "completed"
  | "failed"
  | "cancelled";

export interface WorkflowExecutionResponse {
  id: string;
  business_id: string;
  goal_id: string;
  langgraph_run_id: string;
  status: BackendExecutionStatus;
  state_snapshot: Record<string, unknown>;
  agent_results: Record<string, unknown>;
  started_at: string | null;
  completed_at: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApprovalRequestResponse {
  id: string;
  execution_id: string;
  approval_type: string;
  status: "pending" | "approved" | "rejected";
  agent: string;
  title: string;
  description: string;
  details: Record<string, unknown>;
  approved_at: string | null;
  approval_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApprovalDecisionRequest {
  approved: boolean;
  reason?: string;
}

export interface AgentTaskAssignment {
  agent_id: string;
  task_title: string;
  assigned_task: string;
  business_id: string;
  goal_id: string;
  execution_id: string;
  business_context: Record<string, unknown>;
  required_inputs: string[];
  expected_outputs: string[];
  dependencies: string[];
  tool_permissions: string[];
}

export interface AgentExecutionDetailResponse {
  execution_id: string;
  business_id: string;
  goal_id: string;
  execution_status: string;
  agent_id: string;
  status: string;
  has_recorded_assignment: boolean;
  has_recorded_work: boolean;
  business_name?: string | null;
  goal_text?: string | null;
  approval_status?: string | null;
  execution_started_at?: string | null;
  execution_completed_at?: string | null;
  execution_error_message?: string | null;
  task_assignment: AgentTaskAssignment | null;
  result: Record<string, unknown> | null;
  execution_history: Record<string, unknown>[];
}

export function isAuthApiError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

export function shouldRetryWorkflowQuery(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && (error.status === 401 || error.status === 403 || error.status === 404)) {
    return false;
  }
  return failureCount < 2;
}

/** Workflow execution API */
export const workflowApi = {
  async startExecution(
    token: string,
    businessId: string,
    goalId: string,
  ): Promise<WorkflowExecutionResponse> {
    return apiRequest<WorkflowExecutionResponse>("/workflows/executions", {
      method: "POST",
      token,
      body: JSON.stringify({
        business_id: businessId,
        goal_id: goalId,
      }),
    });
  },

  async getExecution(token: string, executionId: string): Promise<WorkflowExecutionResponse> {
    return apiRequest<WorkflowExecutionResponse>(
      `/workflows/executions/${encodeURIComponent(executionId)}`,
      { method: "GET", token },
    );
  },

  async getAgentDetail(
    token: string,
    executionId: string,
    agentId: string,
  ): Promise<AgentExecutionDetailResponse> {
    return apiRequest<AgentExecutionDetailResponse>(
      `/workflows/executions/${encodeURIComponent(executionId)}/agents/${encodeURIComponent(agentId)}`,
      { method: "GET", token },
    );
  },

  async listExecutions(
    token: string,
    businessId: string,
    options: { limit?: number; offset?: number } = {},
  ): Promise<WorkflowExecutionResponse[]> {
    const params = new URLSearchParams({
      business_id: businessId,
      limit: String(options.limit ?? 50),
      offset: String(options.offset ?? 0),
    });
    return apiRequest<WorkflowExecutionResponse[]>(
      `/workflows/executions?${params}`,
      { method: "GET", token },
    );
  },

  async resumeExecution(token: string, executionId: string): Promise<WorkflowExecutionResponse> {
    return apiRequest<WorkflowExecutionResponse>(
      `/workflows/executions/${encodeURIComponent(executionId)}/resume`,
      { method: "POST", token },
    );
  },

  async cancelExecution(token: string, executionId: string): Promise<WorkflowExecutionResponse> {
    return apiRequest<WorkflowExecutionResponse>(
      `/workflows/executions/${encodeURIComponent(executionId)}/cancel`,
      { method: "POST", token },
    );
  },

  async listApprovals(
    token: string,
    businessId: string,
    status: "pending" | "approved" | "rejected" | "all" = "pending",
  ): Promise<ApprovalRequestResponse[]> {
    const params = new URLSearchParams({
      business_id: businessId,
      status,
    });
    return apiRequest<ApprovalRequestResponse[]>(
      `/workflows/approvals?${params}`,
      { method: "GET", token },
    );
  },

  async decideApproval(
    token: string,
    approvalId: string,
    decision: ApprovalDecisionRequest,
  ): Promise<ApprovalRequestResponse> {
    return apiRequest<ApprovalRequestResponse>(
      `/workflows/approvals/${encodeURIComponent(approvalId)}/approve`,
      {
        method: "POST",
        token,
        body: JSON.stringify({
          approved: decision.approved,
          reason: decision.reason ?? "",
        }),
      },
    );
  },
};
