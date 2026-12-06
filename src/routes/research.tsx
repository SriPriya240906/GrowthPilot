import { createFileRoute } from "@tanstack/react-router";

import { AgentOutputView } from "@/components/agents/agent-output-view";
import { PageHeader } from "@/components/shared/page-header";
import { WorkflowStatusBanner } from "@/components/shared/workflow-status-banner";
import { getBackendAgentOutput } from "@/hooks/use-agent-execution";
import { useWorkflowExecution, useWorkflowExecutions } from "@/hooks/use-workflow";
import { useWorkspace } from "@/store/app-store";

export const Route = createFileRoute("/research")({
  head: () => ({
    meta: [
      { title: "Market Research — GrowthPilot AI" },
      { name: "description", content: "Competitor analysis, market trends and business benchmarking." },
      { property: "og:title", content: "Market Research — GrowthPilot AI" },
      { property: "og:description", content: "Market insights from your Research Agent." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResearchPage,
});

function ResearchPage() {
  const workspace = useWorkspace();
  const { mostRecent, error } = useWorkflowExecutions(workspace?.id ?? null);
  const { execution } = useWorkflowExecution(mostRecent?.id ?? null);
  const currentExecution = execution ?? mostRecent;
  const output = getBackendAgentOutput(currentExecution, "market-research");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Market Research"
        eyebrow="Market Research Agent"
        description="Competitor analysis, market trends, and evidence-backed opportunities retrieved via Olostep web research."
      />

      <WorkflowStatusBanner execution={currentExecution} error={error} />

      <AgentOutputView
        output={output}
        execution={currentExecution}
        emptyTitle="No market research available"
        emptyDescription="Create a growth plan to have your Market Research Agent analyze your competitive landscape."
      />
    </div>
  );
}
