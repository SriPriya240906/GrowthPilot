import { Link } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, Clock3, Loader2, ShieldCheck, XCircle } from "lucide-react";

import { useGrowthPlanDialog } from "@/components/growth-plan/growth-plan-context";
import { Button } from "@/components/ui/button";
import { useCancelWorkflow } from "@/hooks/use-workflow";
import { timeAgo } from "@/lib/format";
import { isAuthApiError, type WorkflowExecutionResponse } from "@/services/workflows";

export function WorkflowStatusBanner({
  execution,
  error,
}: {
  execution: WorkflowExecutionResponse | null;
  error?: unknown;
}) {
  const { openDialog } = useGrowthPlanDialog();
  const cancelMutation = useCancelWorkflow();

  if (error) {
    const authError = isAuthApiError(error);
    const message = error instanceof Error ? error.message : "Failed to load workflow status.";
    return (
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-danger/30 bg-danger-soft p-4 text-sm">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" />
          <div>
            <p className="font-semibold text-danger">
              {authError ? "Authentication error (401/403)" : "Unable to load workflow status"}
            </p>
            <p className="text-foreground">{message}</p>
          </div>
        </div>
      </div>
    );
  }

  if (!execution) {
    return null;
  }

  const status = execution.status;

  if (status === "initialized" || status === "running") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary-soft p-4 text-sm">
        <div className="flex items-center gap-3">
          <Loader2 className="size-4 shrink-0 animate-spin text-primary" />
          <div>
            <p className="font-semibold text-foreground">
              {status === "initialized" ? "Workflow queued" : "Workflow running"}
            </p>
            <p className="text-xs text-muted-foreground">
              Execution {execution.id.slice(0, 8)} · Updated {timeAgo(execution.updated_at)}
            </p>
          </div>
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={cancelMutation.isPending}
          onClick={() => cancelMutation.mutate(execution.id)}
        >
          Cancel run
        </Button>
      </div>
    );
  }

  if (status === "pending_approval") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning-soft p-4 text-sm">
        <div className="flex items-center gap-3">
          <ShieldCheck className="size-4 shrink-0 text-warning" />
          <div>
            <p className="font-semibold text-foreground">Waiting for your approval</p>
            <p className="text-xs text-muted-foreground">
              Campaign plan is ready for review. Performance Optimization will run after you approve.
            </p>
          </div>
        </div>
        <Button asChild size="sm">
          <Link to={"/approvals" as never}>Review in Approval Center</Link>
        </Button>
      </div>
    );
  }

  if (status === "failed") {
    return (
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-danger/30 bg-danger-soft p-4 text-sm">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" />
          <div>
            <p className="font-semibold text-danger">Workflow failed</p>
            <p className="text-foreground">
              {execution.error_message || "One or more required agents failed during execution."}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Execution {execution.id} · Successful upstream outputs were preserved. Inspect each agent below.
            </p>
          </div>
        </div>
        <Button size="sm" variant="outline" onClick={openDialog}>
          Start new plan
        </Button>
      </div>
    );
  }

  if (status === "cancelled") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/60 p-4 text-sm">
        <div className="flex items-center gap-3">
          <XCircle className="size-4 shrink-0 text-muted-foreground" />
          <div>
            <p className="font-semibold text-foreground">Workflow cancelled / rejected</p>
            <p className="text-xs text-muted-foreground">
              Execution {execution.id} · {execution.error_message || "Campaign execution was not authorized, so no external actions ran."}
            </p>
          </div>
        </div>
        <Button size="sm" variant="outline" onClick={openDialog}>
          New Growth Plan
        </Button>
      </div>
    );
  }

  const snapshotFailed = Array.isArray(execution.state_snapshot?.["failed_tasks"])
    ? (execution.state_snapshot["failed_tasks"] as unknown[]).map(String)
    : [];
  const resultsFailed = Object.entries(execution.agent_results ?? {})
    .filter(([, val]) => Boolean(val && typeof val === "object" && (val as Record<string, unknown>)["status"] === "failed"))
    .map(([key]) => key);
  const failedAgents = Array.from(new Set([...snapshotFailed, ...resultsFailed]));

  if (failedAgents.length > 0 || Boolean(execution.error_message)) {
    return (
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
          <div>
            <p className="font-semibold text-foreground">
              Workflow completed with failed agent{failedAgents.length === 1 ? "" : "s"}
              {failedAgents.length > 0 ? `: ${failedAgents.join(", ")}` : ""}
            </p>
            <p className="text-xs text-muted-foreground">
              {execution.error_message || "Some specialist agents failed; check individual agent reports below."}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Clock3 className="size-3.5" /> Run {execution.id}
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-success/30 bg-success-soft p-4 text-sm">
      <div className="flex items-center gap-3">
        <CheckCircle2 className="size-4 shrink-0 text-success" />
        <div>
          <p className="font-semibold text-foreground">Workflow completed</p>
          <p className="text-xs text-muted-foreground">
            Completed {timeAgo(execution.completed_at || execution.updated_at)}
          </p>
        </div>
      </div>
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Clock3 className="size-3.5" /> Run {execution.id}
      </span>
    </div>
  );
}

