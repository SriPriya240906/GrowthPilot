import { createFileRoute } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";

import { useGrowthPlanDialog } from "@/components/growth-plan/growth-plan-context";
import { ActivityFeed } from "@/components/shared/activity-feed";
import { NoDataState } from "@/components/shared/no-data-state";
import { PageHeader } from "@/components/shared/page-header";
import { SectionCard } from "@/components/shared/section-card";
import { WorkflowStatusBanner } from "@/components/shared/workflow-status-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useWorkflowExecutions } from "@/hooks/use-workflow";
import { formatDateTime } from "@/lib/format";
import { useAppStore, useWorkspace } from "@/store/app-store";

export const Route = createFileRoute("/activity")({
  head: () => ({
    meta: [
      { title: "Activity Logs — GrowthPilot AI" },
      { name: "description", content: "Inspect real-time LangGraph workflow runs and agent execution events." },
    ],
  }),
  component: ActivityLogsPage,
});

function ActivityLogsPage() {
  const { state } = useAppStore();
  const workspace = useWorkspace();
  const { openDialog } = useGrowthPlanDialog();
  const { executions, mostRecent, error } = useWorkflowExecutions(workspace?.id ?? null);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Logs"
        eyebrow="Execution History"
        description="Real-time LangGraph workflow runs, checkpoint transitions, and agent execution events."
      />

      <WorkflowStatusBanner execution={mostRecent} error={error} />

      {executions.length === 0 && state.activity.length === 0 ? (
        <NoDataState
          title="No workflow executions recorded"
          description="Start a growth plan to track every Orchestrator and specialist step."
          {...(workspace
            ? {
                action: (
                  <Button onClick={openDialog}>
                    <Sparkles /> Create Growth Plan
                  </Button>
                ),
              }
            : {})}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <SectionCard title="Recent execution events">
            <ActivityFeed events={state.activity} />
          </SectionCard>

          <SectionCard title="Workflow runs" description={`${executions.length} execution${executions.length === 1 ? "" : "s"}`}>
            <div className="space-y-3">
              {executions.map((exec) => (
                <div key={exec.id} className="rounded-lg border p-3 text-sm space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-muted-foreground">
                      {exec.id.slice(0, 8)}
                    </span>
                    <Badge
                      variant={
                        exec.status === "completed"
                          ? "success"
                          : exec.status === "failed"
                            ? "danger"
                            : exec.status === "pending_approval"
                              ? "warning"
                              : exec.status === "running"
                                ? "primary"
                                : "muted"
                      }
                    >
                      {exec.status.replaceAll("_", " ")}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Created {formatDateTime(exec.created_at)}
                    {exec.completed_at ? ` · Finished ${formatDateTime(exec.completed_at)}` : ""}
                  </p>
                  {exec.error_message && (
                    <p className="text-xs text-danger">{exec.error_message}</p>
                  )}
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      )}
    </div>
  );
}
