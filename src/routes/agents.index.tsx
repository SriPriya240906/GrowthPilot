import { createFileRoute } from "@tanstack/react-router";
import { Bot, Search, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";

import { AgentCard } from "@/components/agents/agent-card";
import { useGrowthPlanDialog } from "@/components/growth-plan/growth-plan-context";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/states";
import { WorkflowStatusBanner } from "@/components/shared/workflow-status-banner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AGENT_GROUPS, DEFAULT_AGENTS } from "@/hooks/use-agent-execution";
import { useWorkflowExecutions } from "@/hooks/use-workflow";
import type { AgentStatus } from "@/lib/types";
import { useAppStore, useWorkspace } from "@/store/app-store";

export const Route = createFileRoute("/agents/")({
  head: () => ({
    meta: [
      { title: "AI Agents — GrowthPilot AI" },
      {
        name: "description",
        content:
          "Monitor the eight specialized AI agents that research, plan, create and optimize your business growth.",
      },
      { property: "og:title", content: "AI Agents — GrowthPilot AI" },
      { property: "og:description", content: "Your coordinated team of specialized growth agents." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AgentsPage,
});

type Filter = "all" | AgentStatus;

const FILTER_LABELS: Record<Filter, string> = {
  all: "All",
  running: "Running",
  queued: "Queued",
  waiting: "Waiting approval",
  completed: "Completed",
  error: "Failed",
  skipped: "Skipped",
  idle: "Idle",
};

function AgentsPage() {
  const { state } = useAppStore();
  const workspace = useWorkspace();
  const { openDialog } = useGrowthPlanDialog();
  const { mostRecent: execution, error: executionsError } = useWorkflowExecutions(
    workspace?.id ?? null,
  );
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const agents = state.agents.length > 0 ? state.agents : DEFAULT_AGENTS;

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: agents.length };
    agents.forEach((a) => {
      c[a.status] = (c[a.status] ?? 0) + 1;
    });
    return c;
  }, [agents]);

  const matchesFilterAndQuery = (a: (typeof agents)[number]) => {
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.purpose.toLowerCase().includes(q) ||
      a.currentTask.toLowerCase().includes(q) ||
      (a.summary?.toLowerCase().includes(q) ?? false);
    return matchesQuery && (filter === "all" || a.status === filter);
  };

  const visibleCount = agents.filter(matchesFilterAndQuery).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Agents"
        description="Eight specialized agents coordinated by LangGraph. The Orchestrator plans and delegates, parallel specialists investigate your market, and consequential campaigns wait for your approval."
        {...(workspace
          ? {
              actions: (
                <Button onClick={openDialog} size="sm">
                  <Sparkles /> New Growth Plan
                </Button>
              ),
            }
          : {})}
      />

      <WorkflowStatusBanner execution={execution} error={executionsError} />

      {!execution && !executionsError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed bg-muted/30 p-4 text-sm">
          <div>
            <p className="font-medium text-foreground">All eight agents are currently idle</p>
            <p className="text-xs text-muted-foreground">
              {workspace
                ? `Create a growth plan for ${workspace.name} to start real multi-agent orchestration.`
                : "Select or create a business workspace in Settings before starting a workflow."}
            </p>
          </div>
          {workspace && (
            <Button size="sm" variant="outline" onClick={openDialog}>
              Create Growth Plan
            </Button>
          )}
        </div>
      )}

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList className="h-auto flex-wrap">
            {(["all", "running", "queued", "waiting", "completed", "error", "skipped", "idle"] as const).map(
              (f) => (
                <TabsTrigger key={f} value={f}>
                  {FILTER_LABELS[f]}{" "}
                  <span className="tabular ml-1 text-muted-foreground">{counts[f] ?? 0}</span>
                </TabsTrigger>
              ),
            )}
          </TabsList>
        </Tabs>
        <div className="relative w-full md:w-72">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search agents or tasks"
            className="pl-9"
            aria-label="Search agents"
          />
        </div>
      </div>

      {visibleCount === 0 ? (
        <EmptyState
          icon={Bot}
          title="No agents match"
          description="Try a different status or search term."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFilter("all");
                setQuery("");
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-8">
          {AGENT_GROUPS.map((group) => {
            const groupAgents = group.agentIds
              .map((id) => agents.find((a) => a.id === id))
              .filter((a): a is NonNullable<typeof a> => Boolean(a))
              .filter(matchesFilterAndQuery);

            if (groupAgents.length === 0) return null;

            return (
              <section key={group.id} className="space-y-3">
                <div>
                  <h2 className="text-sm font-semibold tracking-tight text-foreground">
                    {group.title}
                  </h2>
                  <p className="text-xs text-muted-foreground">{group.description}</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {groupAgents.map((a) => (
                    <AgentCard key={a.id} agent={a} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
