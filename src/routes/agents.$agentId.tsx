import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft, CheckCircle2, Gauge, ListChecks, RotateCw, Timer } from "lucide-react";
import { toast } from "sonner";

import { AgentAvatar } from "@/components/agents/agent-avatar";
import { agentShortNames } from "@/components/agents/agent-meta";
import { ActivityFeed } from "@/components/shared/activity-feed";
import { SampleDataBadge } from "@/components/shared/sample-data-badge";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { agents } from "@/data/agents";
import { formatDateTime, timeAgo } from "@/lib/format";
import { queries } from "@/services/api";
import { useAppStore } from "@/store/app-store";

export const Route = createFileRoute("/agents/$agentId")({
  loader: ({ context, params }) => {
    const agent = agents.find((a) => a.id === params.agentId);
    if (!agent) throw notFound();
    return context.queryClient.ensureQueryData(queries.agentOutputs()).then(() => ({ name: agent.name, purpose: agent.purpose }));
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData ? `${loaderData.name} — GrowthPilot AI` : "Agent — GrowthPilot AI" },
      { name: "description", content: loaderData?.purpose ?? "AI agent details, task history and outputs." },
      { property: "og:title", content: loaderData ? `${loaderData.name} — GrowthPilot AI` : "Agent — GrowthPilot AI" },
      { property: "og:description", content: loaderData?.purpose ?? "AI agent details, task history and outputs." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  notFoundComponent: () => (
    <EmptyState
      title="Agent not found"
      description="This agent doesn't exist in your workspace."
      action={
        <Button asChild variant="outline" size="sm">
          <Link to="/agents">Back to agents</Link>
        </Button>
      }
    />
  ),
  component: AgentDetail,
});

function AgentDetail() {
  const { agentId } = Route.useParams();
  const { state } = useAppStore();
  const { data: outputs } = useSuspenseQuery(queries.agentOutputs());
  const agent = state.agents.find((a) => a.id === agentId)!;
  const tasks = state.tasks.filter((t) => t.agentId === agent.id);
  const current = tasks.find((t) => ["running", "retrying", "waiting_approval", "queued"].includes(t.status));
  const errors = tasks.filter((t) => t.status === "failed" || t.status === "retrying");
  const agentOutputs = outputs.filter((o) => o.agentId === agent.id);
  const activity = state.activity.filter((e) => e.agentId === agent.id);
  const delegated = agent.id === "orchestrator" ? state.tasks.filter((t) => t.delegatedBy === "orchestrator") : [];

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/agents">
          <ArrowLeft /> All agents
        </Link>
      </Button>

      <div className="surface flex flex-col gap-5 p-5 md:flex-row md:items-start">
        <AgentAvatar agentId={agent.id} size="lg" className="size-14" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">{agent.name}</h1>
            <StatusBadge kind="agent" value={agent.status} />
            <SampleDataBadge />
          </div>
          <p className="max-w-2xl text-sm text-muted-foreground">{agent.purpose}</p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {agent.capabilities.map((c) => (
              <Badge key={c} variant="outline" className="font-normal">
                {c}
              </Badge>
            ))}
          </div>
        </div>
        {agent.status === "error" && (
          <Button
            variant="outline"
            onClick={() =>
              toast("Retry needs a connected data source", {
                description: "Connect an analytics integration in Settings, then the Orchestrator will retry automatically.",
              })
            }
          >
            <RotateCw /> Retry task
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Tasks completed" value={agent.tasksCompleted} icon={ListChecks} />
        <StatCard label="Success rate" value={`${agent.successRate}%`} icon={CheckCircle2} />
        <StatCard label="Avg. duration" value={`${agent.avgDurationMin} min`} icon={Timer} />
        <StatCard label="Last execution" value={timeAgo(agent.lastExecution)} icon={Gauge} hint={formatDateTime(agent.lastExecution)} />
      </div>

      <SectionCard title="Execution status" description="What this agent is doing right now">
        {current ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium">{current.title}</p>
              <StatusBadge kind="task" value={current.status} />
            </div>
            <Progress value={current.progress} className="h-2" />
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>{current.progress}% complete</span>
              <span>Started {formatDateTime(current.startedAt)}</span>
              {current.delegatedBy && <span>Delegated by {agentShortNames[current.delegatedBy]}</span>}
              {current.output && <span>{current.output}</span>}
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{agent.currentTask}</p>
        )}
      </SectionCard>

      <Tabs defaultValue="history">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="history">Task history ({tasks.length})</TabsTrigger>
          <TabsTrigger value="outputs">Outputs ({agentOutputs.length})</TabsTrigger>
          <TabsTrigger value="errors">Errors ({errors.length})</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          {delegated.length > 0 && <TabsTrigger value="delegation">Delegation ({delegated.length})</TabsTrigger>}
        </TabsList>

        <TabsContent value="history" className="mt-4">
          <SectionCard>
            {tasks.length === 0 ? (
              <EmptyState title="No tasks yet" />
            ) : (
              <ul className="divide-y">
                {tasks.map((t) => (
                  <li key={t.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 md:flex-row md:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{t.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(t.startedAt)}
                        {t.output && ` · ${t.output}`}
                        {t.retries ? ` · ${t.retries} retries` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Progress value={t.progress} className="h-1.5 w-20" />
                      <StatusBadge kind="task" value={t.status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="outputs" className="mt-4">
          {agentOutputs.length === 0 ? (
            <EmptyState title="No outputs yet" description="Reports, drafts and datasets this agent produces will appear here." />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {agentOutputs.map((o) => (
                <div key={o.id} className="surface p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="primary">{o.kind}</Badge>
                    <span className="text-xs text-muted-foreground">{formatDateTime(o.createdAt)}</span>
                  </div>
                  <p className="mt-2 text-sm font-medium">{o.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{o.summary}</p>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="errors" className="mt-4">
          {errors.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="No errors" description="This agent has no failed or retrying tasks." />
          ) : (
            <div className="space-y-3">
              {errors.map((t) => (
                <div key={t.id} className="surface flex gap-3 border-danger/25 p-4">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium">{t.title}</p>
                      <StatusBadge kind="task" value={t.status} />
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{t.error}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t.retries ?? 0} retries · last attempt {timeAgo(t.updatedAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="activity" className="mt-4">
          <SectionCard>
            <ActivityFeed events={activity} />
          </SectionCard>
        </TabsContent>

        {delegated.length > 0 && (
          <TabsContent value="delegation" className="mt-4">
            <SectionCard title="Tasks delegated by the Orchestrator">
              <ul className="divide-y">
                {delegated.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                    <AgentAvatar agentId={t.agentId} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{t.title}</p>
                      <p className="text-xs text-muted-foreground">{agentShortNames[t.agentId]}</p>
                    </div>
                    <StatusBadge kind="task" value={t.status} />
                  </li>
                ))}
              </ul>
            </SectionCard>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
