import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";

import { AgentOutputView } from "@/components/agents/agent-output-view";
import { PageHeader } from "@/components/shared/page-header";
import { WorkflowStatusBanner } from "@/components/shared/workflow-status-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getBackendAgentOutput } from "@/hooks/use-agent-execution";
import { useWorkflowExecution, useWorkflowExecutions } from "@/hooks/use-workflow";
import { useWorkspace } from "@/store/app-store";

export const Route = createFileRoute("/campaigns/")({
  head: () => ({
    meta: [
      { title: "Campaigns — GrowthPilot AI" },
      { name: "description", content: "Campaigns prepared by your Campaign Execution Agent." },
      { property: "og:title", content: "Campaigns — GrowthPilot AI" },
      { property: "og:description", content: "Plan, approve and review marketing campaign drafts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CampaignsPage,
});

function CampaignsPage() {
  const workspace = useWorkspace();
  const { mostRecent, error } = useWorkflowExecutions(workspace?.id ?? null);
  const { execution } = useWorkflowExecution(mostRecent?.id ?? null);
  const currentExecution = execution ?? mostRecent;
  const output = getBackendAgentOutput(currentExecution, "campaign");

  const approvalStatus = String(
    currentExecution?.state_snapshot?.["approval_status"] ?? "not_required",
  );

  const stageLabel =
    currentExecution?.status === "pending_approval"
      ? { text: "Awaiting human approval", variant: "warning" as const }
      : approvalStatus === "approved"
        ? { text: "Plan approved (no external channel auto-publish connected)", variant: "success" as const }
        : approvalStatus === "rejected"
          ? { text: "Rejected — unexecuted", variant: "danger" as const }
          : { text: "Draft plan", variant: "muted" as const };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campaigns"
        eyebrow="Campaign Execution Agent"
        description="Campaign execution plans require explicit human approval before any publishing, messaging, or spend."
        {...(currentExecution?.status === "pending_approval"
          ? {
              actions: (
                <Button asChild size="sm">
                  <Link to={"/approvals" as never}>
                    <ShieldCheck /> Review in Approval Center
                  </Link>
                </Button>
              ),
            }
          : {})}
      />

      <WorkflowStatusBanner execution={currentExecution} error={error} />

      <AgentOutputView
        output={output}
        execution={currentExecution}
        emptyTitle="No campaign plans available"
        emptyDescription="Create a growth plan to have your Campaign Execution Agent prepare a campaign plan for approval."
        extraBanner={
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
            <span>
              Prepared campaign plans distinguish drafts from authorized execution. No external ad platforms or social publishing integrations are connected.
            </span>
            <Badge variant={stageLabel.variant}>{stageLabel.text}</Badge>
          </div>
        }
      />
    </div>
  );
}
