import { createFileRoute } from "@tanstack/react-router";
import { Bot, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { AgentCard } from "@/components/agents/agent-card";
import { OrchestrationMap } from "@/components/agents/orchestration-map";
import { PageHeader } from "@/components/shared/page-header";
import { SectionCard } from "@/components/shared/section-card";
import { EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AgentStatus } from "@/lib/types";
import { useAppStore } from "@/store/app-store";

export const Route = createFileRoute("/agents/")({
  head: () => ({
    meta: [
      { title: "AI Agents — GrowthPilot AI" },
      { name: "description", content: "Monitor the eight specialized AI agents that research, plan, create and optimize your business growth." },
      { property: "og:title", content: "AI Agents — GrowthPilot AI" },
      { property: "og:description", content: "Your coordinated team of specialized growth agents." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AgentsPage,
});

type Filter = "all" | AgentStatus;

function AgentsPage() {
  const { state } = useAppStore();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: state.agents.length };
    state.agents.forEach((a) => (c[a.status] = (c[a.status] ?? 0) + 1));
    return c;
  }, [state.agents]);

  const visible = state.agents.filter((a) => {
    const q = query.trim().toLowerCase();
    const matchesQuery = !q || a.name.toLowerCase().includes(q) || a.purpose.toLowerCase().includes(q) || a.currentTask.toLowerCase().includes(q);
    return matchesQuery && (filter === "all" || a.status === filter);
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Agents"
        description="Eight specialized agents work as one growth team. The Orchestrator plans and delegates, verifies every result, and retries or replans when something fails."
      />

      <SectionCard title="How your team works together" description="Live status of each agent in the workflow">
        <OrchestrationMap agents={state.agents} />
      </SectionCard>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList className="h-auto flex-wrap">
            {(["all", "running", "waiting", "completed", "error"] as const).map((f) => (
              <TabsTrigger key={f} value={f} className="capitalize">
                {f} <span className="tabular ml-1 text-muted-foreground">{counts[f] ?? 0}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="relative w-full md:w-72">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search agents or tasks" className="pl-9" aria-label="Search agents" />
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={Bot}
          title="No agents match"
          description="Try a different status or search term."
          action={
            <Button variant="outline" size="sm" onClick={() => { setFilter("all"); setQuery(""); }}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {visible.map((a) => (
            <AgentCard key={a.id} agent={a} />
          ))}
        </div>
      )}
    </div>
  );
}
