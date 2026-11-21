import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Bot, CheckCircle2, Clock3, ListTodo, ShieldCheck, Target } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import { AgentAvatar } from "@/components/agents/agent-avatar";
import { agentShortNames } from "@/components/agents/agent-meta";
import { OperationsTable } from "@/components/agents/operations-table";
import { ActivityFeed } from "@/components/shared/activity-feed";
import { SampleDataBadge } from "@/components/shared/sample-data-badge";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { LevelMeter } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { currentUser } from "@/data/workspace";
import { cn } from "@/lib/utils";
import { queries } from "@/services/api";
import { useAppStore, usePendingApprovals, useWorkspace } from "@/store/app-store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Overview — GrowthPilot AI" },
      { name: "description", content: "Monitor your AI growth team: active operations, growth performance, opportunities and approvals at a glance." },
      { property: "og:title", content: "Overview — GrowthPilot AI" },
      { property: "og:description", content: "Your autonomous AI growth team at a glance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(queries.overview()),
  component: Overview,
});

const trendConfig = {
  traffic: { label: "Website visits", color: "var(--chart-1)" },
  visibility: { label: "Search visibility %", color: "var(--chart-2)" },
  engagement: { label: "Engagement rate %", color: "var(--chart-3)" },
  reach: { label: "Reach", color: "var(--chart-2)" },
  conversions: { label: "Conversions", color: "var(--chart-1)" },
  value: { label: "New customers", color: "var(--chart-1)" },
} satisfies ChartConfig;

const agentStatusDot = {
  running: "bg-primary",
  waiting: "bg-warning",
  error: "bg-danger",
  completed: "bg-success",
  idle: "bg-muted-foreground",
};

function Overview() {
  const { data } = useSuspenseQuery(queries.overview());
  const { state } = useAppStore();
  const workspace = useWorkspace();
  const pending = usePendingApprovals();

  const activeTasks = state.tasks.filter((t) => ["running", "retrying", "waiting_approval", "queued"].includes(t.status));
  const completedTasks = state.tasks.filter((t) => t.status === "completed");
  const liveOps = state.tasks
    .filter((t) => ["running", "retrying", "waiting_approval", "failed", "queued"].includes(t.status))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Welcome + objective */}
      <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
        <div className="space-y-1.5">
          <p className="text-sm text-muted-foreground">Welcome back, {currentUser.name.split(" ")[0]}</p>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight">{workspace.name}</h1>
            <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
              {workspace.category}
            </span>
            <SampleDataBadge />
          </div>
          <p className="text-sm text-muted-foreground">
            Your AI team completed {completedTasks.length} tasks and is working on {activeTasks.length} more.
          </p>
        </div>
        <Link
          to="/strategy"
          className="surface surface-interactive flex max-w-md items-center gap-3 px-4 py-3"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
            <Target className="size-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Current growth objective</span>
            <span className="line-clamp-2 text-sm font-medium text-foreground">{workspace.objective}</span>
          </span>
          <ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground" />
        </Link>
      </div>

      {/* Team strip */}
      <div className="surface flex items-center gap-4 overflow-x-auto px-4 py-3">
        <span className="shrink-0 text-xs font-medium text-muted-foreground">AI team</span>
        <div className="flex items-center gap-1">
          {state.agents.map((a) => (
            <Link
              key={a.id}
              to="/agents/$agentId"
              params={{ agentId: a.id }}
              className="group flex shrink-0 items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted"
              title={`${a.name}: ${a.currentTask}`}
            >
              <span className="relative">
                <AgentAvatar agentId={a.id} size="sm" />
                <span className={cn("absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-card", agentStatusDot[a.status])} />
              </span>
              <span className="hidden text-xs font-medium xl:inline">{agentShortNames[a.id]}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Counters */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total AI agents" value={state.agents.length} icon={Bot} hint={`${state.agents.filter((a) => a.status === "running").length} running now`} to="/agents" />
        <StatCard label="Active tasks" value={activeTasks.length} icon={ListTodo} hint="Across all agents" to="/activity" />
        <StatCard label="Completed tasks" value={completedTasks.length} icon={CheckCircle2} hint="This planning cycle" to="/activity" />
        <StatCard
          label="Pending approvals"
          value={pending.length}
          icon={ShieldCheck}
          tone={pending.length ? "warning" : "primary"}
          hint={pending.length ? "Waiting on you" : "All clear"}
          to="/approvals"
        />
      </div>

      {/* Growth performance */}
      <SectionCard
        title="Growth performance"
        description="Six-month trend across the channels your AI team manages"
        action={
          <Button asChild variant="ghost" size="sm">
            <Link to="/analytics">
              Full analytics <ArrowRight />
            </Link>
          </Button>
        }
      >
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {data.kpis.map((k) => (
            <div key={k.id} className="rounded-lg border bg-muted/30 p-3">
              <p className="text-xs text-muted-foreground">{k.label}</p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="tabular text-lg font-semibold">{k.value}</span>
                <span className={cn("tabular text-xs font-medium", k.change >= 0 ? "text-success" : "text-danger")}>
                  {k.change >= 0 ? "+" : ""}
                  {k.change}%
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">{k.hint}</p>
            </div>
          ))}
        </div>

        <Tabs defaultValue="traffic" className="mt-5">
          <TabsList className="flex h-auto w-full flex-wrap justify-start sm:w-auto">
            <TabsTrigger value="traffic">Website traffic</TabsTrigger>
            <TabsTrigger value="visibility">Search visibility</TabsTrigger>
            <TabsTrigger value="engagement">Social engagement</TabsTrigger>
            <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
            <TabsTrigger value="acquisition">Acquisition</TabsTrigger>
          </TabsList>
          <TabsContent value="traffic">
            <ChartContainer config={trendConfig} className="aspect-auto h-64 w-full">
              <AreaChart data={data.trend} margin={{ left: -12, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="fillTraffic" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-traffic)" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="var(--color-traffic)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={48} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Area dataKey="traffic" type="monotone" stroke="var(--color-traffic)" strokeWidth={2} fill="url(#fillTraffic)" />
              </AreaChart>
            </ChartContainer>
          </TabsContent>
          <TabsContent value="visibility">
            <ChartContainer config={trendConfig} className="aspect-auto h-64 w-full">
              <LineChart data={data.trend} margin={{ left: -12, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={48} unit="%" />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line dataKey="visibility" type="monotone" stroke="var(--color-visibility)" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ChartContainer>
          </TabsContent>
          <TabsContent value="engagement">
            <ChartContainer config={trendConfig} className="aspect-auto h-64 w-full">
              <BarChart data={data.trend} margin={{ left: -12, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={48} unit="%" />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="engagement" fill="var(--color-engagement)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </TabsContent>
          <TabsContent value="campaigns">
            <ChartContainer config={trendConfig} className="aspect-auto h-64 w-full">
              <BarChart data={data.campaignPerformance} margin={{ left: -12, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} />
                <YAxis yAxisId="reach" tickLine={false} axisLine={false} width={48} />
                <YAxis yAxisId="conv" orientation="right" tickLine={false} axisLine={false} width={32} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar yAxisId="reach" dataKey="reach" fill="var(--color-reach)" radius={[4, 4, 0, 0]} />
                <Bar yAxisId="conv" dataKey="conversions" fill="var(--color-conversions)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </TabsContent>
          <TabsContent value="acquisition">
            <ChartContainer config={trendConfig} className="aspect-auto h-64 w-full">
              <BarChart data={data.channels} layout="vertical" margin={{ left: 24, right: 16, top: 8 }}>
                <CartesianGrid horizontal={false} />
                <XAxis type="number" tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} width={100} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="value" fill="var(--color-value)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ChartContainer>
          </TabsContent>
        </Tabs>
      </SectionCard>

      <div className="grid gap-6 xl:grid-cols-3">
        <SectionCard
          className="xl:col-span-2"
          title="Active AI operations"
          description="What your agents are working on right now"
          action={
            <Button asChild variant="ghost" size="sm">
              <Link to="/agents">
                All agents <ArrowRight />
              </Link>
            </Button>
          }
        >
          <OperationsTable tasks={liveOps} />
        </SectionCard>

        <SectionCard
          title="Recent activity"
          description="Latest events from your AI team"
          action={
            <Button asChild variant="ghost" size="sm">
              <Link to="/activity">
                Logs <ArrowRight />
              </Link>
            </Button>
          }
        >
          <ActivityFeed events={state.activity.slice(0, 6)} compact />
        </SectionCard>
      </div>

      <SectionCard
        title="Growth opportunities"
        description="Prioritized by your Strategy Agent from research, audit and SEO findings"
        action={
          <Button asChild variant="ghost" size="sm">
            <Link to="/strategy">
              Review strategy <ArrowRight />
            </Link>
          </Button>
        }
      >
        <ul className="divide-y">
          {data.opportunities.map((op, i) => (
            <li key={op.id}>
              <Link to={op.route} className="group -mx-2 flex flex-col gap-3 rounded-lg px-2 py-3.5 transition-colors hover:bg-muted/50 md:flex-row md:items-center">
                <span className="tabular grid size-7 shrink-0 place-items-center rounded-md bg-muted font-mono text-xs text-muted-foreground">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium group-hover:text-primary">{op.title}</p>
                    <span className="text-xs text-muted-foreground">{op.category}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{op.description}</p>
                </div>
                <div className="flex shrink-0 items-center gap-4">
                  <LevelMeter label="Impact" value={op.impact} />
                  <LevelMeter label="Effort" value={op.effort} invert />
                  <span className="hidden items-center gap-1.5 text-xs text-muted-foreground lg:flex">
                    <AgentAvatar agentId={op.sourceAgent} size="sm" className="size-5 [&_svg]:size-3" />
                    {agentShortNames[op.sourceAgent]}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </SectionCard>

      {pending.length > 0 && (
        <Link
          to="/approvals"
          className="surface surface-interactive flex items-center gap-3 border-warning/30 bg-warning-soft px-4 py-3"
        >
          <Clock3 className="size-4 text-warning" />
          <span className="text-sm">
            <span className="font-medium">{pending.length} actions are waiting for your approval.</span>{" "}
            <span className="text-muted-foreground">Agents never publish or spend without your sign-off.</span>
          </span>
          <ArrowRight className="ml-auto size-4 text-muted-foreground" />
        </Link>
      )}
    </div>
  );
}
