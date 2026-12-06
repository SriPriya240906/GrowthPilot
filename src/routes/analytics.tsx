import { createFileRoute } from "@tanstack/react-router";
import { Info } from "lucide-react";

import { AgentOutputView } from "@/components/agents/agent-output-view";
import { PageHeader } from "@/components/shared/page-header";
import { WorkflowStatusBanner } from "@/components/shared/workflow-status-banner";
import { getBackendAgentOutput } from "@/hooks/use-agent-execution";
import { useWorkflowExecution, useWorkflowExecutions } from "@/hooks/use-workflow";
import { useWorkspace } from "@/store/app-store";

export const Route = createFileRoute("/analytics")({
  head: () => ({
    meta: [
      { title: "Performance Analytics — GrowthPilot AI" },
      { name: "description", content: "Performance measurement recommendations and optimization insights." },
      { property: "og:title", content: "Performance Analytics — GrowthPilot AI" },
      { property: "og:description", content: "Optimization analysis from your Performance Optimization Agent." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AnalyticsPage,
});

function AnalyticsPage() {
  const workspace = useWorkspace();
  const { mostRecent, error } = useWorkflowExecutions(workspace?.id ?? null);
  const { execution } = useWorkflowExecution(mostRecent?.id ?? null);
  const currentExecution = execution ?? mostRecent;
  const output = getBackendAgentOutput(currentExecution, "performance");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performance Analytics"
        eyebrow="Performance Optimization Agent"
        description="Measurement frameworks and optimization recommendations. Live traffic and conversion metrics are only shown when real integrations are connected."
      />

      <WorkflowStatusBanner execution={currentExecution} error={error} />

      <AgentOutputView
        output={output}
        execution={currentExecution}
        emptyTitle="No performance analysis available"
        emptyDescription="Performance Optimization runs after your campaign plan is approved in the Approval Center."
        extraBanner={
          <div className="flex items-start gap-2.5 rounded-xl border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-info" />
            <span>
              Live analytics integrations (traffic, ad spend, conversions) are not connected yet. Metrics below reflect honest agent assessment and measurement recommendations without fabricated figures.
            </span>
          </div>
        }
      />
    </div>
  );
}
