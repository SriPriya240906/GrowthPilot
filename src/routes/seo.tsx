import { createFileRoute } from "@tanstack/react-router";

import { AgentOutputView } from "@/components/agents/agent-output-view";
import { PageHeader } from "@/components/shared/page-header";
import { WorkflowStatusBanner } from "@/components/shared/workflow-status-banner";
import { getBackendAgentOutput } from "@/hooks/use-agent-execution";
import { useWorkflowExecution, useWorkflowExecutions } from "@/hooks/use-workflow";
import { useWorkspace } from "@/store/app-store";

export const Route = createFileRoute("/seo")({
  head: () => ({
    meta: [
      { title: "SEO & GEO — GrowthPilot AI" },
      { name: "description", content: "Local SEO, keyword opportunities and Generative Engine Optimization analysis." },
      { property: "og:title", content: "SEO & GEO — GrowthPilot AI" },
      { property: "og:description", content: "Search visibility insights from your SEO/GEO Agent." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SeoPage,
});

function SeoPage() {
  const workspace = useWorkspace();
  const { mostRecent, error } = useWorkflowExecutions(workspace?.id ?? null);
  const { execution } = useWorkflowExecution(mostRecent?.id ?? null);
  const currentExecution = execution ?? mostRecent;
  const output = getBackendAgentOutput(currentExecution, "seo-geo");

  return (
    <div className="space-y-6">
      <PageHeader
        title="SEO & GEO Analysis"
        eyebrow="SEO/GEO Agent"
        description="Search visibility, relevant keywords, local SEO opportunities, and Generative Engine Optimization recommendations."
      />

      <WorkflowStatusBanner execution={currentExecution} error={error} />

      <AgentOutputView
        output={output}
        execution={currentExecution}
        emptyTitle="No SEO/GEO analysis available"
        emptyDescription="Create a growth plan to have your SEO/GEO Agent analyze your search and AI assistant visibility."
      />
    </div>
  );
}
