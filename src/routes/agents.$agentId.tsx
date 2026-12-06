import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowLeft,
  ClipboardList,
  Clock3,
  Inbox,
  Sparkles,
  Wrench,
} from "lucide-react";

import { AgentAvatar } from "@/components/agents/agent-avatar";
import { AgentOutputView } from "@/components/agents/agent-output-view";
import { useGrowthPlanDialog } from "@/components/growth-plan/growth-plan-context";
import { ActivityFeed } from "@/components/shared/activity-feed";
import { NoDataState } from "@/components/shared/no-data-state";
import { PageHeader } from "@/components/shared/page-header";
import { SectionCard } from "@/components/shared/section-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_AGENTS,
  extractOutputFromAgentDetail,
  getAgentTaskAssignment,
  getBackendAgentOutput,
  mapBackendDetailStatus,
} from "@/hooks/use-agent-execution";
import {
  useAgentExecutionDetail,
  useWorkflowExecution,
  useWorkflowExecutions,
} from "@/hooks/use-workflow";
import { formatDateTime, timeAgo } from "@/lib/format";
import { useAppStore, useWorkspace } from "@/store/app-store";

export const Route = createFileRoute("/agents/$agentId")({
  component: AgentDetailPage,
});

function formatContextEntries(record: Record<string, unknown> | null): [string, string][] {
  if (!record) return [];
  return Object.entries(record)
    .filter(([, value]) => value !== null && value !== undefined && value !== "")
    .map(([key, value]) => {
      if (Array.isArray(value)) {
        return [key, value.length > 0 ? value.map(String).join(", ") : "None"];
      }
      if (typeof value === "object") {
        return [key, JSON.stringify(value)];
      }
      return [key, String(value)];
    });
}

function AgentDetailPage() {
  const { state } = useAppStore();
  const workspace = useWorkspace();
  const { openDialog } = useGrowthPlanDialog();
  const { agentId } = Route.useParams();

  const { mostRecent } = useWorkflowExecutions(workspace?.id ?? null);
  const { execution } = useWorkflowExecution(mostRecent?.id ?? null);
  const currentExecution = execution ?? mostRecent;

  const { agentDetail } = useAgentExecutionDetail(
    currentExecution?.id ?? null,
    agentId,
    currentExecution?.status ?? null,
  );

  const agents = state.agents.length > 0 ? state.agents : DEFAULT_AGENTS;
  const agent = agents.find((a) => a.id === agentId);

  if (!agent) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/agents">
              <ArrowLeft className="size-4" />
              Back to AI Agents
            </Link>
          </Button>
        </div>
        <NoDataState
          title="Agent not found"
          description="GrowthPilot has eight specialized agents. Select one from the AI Agents directory."
          action={
            <Button asChild>
              <Link to="/agents">View All Agents</Link>
            </Button>
          }
        />
      </div>
    );
  }

  // Strictly isolated data for this specific agent only
  const output =
    extractOutputFromAgentDetail(agentDetail, agent.id) ??
    getBackendAgentOutput(currentExecution, agent.id);
  const assignment =
    agentDetail?.task_assignment ??
    getAgentTaskAssignment(currentExecution, agent.id);

  const agentStatus = agentDetail ? mapBackendDetailStatus(agentDetail.status) : agent.status;
  const agentActivities = state.activity.filter((ev) => ev.agentId === agent.id);

  const businessContext =
    assignment?.business_context ??
    (output?.inputContext?.["business_profile"] as Record<string, unknown> | undefined) ??
    null;
  const goalContext =
    (output?.inputContext?.["business_goal"] as Record<string, unknown> | undefined) ?? null;
  const upstreamInputs = output?.upstreamInputs ?? null;
  const workPerformed = output?.workPerformed ?? null;
  const toolActivity = output?.toolActivity ?? null;

  const upstreamEntries = upstreamInputs
    ? Object.entries(upstreamInputs).filter(
        ([, val]) => val && typeof val === "object",
      ) as [string, Record<string, unknown>][]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/agents">
            <ArrowLeft className="size-4" />
            Back to AI Agents
          </Link>
        </Button>
        {workspace && (
          <Button size="sm" variant="outline" onClick={openDialog}>
            <Sparkles /> New Growth Plan
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <AgentAvatar agentId={agent.id} size="lg" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <PageHeader title={agent.name} description={agent.purpose} />
            <StatusBadge kind="agent" value={agentStatus} />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Clock3 className="size-3.5" />{" "}
              {agent.lastExecution ? `Last activity ${timeAgo(agent.lastExecution)}` : "Not run yet"}
            </span>
            <span>·</span>
            <span>Current state: {agent.currentTask}</span>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {agent.capabilities.map((cap) => (
              <Badge key={cap} variant="muted">
                {cap}
              </Badge>
            ))}
          </div>
        </div>
      </div>

      {/* E. Execution Status */}
      <SectionCard
        title="E. Execution Status"
        description="Live backend status, identifiers, timestamps, and error reporting for this agent"
        action={<StatusBadge kind="agent" value={agentStatus} />}
      >
        <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-[11px] font-medium text-muted-foreground uppercase">Execution ID</p>
            <p className="mt-1 font-mono text-xs text-foreground">
              {currentExecution ? currentExecution.id : "No workflow run"}
            </p>
          </div>
          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-[11px] font-medium text-muted-foreground uppercase">Goal ID</p>
            <p className="mt-1 font-mono text-xs text-foreground">
              {currentExecution ? currentExecution.goal_id : "No goal"}
            </p>
          </div>
          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-[11px] font-medium text-muted-foreground uppercase">Started at</p>
            <p className="mt-1 text-xs text-foreground">
              {output?.startedAt ? formatDateTime(output.startedAt) : "Not recorded"}
            </p>
          </div>
          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-[11px] font-medium text-muted-foreground uppercase">Completed at</p>
            <p className="mt-1 text-xs text-foreground">
              {output?.completedAt ? formatDateTime(output.completedAt) : "Not recorded"}
            </p>
          </div>
        </div>
        {output?.errors && output.errors.length > 0 && (
          <div className="mt-3 rounded-lg border border-danger/30 bg-danger-soft p-3 text-xs text-danger">
            <p className="font-semibold">Recorded errors / limitations</p>
            <ul className="mt-1 list-disc pl-4 space-y-0.5">
              {output.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}
      </SectionCard>

      {/* A. Assigned Task */}
      <SectionCard
        title="A. Assigned Task"
        description="Task assigned by the Orchestrator specifically to this agent"
        action={<ClipboardList className="size-4 text-muted-foreground" />}
      >
        {!currentExecution ? (
          <p className="text-sm text-muted-foreground">
            No workflow has run yet. Create a growth plan so the Orchestrator assigns a task to {agent.name}.
          </p>
        ) : !assignment && !output?.assignedTask ? (
          <p className="text-sm text-muted-foreground">
            Not recorded (this execution record did not store per-agent task assignments).
          </p>
        ) : (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">Task title</p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {assignment?.task_title ?? output?.taskTitle ?? "Not recorded"}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">Objective</p>
              <p className="mt-1 text-sm leading-relaxed text-foreground">
                {assignment?.assigned_task ?? output?.assignedTask ?? "Not recorded"}
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase">Expected deliverables</p>
                {assignment?.expected_outputs && assignment.expected_outputs.length > 0 ? (
                  <ul className="mt-1.5 list-disc pl-4 space-y-1 text-xs text-foreground">
                    {assignment.expected_outputs.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">Not recorded</p>
                )}
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase">Dependencies</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {assignment?.dependencies && assignment.dependencies.length > 0 ? (
                    assignment.dependencies.map((dep) => (
                      <Badge key={dep} variant="muted">
                        {dep}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {assignment ? "None (entry stage)" : "Not recorded"}
                    </span>
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase">Tool permissions</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {assignment?.tool_permissions && assignment.tool_permissions.length > 0 ? (
                    assignment.tool_permissions.map((perm) => (
                      <Badge key={perm} variant="info">
                        {perm}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground">Not recorded</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </SectionCard>

      {/* B. Input Received */}
      <SectionCard
        title="B. Input Received"
        description="Business context, growth goal, and upstream agent inputs passed to this agent (distinct from its own output)"
        action={<Inbox className="size-4 text-muted-foreground" />}
      >
        {!currentExecution ? (
          <p className="text-sm text-muted-foreground">No execution inputs yet.</p>
        ) : !businessContext && !goalContext && upstreamEntries.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Not recorded (this execution record did not store per-agent input snapshots).
          </p>
        ) : (
          <div className="space-y-4">
            {businessContext && (
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase">
                  Business & goal context received
                </p>
                <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                  {formatContextEntries(businessContext)
                    .slice(0, 10)
                    .map(([k, v]) => (
                      <div key={k} className="rounded-md bg-muted/40 px-3 py-2 text-xs">
                        <dt className="font-medium text-muted-foreground">{k.replaceAll("_", " ")}</dt>
                        <dd className="mt-0.5 text-foreground break-words">{v}</dd>
                      </div>
                    ))}
                </dl>
              </div>
            )}

            {goalContext && (
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase">Growth goal input</p>
                <div className="mt-1.5 rounded-md border bg-muted/30 p-3 text-xs space-y-1">
                  <p className="font-medium text-foreground">
                    {String(goalContext["goal"] ?? "Not recorded")}
                  </p>
                  <p className="text-muted-foreground">
                    Timeframe: {String(goalContext["timeframe"] ?? "Unspecified")}
                    {goalContext["monthly_budget"] != null
                      ? ` · Budget: ${String(goalContext["currency"] ?? "USD")} ${String(goalContext["monthly_budget"])}/mo`
                      : ""}
                  </p>
                </div>
              </div>
            )}

            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">
                Upstream agent inputs received
              </p>
              {upstreamEntries.length === 0 ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {assignment?.dependencies && assignment.dependencies.length > 0
                    ? "No completed upstream specialist findings were available to this stage."
                    : "None — this stage does not consume upstream specialist outputs."}
                </p>
              ) : (
                <div className="mt-2 space-y-2">
                  {upstreamEntries.map(([depName, depData]) => (
                    <div key={depName} className="rounded-lg border bg-muted/20 p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">
                          Input from {depName.replaceAll("_", " ")}
                        </span>
                        <Badge variant="muted">Upstream input</Badge>
                      </div>
                      <p className="text-muted-foreground">
                        {String(depData["summary"] ?? "No summary")}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </SectionCard>

      {/* C. Work Performed */}
      <SectionCard
        title="C. Work Performed"
        description="Actual operations, tool invocations, and execution events performed by this agent"
        action={<Wrench className="size-4 text-muted-foreground" />}
      >
        {!currentExecution ? (
          <p className="text-sm text-muted-foreground">No work performed yet.</p>
        ) : !workPerformed && !toolActivity && agentActivities.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Not recorded (this execution record did not store per-agent work logs).
          </p>
        ) : (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">Operations executed</p>
              {workPerformed && workPerformed.length > 0 ? (
                <ul className="mt-1.5 list-disc pl-4 space-y-1 text-sm text-foreground">
                  {workPerformed.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">Not recorded</p>
              )}
            </div>

            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase">Tool invocations</p>
              {toolActivity && toolActivity.length > 0 ? (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {toolActivity.map((tool, i) => (
                    <div key={i} className="rounded-lg border bg-muted/30 p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-foreground">{tool.tool}</span>
                        <Badge variant={tool.status === "completed" ? "success" : "warning"}>
                          {tool.status}
                        </Badge>
                      </div>
                      {tool.query && (
                        <p className="text-muted-foreground break-words">Query: {tool.query}</p>
                      )}
                      {typeof tool.sources_found === "number" && (
                        <p className="text-muted-foreground">Sources found: {tool.sources_found}</p>
                      )}
                      {tool.warning && (
                        <p className="text-warning">{tool.warning}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">
                  {output ? "No external tools called." : "Not recorded"}
                </p>
              )}
            </div>

            {agentActivities.length > 0 && (
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground uppercase">
                  <Activity className="size-3.5" /> Agent execution events
                </p>
                <ActivityFeed events={agentActivities} />
              </div>
            )}
          </div>
        )}
      </SectionCard>

      {/* D. Agent Output */}
      <div className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">D. Agent Output</h2>
          <p className="text-xs text-muted-foreground">
            Deliverables, findings, evidence, and sources generated exclusively by {agent.name}
          </p>
        </div>
        <AgentOutputView
          output={output}
          execution={currentExecution}
          emptyTitle={`${agent.name} has not run yet`}
          emptyDescription="Create a growth plan to launch the Orchestrator and view real structured outputs from this agent."
        />
      </div>
    </div>
  );
}
