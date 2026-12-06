import { createFileRoute } from "@tanstack/react-router";

import { AgentOutputView } from "@/components/agents/agent-output-view";
import { PageHeader } from "@/components/shared/page-header";
import { WorkflowStatusBanner } from "@/components/shared/workflow-status-banner";
import { getBackendAgentOutput } from "@/hooks/use-agent-execution";
import { useWorkflowExecution, useWorkflowExecutions } from "@/hooks/use-workflow";
import { useWorkspace } from "@/store/app-store";

export const Route = createFileRoute("/audit")({
  head: () => ({
    meta: [
      { title: "Business Audit — GrowthPilot AI" },
      { name: "description", content: "Website health, visibility and digital presence audit." },
      { property: "og:title", content: "Business Audit — GrowthPilot AI" },
      { property: "og:description", content: "Digital presence audit from your Business Audit Agent." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuditPage,
});

function AuditPage() {
  const workspace = useWorkspace();
  const { mostRecent, error } = useWorkflowExecutions(workspace?.id ?? null);
  const { execution } = useWorkflowExecution(mostRecent?.id ?? null);
  const currentExecution = execution ?? mostRecent;
  const output = getBackendAgentOutput(currentExecution, "business-audit");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Business Audit"
        eyebrow="Business Audit Agent"
        description="Digital presence strengths, weaknesses, conversion gaps, and branding findings based on your supplied business profile."
      />

      <WorkflowStatusBanner execution={currentExecution} error={error} />

      <AgentOutputView
        output={output}
        execution={currentExecution}
        emptyTitle="No audit available"
        emptyDescription="Create a growth plan to have your Business Audit Agent review your business profile and online presence."
      />
    </div>
  );
}
