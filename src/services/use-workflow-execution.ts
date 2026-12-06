/**
 * Re-exports unified workflow hooks from @/hooks/use-workflow to prevent
 * duplicate API clients or conflicting query keys.
 */

export {
  useApprovalDecision,
  useApprovals,
  useCancelWorkflow,
  usePendingApprovals,
  useResumeWorkflow,
  useStartWorkflow,
  useWorkflowExecution,
  useWorkflowExecutions,
} from "@/hooks/use-workflow";

export type {
  ApprovalRequestResponse as ApprovalRequest,
  WorkflowExecutionResponse as WorkflowExecution,
} from "@/services/workflows";
