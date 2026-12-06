/**
 * Workflow management hooks - real backend integration.
 *
 * Always obtains a fresh Clerk session token inside each queryFn / mutationFn,
 * stops retrying/polling on 401/403 auth errors, and keeps query keys consistent.
 */

import { useAuth } from "@clerk/tanstack-react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  isAuthApiError,
  shouldRetryWorkflowQuery,
  workflowApi,
  type AgentExecutionDetailResponse,
  type WorkflowExecutionResponse,
} from "@/services/workflows";

const ACTIVE_EXECUTION_STATUSES = new Set(["initialized", "running", "pending_approval"]);

/** Hook for starting a new workflow execution */
export function useStartWorkflow() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ businessId, goalId }: { businessId: string; goalId: string }) => {
      const token = await getToken();
      if (!token) throw new Error("Unable to obtain authentication token.");

      return workflowApi.startExecution(token, businessId, goalId);
    },
    onSuccess: (execution) => {
      queryClient.setQueryData(["workflows", "execution", execution.id], execution);
      queryClient.invalidateQueries({
        queryKey: ["workflows", "executions", execution.business_id],
      });
    },
  });
}

/** Hook for getting execution details with bounded auto-polling while active */
export function useWorkflowExecution(executionId: string | null) {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();

  const query = useQuery({
    queryKey: ["workflows", "execution", executionId],
    enabled: isLoaded && Boolean(isSignedIn && userId) && Boolean(executionId),
    staleTime: 2000,
    retry: shouldRetryWorkflowQuery,
    refetchInterval: (q) => {
      if (isAuthApiError(q.state.error)) return false;
      const data = q.state.data as WorkflowExecutionResponse | undefined;
      if (data && ACTIVE_EXECUTION_STATUSES.has(data.status)) {
        return 3000;
      }
      return false;
    },
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new Error("Unable to obtain authentication token.");
      if (!executionId) throw new Error("Execution ID is required.");
      return workflowApi.getExecution(token, executionId);
    },
  });

  const shouldAutoRefetch =
    Boolean(query.data && ACTIVE_EXECUTION_STATUSES.has(query.data.status));

  return {
    execution: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error,
    isError: query.isError,
    shouldAutoRefetch,
    refetch: query.refetch,
  };
}

/** Hook for fetching strictly isolated task/input/output details for a single agent */
export function useAgentExecutionDetail(
  executionId: string | null,
  agentId: string | null,
  executionStatus?: string | null,
) {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();

  const query = useQuery({
    queryKey: ["workflows", "execution", executionId, "agent", agentId],
    enabled:
      isLoaded &&
      Boolean(isSignedIn && userId) &&
      Boolean(executionId) &&
      Boolean(agentId),
    staleTime: 2000,
    retry: shouldRetryWorkflowQuery,
    refetchInterval: (q) => {
      if (isAuthApiError(q.state.error)) return false;
      const status =
        (q.state.data as AgentExecutionDetailResponse | undefined)?.execution_status ??
        executionStatus;
      if (status && ACTIVE_EXECUTION_STATUSES.has(status)) {
        return 3000;
      }
      return false;
    },
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new Error("Unable to obtain authentication token.");
      if (!executionId || !agentId) throw new Error("Execution and agent IDs are required.");
      return workflowApi.getAgentDetail(token, executionId, agentId);
    },
  });

  return {
    agentDetail: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error,
    isError: query.isError,
    refetch: query.refetch,
  };
}

/** Hook for listing workflow executions for a business with active polling */
export function useWorkflowExecutions(businessId: string | null) {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();

  const query = useQuery({
    queryKey: ["workflows", "executions", businessId],
    enabled: isLoaded && Boolean(isSignedIn && userId) && Boolean(businessId),
    staleTime: 3000,
    retry: shouldRetryWorkflowQuery,
    refetchInterval: (q) => {
      if (isAuthApiError(q.state.error)) return false;
      const list = q.state.data as WorkflowExecutionResponse[] | undefined;
      const latest = list?.[0];
      if (latest && ACTIVE_EXECUTION_STATUSES.has(latest.status)) {
        return 4000;
      }
      return false;
    },
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new Error("Unable to obtain authentication token.");
      if (!businessId) return [];
      return workflowApi.listExecutions(token, businessId);
    },
  });

  const mostRecent = query.data?.[0] ?? null;

  return {
    executions: query.data ?? [],
    mostRecent,
    isLoading: query.isLoading,
    error: query.error,
    isError: query.isError,
    refetch: query.refetch,
  };
}

/** Hook for listing approvals for a business */
export function useApprovals(
  businessId: string | null,
  status: "pending" | "approved" | "rejected" | "all" = "pending",
) {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();

  const query = useQuery({
    queryKey: ["workflows", "approvals", businessId, status],
    enabled: isLoaded && Boolean(isSignedIn && userId) && Boolean(businessId),
    staleTime: 5000,
    retry: shouldRetryWorkflowQuery,
    refetchInterval: (q) => {
      if (isAuthApiError(q.state.error)) return false;
      return status === "pending" ? 10000 : false;
    },
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new Error("Unable to obtain authentication token.");
      if (!businessId) return [];
      return workflowApi.listApprovals(token, businessId, status);
    },
  });

  return {
    approvals: query.data ?? [],
    hasPending: (query.data ?? []).some((a) => a.status === "pending"),
    isLoading: query.isLoading,
    error: query.error,
    isError: query.isError,
    refetch: query.refetch,
  };
}

/** Convenience hook for pending approvals */
export function usePendingApprovals(businessId: string | null) {
  return useApprovals(businessId, "pending");
}

/** Hook for resuming workflow after approval */
export function useResumeWorkflow() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (executionId: string) => {
      const token = await getToken();
      if (!token) throw new Error("Unable to obtain authentication token.");
      return workflowApi.resumeExecution(token, executionId);
    },
    onSuccess: (execution) => {
      queryClient.setQueryData(["workflows", "execution", execution.id], execution);
      queryClient.invalidateQueries({
        queryKey: ["workflows", "execution", execution.id],
      });
      queryClient.invalidateQueries({
        queryKey: ["workflows", "executions", execution.business_id],
      });
      queryClient.invalidateQueries({
        queryKey: ["workflows", "approvals", execution.business_id],
      });
    },
  });
}

/** Hook for cancelling an active workflow */
export function useCancelWorkflow() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (executionId: string) => {
      const token = await getToken();
      if (!token) throw new Error("Unable to obtain authentication token.");
      return workflowApi.cancelExecution(token, executionId);
    },
    onSuccess: (execution) => {
      queryClient.setQueryData(["workflows", "execution", execution.id], execution);
      queryClient.invalidateQueries({
        queryKey: ["workflows", "executions", execution.business_id],
      });
      queryClient.invalidateQueries({
        queryKey: ["workflows", "approvals", execution.business_id],
      });
    },
  });
}

/** Hook for approving/rejecting approval requests */
export function useApprovalDecision() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      approvalId,
      approved,
      reason,
    }: {
      approvalId: string;
      approved: boolean;
      reason?: string;
    }) => {
      const token = await getToken();
      if (!token) throw new Error("Unable to obtain authentication token.");

      return workflowApi.decideApproval(token, approvalId, {
        approved,
        ...(reason ? { reason } : {}),
      });
    },
    onSuccess: (approval) => {
      queryClient.invalidateQueries({
        queryKey: ["workflows", "approvals"],
      });
      queryClient.invalidateQueries({
        queryKey: ["workflows", "execution", approval.execution_id],
      });
      queryClient.invalidateQueries({
        queryKey: ["workflows", "executions"],
      });
    },
  });
}
