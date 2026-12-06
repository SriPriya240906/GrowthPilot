import { createFileRoute } from "@tanstack/react-router";

import { AgentOutputView } from "@/components/agents/agent-output-view";
import { PageHeader } from "@/components/shared/page-header";
import { WorkflowStatusBanner } from "@/components/shared/workflow-status-banner";
import { getBackendAgentOutput } from "@/hooks/use-agent-execution";
import { useWorkflowExecution, useWorkflowExecutions } from "@/hooks/use-workflow";
import { useWorkspace } from "@/store/app-store";

export const Route = createFileRoute("/strategy")({
  head: () => ({
    meta: [
      { title: "Growth Strategy — GrowthPilot AI" },
      { name: "description", content: "Research-backed, prioritized growth strategies with rationale and KPIs." },
      { property: "og:title", content: "Growth Strategy — GrowthPilot AI" },
      { property: "og:description", content: "Review your AI-built growth strategy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StrategyPage,
});

function StrategyPage() {
  const workspace = useWorkspace();
  const { mostRecent, error } = useWorkflowExecutions(workspace?.id ?? null);
  const { execution } = useWorkflowExecution(mostRecent?.id ?? null);
  const currentExecution = execution ?? mostRecent;
  const output = getBackendAgentOutput(currentExecution, "strategy");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Growth Strategy"
        eyebrow="Strategy Agent"
        description="Prioritized growth strategy synthesizing Market Research, Business Audit, and SEO/GEO findings."
      />

      <WorkflowStatusBanner execution={currentExecution} error={error} />

      <AgentOutputView
        output={output}
        execution={currentExecution}
        emptyTitle="No strategy available"
        emptyDescription="Create a growth plan to have your Strategy Agent build a prioritized growth roadmap."
      />
    </div>
  );
}
