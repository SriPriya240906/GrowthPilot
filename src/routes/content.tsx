import { createFileRoute } from "@tanstack/react-router";

import { AgentOutputView } from "@/components/agents/agent-output-view";
import { PageHeader } from "@/components/shared/page-header";
import { WorkflowStatusBanner } from "@/components/shared/workflow-status-banner";
import { Badge } from "@/components/ui/badge";
import { getBackendAgentOutput } from "@/hooks/use-agent-execution";
import { useWorkflowExecution, useWorkflowExecutions } from "@/hooks/use-workflow";
import { useWorkspace } from "@/store/app-store";

export const Route = createFileRoute("/content")({
  head: () => ({
    meta: [
      { title: "Content Studio — GrowthPilot AI" },
      { name: "description", content: "AI-generated marketing copy and social media content drafts." },
      { property: "og:title", content: "Content Studio — GrowthPilot AI" },
      { property: "og:description", content: "Review AI-generated content drafts aligned with your strategy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ContentPage,
});

function ContentPage() {
  const workspace = useWorkspace();
  const { mostRecent, error } = useWorkflowExecutions(workspace?.id ?? null);
  const { execution } = useWorkflowExecution(mostRecent?.id ?? null);
  const currentExecution = execution ?? mostRecent;
  const output = getBackendAgentOutput(currentExecution, "content");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Content Studio"
        eyebrow="Content Creation Agent"
        description="Marketing copy, social media drafts, and campaign messaging generated from your approved strategy."
      />

      <WorkflowStatusBanner execution={currentExecution} error={error} />

      <AgentOutputView
        output={output}
        execution={currentExecution}
        emptyTitle="No content drafts available"
        emptyDescription="Create a growth plan to have your Content Creation Agent generate brand-aligned content drafts."
        extraBanner={
          <div className="flex items-center justify-between rounded-xl border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
            <span>All generated content remains in draft status — nothing is published automatically.</span>
            <Badge variant="muted">Drafts only</Badge>
          </div>
        }
      />
    </div>
  );
}
