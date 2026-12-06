import { createFileRoute, Link } from "@tanstack/react-router";
import { useUser } from "@clerk/tanstack-react-start";
import { ArrowRight, Bot, CheckCircle2, ListTodo, ShieldCheck, Sparkles, Target } from "lucide-react";

import { AgentAvatar } from "@/components/agents/agent-avatar";
import { agentShortNames } from "@/components/agents/agent-meta";
import { useGrowthPlanDialog } from "@/components/growth-plan/growth-plan-context";
import { ActivityFeed } from "@/components/shared/activity-feed";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { WorkflowStatusBanner } from "@/components/shared/workflow-status-banner";
import { Button } from "@/components/ui/button";
import { DEFAULT_AGENTS } from "@/hooks/use-agent-execution";
import { useWorkflowExecutions } from "@/hooks/use-workflow";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAppStore, usePendingApprovals, useWorkspace } from "@/store/app-store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Overview — GrowthPilot AI" },
      {
        name: "description",
        content:
          "Monitor your AI growth team: active operations, growth performance, opportunities and approvals at a glance.",
      },
      { property: "og:title", content: "Overview — GrowthPilot AI" },
      { property: "og:description", content: "Your autonomous AI growth team at a glance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Overview,
});

const agentStatusDot = {
  running: "bg-primary",
  queued: "bg-info",
  waiting: "bg-warning",
  error: "bg-danger",
  completed: "bg-success",
  idle: "bg-muted-foreground",
  skipped: "bg-muted-foreground",
};

function Overview() {
  const { state } = useAppStore();
  const workspace = useWorkspace();
  const pending = usePendingApprovals();
  const { isLoaded, user } = useUser();
  const { openDialog } = useGrowthPlanDialog();
  const { mostRecent: execution, error: executionsError } = useWorkflowExecutions(
    workspace?.id ?? null,
  );

  if (!workspace) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
        <div>
          <h1 className="text-2xl font-semibold">Welcome to GrowthPilot</h1>
          <p className="text-sm text-muted-foreground">Create your first business to get started</p>
        </div>
        <Button asChild>
          <Link to="/settings">Create Business</Link>
        </Button>
      </div>
    );
  }

  const firstName =
    user?.firstName ||
    user?.fullName?.trim().split(/\s+/)[0] ||
    user?.username ||
    "there";

  const agents = state.agents.length > 0 ? state.agents : DEFAULT_AGENTS;
  const activeAgents = agents.filter((a) => a.status === "running" || a.status === "queued");
  const completedAgents = agents.filter((a) => a.status === "completed");
  const failedAgents = agents.filter((a) => a.status === "error");

  return (
    <div className="space-y-6">
      {/* Welcome + objective */}
      <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
        <div className="space-y-1.5">
          <p className="text-sm text-muted-foreground">
            {isLoaded ? `Welcome back, ${firstName}` : "Welcome back"}
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight">{workspace.name}</h1>
            <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
              {workspace.category}
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            {execution
              ? `${completedAgents.length} of ${agents.length} agents completed · ${activeAgents.length} active or queued${failedAgents.length > 0 ? ` · ${failedAgents.length} failed` : ""}`
              : "No workflow execution yet. Create a growth plan to launch your eight specialized AI agents."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {workspace.objective && execution && (
            <Link
              to="/strategy"
              className="surface surface-interactive flex max-w-md items-center gap-3 px-4 py-3"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
                <Target className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Current growth objective
                </span>
                <span className="line-clamp-2 text-sm font-medium text-foreground">
                  {workspace.objective}
                </span>
              </span>
              <ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground" />
            </Link>
          )}
          <Button onClick={openDialog}>
            <Sparkles /> New Growth Plan
          </Button>
        </div>
      </div>

      <WorkflowStatusBanner execution={execution} error={executionsError} />

      {/* Team strip (all 8 agents) */}
      <div className="surface flex items-center gap-4 overflow-x-auto px-4 py-3">
        <span className="shrink-0 text-xs font-medium text-muted-foreground">AI team</span>
        <div className="flex items-center gap-1">
          {agents.map((a) => (
            <Link
              key={a.id}
              to="/agents/$agentId"
              params={{ agentId: a.id }}
              className="group flex shrink-0 items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted"
              title={`${a.name}: ${a.currentTask}`}
            >
              <span className="relative">
                <AgentAvatar agentId={a.id} size="sm" />
                <span
                  className={cn(
                    "absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-card",
                    agentStatusDot[a.status],
                  )}
                />
              </span>
              <span className="hidden text-xs font-medium xl:inline">
                {agentShortNames[a.id]}
              </span>
            </Link>
          ))}
        </div>
      </div>

      {/* Counters */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Specialized AI agents"
          value={agents.length}
          icon={Bot}
          hint={`${agents.filter((a) => a.status === "running").length} running now`}
          to="/agents"
        />
        <StatCard
          label="Active / queued stages"
          value={activeAgents.length}
          icon={ListTodo}
          hint="Across current workflow"
          to="/agents"
        />
        <StatCard
          label="Completed agents"
          value={completedAgents.length}
          icon={CheckCircle2}
          hint={execution ? `Run ${execution.id.slice(0, 8)}` : "No run yet"}
          to="/agents"
        />
        <StatCard
          label="Pending approvals"
          value={pending.length}
          icon={ShieldCheck}
          tone={pending.length > 0 ? "warning" : "default"}
          hint={pending.length > 0 ? "Requires your sign-off" : "No pending decisions"}
          to={"/approvals" as never}
        />
      </div>

      {!execution && !executionsError && (
        <SectionCard
          title="Start your first multi-agent growth workflow"
          description="Your Orchestrator coordinates parallel market research, business audit, and SEO/GEO analysis before generating strategy, content, and approval-gated campaigns."
        >
          <Button onClick={openDialog}>
            <Sparkles /> Create a Growth Plan
          </Button>
        </SectionCard>
      )}

      {/* Pending Approvals */}
      {pending.length > 0 && (
        <SectionCard
          title="Pending Approvals"
          description={`${pending.length} request${pending.length !== 1 ? "s" : ""} awaiting your decision`}
          action={
            <Button asChild size="sm" variant="outline">
              <Link to={"/approvals" as never}>Open Approval Center</Link>
            </Button>
          }
        >
          <div className="space-y-3">
            {pending.map((approval) => (
              <div
                key={approval.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium">{approval.title}</p>
                    <StatusBadge kind="approval" value={approval.status} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Requested {timeAgo(approval.requestedAt)} · {approval.reason}
                  </p>
                </div>
                <Button asChild size="sm">
                  <Link to={"/approvals" as never}>Review & Decide</Link>
                </Button>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {/* Activity */}
      {state.activity.length > 0 && (
        <SectionCard
          title="Recent Activity"
          action={
            <Button asChild size="sm" variant="ghost">
              <Link to={"/activity" as never}>View all</Link>
            </Button>
          }
        >
          <ActivityFeed events={state.activity.slice(0, 10)} />
        </SectionCard>
      )}
    </div>
  );
}
