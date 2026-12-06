import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  FileText,
  HelpCircle,
  Info,
  Lightbulb,
  ListChecks,
  ShieldCheck,
  Sparkles,
  Wrench,
  XCircle,
} from "lucide-react";

import { AgentAvatar } from "@/components/agents/agent-avatar";
import { ActivityFeed } from "@/components/shared/activity-feed";
import { SectionCard } from "@/components/shared/section-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { BackendAgentOutput, StructuredFinding, ToolActivityEntry } from "@/hooks/use-agent-execution";
import {
  AGENT_REPORT_METADATA,
  buildOrchestratorPlanSummary,
  formatHumanAgentName,
  formatHumanToolName,
  formatReadableBusinessContext,
  formatReadableGoalContext,
  formatReadableUpstreamInputs,
  resolveAgentStatusDisplay,
  sanitizeHumanText,
} from "@/lib/agent-report-helpers";
import { formatDateTime, timeAgo } from "@/lib/format";
import type { ActivityEvent, AgentId } from "@/lib/types";
import type {
  AgentExecutionDetailResponse,
  AgentTaskAssignment,
  WorkflowExecutionResponse,
} from "@/services/workflows";

export interface AgentWorkReportProps {
  agentId: AgentId;
  execution: WorkflowExecutionResponse | null;
  detail?: AgentExecutionDetailResponse | null;
  assignment: AgentTaskAssignment | null;
  output: BackendAgentOutput | null;
  activities?: ActivityEvent[];
  isLoading?: boolean;
  onStartGrowthPlan?: () => void;
}

const FINDING_BADGE_MAP: Record<
  StructuredFinding["evidence_type"],
  { label: string; variant: "success" | "warning" | "primary"; icon: typeof CheckCircle2 }
> = {
  verified: { label: "Verified", variant: "success", icon: ShieldCheck },
  assumption: { label: "Assumption", variant: "warning", icon: HelpCircle },
  recommendation: { label: "Recommendation", variant: "primary", icon: Lightbulb },
};

function isHttpUrl(value: string | null | undefined): value is string {
  if (!value) return false;
  return /^https?:\/\//i.test(value.trim());
}

function getToolStatusMeta(status: string): { label: string; variant: "success" | "warning" | "danger" | "muted" } {
  const normalized = status.trim().toLowerCase();
  if (normalized === "completed" || normalized === "success") {
    return { label: "Completed", variant: "success" };
  }
  if (normalized === "no_data" || normalized === "empty" || normalized === "partial") {
    return { label: "Limited Data", variant: "warning" };
  }
  if (normalized === "failed" || normalized === "error") {
    return { label: "Failed", variant: "danger" };
  }
  return { label: sanitizeHumanText(status) || "Recorded", variant: "muted" };
}

function collectFindings(output: BackendAgentOutput | null): StructuredFinding[] {
  if (!output) return [];
  const combined = [...output.findings];
  const seen = new Set(combined.map((item) => `${item.title}::${item.detail}`));
  for (const ev of output.evidence) {
    const key = `${ev.title}::${ev.detail}`;
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(ev);
    }
  }
  return combined;
}

function buildCombinedBusinessContext(
  assignment: AgentTaskAssignment | null,
  output: BackendAgentOutput | null,
  detail: AgentExecutionDetailResponse | null | undefined,
): Record<string, unknown> | null {
  const fromAssignment = assignment?.business_context ?? null;
  const rawFromInput = output?.inputContext?.["business_profile"];
  const fromInput =
    rawFromInput && typeof rawFromInput === "object" && !Array.isArray(rawFromInput)
      ? (rawFromInput as Record<string, unknown>)
      : null;

  if (fromAssignment && Object.keys(fromAssignment).length > 0) {
    if (!fromAssignment["name"] && !fromAssignment["business_name"] && detail?.business_name) {
      return { business_name: detail.business_name, ...fromAssignment };
    }
    return fromAssignment;
  }
  if (fromInput && Object.keys(fromInput).length > 0) {
    if (!fromInput["name"] && !fromInput["business_name"] && detail?.business_name) {
      return { business_name: detail.business_name, ...fromInput };
    }
    return fromInput;
  }
  if (detail?.business_name) {
    return { business_name: detail.business_name };
  }
  return null;
}

function formatApprovalLabel(approvalStatus: string | null | undefined, executionStatus: string | null | undefined): string {
  const raw = (approvalStatus ?? "").trim().toLowerCase();
  if (raw === "approved") return "Approved";
  if (raw === "rejected") return "Rejected";
  if (raw === "changes_requested") return "Changes Requested";
  if (raw === "pending" || executionStatus === "waiting_approval") return "Waiting for Approval";
  return "Approval Required Before Launch";
}

export function AgentWorkReport({
  agentId,
  execution,
  detail = null,
  assignment,
  output,
  activities = [],
  isLoading = false,
  onStartGrowthPlan,
}: AgentWorkReportProps) {
  const meta = AGENT_REPORT_METADATA[agentId];
  const hasExecution = Boolean(execution || detail);
  const errors = output?.errors ?? [];

  const statusDisplay = resolveAgentStatusDisplay({
    detailStatus: detail?.status ?? null,
    outputStatus: output?.status ?? null,
    hasErrors: errors.length > 0,
    executionStatus: detail?.execution_status ?? execution?.status ?? null,
    hasExecution,
  });

  const startedAt = output?.startedAt ?? null;
  const completedAt =
    output?.completedAt ??
    (statusDisplay.label === "Completed" ? (detail?.execution_completed_at ?? execution?.completed_at ?? null) : null);

  const taskTitle = assignment?.task_title?.trim() || output?.taskTitle?.trim() || null;
  const assignedInstructions = assignment?.assigned_task?.trim() || output?.assignedTask?.trim() || null;
  const expectedDeliverables = assignment?.expected_outputs ?? [];
  const dependencies = assignment?.dependencies ?? [];
  const authorizedTools = assignment?.tool_permissions ?? [];

  const businessFields = formatReadableBusinessContext(
    buildCombinedBusinessContext(assignment, output, detail),
  );
  const goalContext = formatReadableGoalContext(output?.inputContext, detail?.goal_text ?? null);
  const upstreamEntries = formatReadableUpstreamInputs(output?.upstreamInputs);

  const workSteps = (output?.workPerformed ?? []).map((step) => sanitizeHumanText(step)).filter(Boolean);
  const toolActivity: ToolActivityEntry[] = output?.toolActivity ?? [];
  const findings = collectFindings(output);
  const rawSnapshotAssignments = execution?.state_snapshot?.["task_assignments"];
  const snapshotAssignments =
    rawSnapshotAssignments &&
    typeof rawSnapshotAssignments === "object" &&
    !Array.isArray(rawSnapshotAssignments)
      ? (rawSnapshotAssignments as Record<string, AgentTaskAssignment>)
      : null;
  const orchestratorPlan =
    agentId === "orchestrator" ? buildOrchestratorPlanSummary(snapshotAssignments) : [];

  // Section G limitation collection
  const limitations: { title: string; detail: string; tone: "danger" | "warning" | "muted" }[] = [];
  for (const err of errors) {
    limitations.push({
      title: "Execution error",
      detail: sanitizeHumanText(err),
      tone: "danger",
    });
  }
  if (statusDisplay.label === "Failed" && errors.length === 0) {
    const fallbackErr = detail?.execution_error_message ?? execution?.error_message;
    limitations.push({
      title: "Agent could not complete this step",
      detail: fallbackErr
        ? sanitizeHumanText(fallbackErr)
        : "An error prevented this agent from finishing its work.",
      tone: "danger",
    });
  }
  if (statusDisplay.label === "Skipped") {
    limitations.push({
      title: "Agent step was skipped",
      detail: output?.summary
        ? sanitizeHumanText(output.summary)
        : "This agent was skipped because required upstream work was unavailable or the workflow stopped earlier.",
      tone: "warning",
    });
  }
  if (statusDisplay.label === "Waiting for Approval") {
    limitations.push({
      title: "Waiting for human approval",
      detail: "Campaign execution stays paused until you review and approve or request changes in the Approval Center.",
      tone: "warning",
    });
  }
  for (const up of upstreamEntries) {
    if (up.statusLabel === "Skipped" || up.statusLabel === "Failed") {
      limitations.push({
        title: `${up.sourceAgentName} was ${up.statusLabel.toLowerCase()}`,
        detail:
          up.reason ||
          up.summary ||
          `${up.sourceAgentName} did not provide full results, so downstream recommendations may have gaps.`,
        tone: up.statusLabel === "Failed" ? "danger" : "warning",
      });
    }
  }
  for (const toolEntry of toolActivity) {
    const toolStatus = toolEntry.status.trim().toLowerCase();
    if (toolEntry.warning || toolStatus === "failed" || toolStatus === "error" || toolStatus === "no_data") {
      limitations.push({
        title: `${formatHumanToolName(toolEntry.tool)} limitation`,
        detail: toolEntry.warning
          ? sanitizeHumanText(toolEntry.warning)
          : toolStatus === "no_data"
            ? "External research returned no matching records for this query."
            : "This tool encountered a problem during execution.",
        tone: toolStatus === "failed" || toolStatus === "error" ? "danger" : "warning",
      });
    }
  }
  if ((detail?.execution_status ?? execution?.status) === "cancelled" && statusDisplay.label !== "Completed") {
    limitations.push({
      title: "Workflow was cancelled before completion",
      detail: "This agent did not finish because the growth plan run was cancelled.",
      tone: "warning",
    });
  }
  if (agentId === "performance" && output && limitations.length === 0) {
    limitations.push({
      title: "Live ad platform telemetry not connected",
      detail: "Metrics and optimization triggers below reflect your growth plan baseline until live ad or analytics accounts are connected.",
      tone: "muted",
    });
  }

  const isRunActive =
    (detail?.execution_status ?? execution?.status) === "initialized" ||
    (detail?.execution_status ?? execution?.status) === "running";

  return (
    <div className="space-y-5" data-testid={`agent-work-report-${agentId}`}>
      {/* A. Agent overview */}
      <SectionCard
        title="A. Agent Overview"
        description={meta.mainQuestion}
        action={<StatusBadge kind="agent" value={statusDisplay.badgeStatus} />}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3.5">
            <AgentAvatar agentId={agentId} size="lg" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-foreground">{meta.title}</h2>
                <span className="text-xs font-medium text-muted-foreground">· {statusDisplay.label}</span>
              </div>
              <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">{meta.responsibility}</p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-1.5 rounded-lg border border-border/70 bg-muted/30 px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Clock className="size-3.5" />
              <span className="font-medium text-foreground">
                {completedAt
                  ? `Completed ${formatDateTime(completedAt)}`
                  : statusDisplay.label === "Running"
                    ? "In progress now"
                    : statusDisplay.label === "Queued"
                      ? "Waiting for its turn"
                      : "Not completed yet"}
              </span>
            </div>
            {completedAt && <span className="text-muted-foreground">Finished {timeAgo(completedAt)}</span>}
            {startedAt && <span className="text-muted-foreground">Started {timeAgo(startedAt)}</span>}
          </div>
        </div>
      </SectionCard>

      {/* B. Assigned work */}
      <SectionCard
        title="B. Assigned Work"
        description="The specific task, instructions, and expected deliverables given to this agent by the Orchestrator."
      >
        {!hasExecution ? (
          <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed p-5 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">No growth plan has been run yet</p>
              <p className="text-xs text-muted-foreground">
                Start a growth plan so the Orchestrator can assign a tailored task to {meta.title}.
              </p>
            </div>
            {onStartGrowthPlan && (
              <Button size="sm" onClick={onStartGrowthPlan}>
                <Sparkles className="size-3.5" />
                Create Growth Plan
              </Button>
            )}
          </div>
        ) : !taskTitle && !assignedInstructions && expectedDeliverables.length === 0 ? (
          <div className="rounded-lg border border-border/70 bg-muted/25 p-4 text-sm text-muted-foreground">
            {isRunActive && statusDisplay.label === "Queued" ? (
              <span>Waiting for the Orchestrator to assign this agent&apos;s task.</span>
            ) : (
              <span className="font-medium text-foreground">Not recorded</span>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg border border-border/80 bg-muted/20 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Task Title</p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {taskTitle ? sanitizeHumanText(taskTitle) : "Not recorded"}
              </p>

              <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Specific Instructions
              </p>
              <p className="mt-1 text-sm leading-relaxed text-foreground">
                {assignedInstructions ? sanitizeHumanText(assignedInstructions) : "Not recorded"}
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-border/70 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <ListChecks className="size-3.5 text-primary" />
                  <span>Expected Deliverables</span>
                </div>
                {expectedDeliverables.length > 0 ? (
                  <ul className="mt-2.5 space-y-1.5 text-sm text-foreground">
                    {expectedDeliverables.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                        <span>{sanitizeHumanText(item)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">Not recorded</p>
                )}
              </div>

              <div className="rounded-lg border border-border/70 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Role in Current Growth Plan
                </p>
                <div className="mt-2.5 space-y-2 text-sm">
                  <p className="text-foreground">
                    {dependencies.length > 0
                      ? `Builds directly on insights from ${dependencies.map(formatHumanAgentName).join(", ")}.`
                      : "Starts directly from your business profile and growth goal."}
                  </p>
                  {authorizedTools.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-xs text-muted-foreground">Tools permitted:</span>
                      {authorizedTools.map((tool) => (
                        <Badge key={tool} variant="outline" className="text-[11px]">
                          {formatHumanToolName(tool)}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </SectionCard>

      {/* C. Information received */}
      <SectionCard
        title="C. Information Received"
        description="Business context, current goal, and findings passed into this agent before it began working."
      >
        {!hasExecution ? (
          <p className="text-sm text-muted-foreground">No context received yet because no workflow has run.</p>
        ) : businessFields.length === 0 && !goalContext && upstreamEntries.length === 0 ? (
          <p className="text-sm font-medium text-foreground">Not recorded</p>
        ) : (
          <div className="space-y-4">
            {goalContext && (
              <div className="rounded-lg border border-primary/20 bg-primary-soft/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">Current Business Goal</p>
                <p className="mt-1 text-sm font-medium text-foreground">{goalContext.goal}</p>
                {goalContext.details.length > 0 && (
                  <dl className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {goalContext.details.map((field) => (
                      <div key={field.label} className="rounded-md bg-background/80 px-3 py-2 text-xs">
                        <dt className="font-medium text-muted-foreground">{field.label}</dt>
                        <dd className="mt-0.5 text-foreground">{field.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            )}

            <div className="rounded-lg border border-border/70 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Business Context Supplied
              </p>
              {businessFields.length > 0 ? (
                <dl className="mt-2.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {businessFields.map((field) => (
                    <div key={field.label} className="space-y-0.5 text-xs">
                      <dt className="font-medium text-muted-foreground">{field.label}</dt>
                      <dd className="break-words text-sm text-foreground">{field.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">Not recorded</p>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Upstream Agent Inputs Received
              </p>
              {upstreamEntries.length > 0 ? (
                <div className="grid gap-3 md:grid-cols-2">
                  {upstreamEntries.map((entry) => (
                    <div
                      key={entry.sourceKey}
                      className="rounded-lg border border-border/80 bg-muted/20 p-3.5 text-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">
                          Received from {entry.sourceAgentName}
                        </span>
                        {entry.statusLabel && (
                          <Badge
                            variant={
                              entry.statusLabel === "Completed"
                                ? "success"
                                : entry.statusLabel === "Failed"
                                  ? "danger"
                                  : entry.statusLabel === "Skipped"
                                    ? "warning"
                                    : "muted"
                            }
                            className="text-[11px]"
                          >
                            {entry.statusLabel}
                          </Badge>
                        )}
                      </div>
                      {entry.summary && (
                        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{entry.summary}</p>
                      )}
                      {entry.reason && (
                        <p className="mt-1 text-xs font-medium text-warning">Note: {entry.reason}</p>
                      )}
                      {entry.outputs.length > 0 && (
                        <ul className="mt-2 space-y-1 text-xs text-foreground">
                          {entry.outputs.slice(0, 4).map((item, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <span className="mt-1.5 size-1 shrink-0 rounded-full bg-muted-foreground" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-lg border border-border/60 bg-muted/15 px-3.5 py-2.5 text-xs text-muted-foreground">
                  {dependencies.length > 0
                    ? "No upstream agent findings were received yet."
                    : "No prior specialist inputs required; this agent worked directly from your business profile and goal."}
                </p>
              )}
            </div>
          </div>
        )}
      </SectionCard>

      {/* D. Work performed */}
      <SectionCard
        title="D. Work Performed"
        description="Actual steps executed, research tools used, and activity recorded during this run."
      >
        {!hasExecution || (workSteps.length === 0 && toolActivity.length === 0 && activities.length === 0) ? (
          <div className="rounded-lg border border-border/70 bg-muted/20 p-4 text-sm text-muted-foreground">
            {output ? (
              <span className="font-medium text-foreground">Not recorded</span>
            ) : (
              <span>No work recorded for this agent in this execution.</span>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {workSteps.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Actions Executed
                </p>
                <ol className="space-y-2">
                  {workSteps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-muted/15 px-3.5 py-2.5 text-sm text-foreground"
                    >
                      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {toolActivity.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Tools &amp; Checks Used
                </p>
                <div className="grid gap-3 md:grid-cols-2">
                  {toolActivity.map((tool, idx) => {
                    const toolStatus = getToolStatusMeta(tool.status);
                    return (
                      <div key={idx} className="rounded-lg border border-border/70 p-3.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 font-semibold text-foreground">
                            <Wrench className="size-3.5 text-primary" />
                            {formatHumanToolName(tool.tool)}
                          </span>
                          <Badge variant={toolStatus.variant} className="text-[11px]">
                            {toolStatus.label}
                          </Badge>
                        </div>
                        {tool.query && (
                          <p className="mt-1.5 text-muted-foreground">
                            <span className="font-medium text-foreground">Query:</span> {sanitizeHumanText(tool.query)}
                          </p>
                        )}
                        <div className="mt-1.5 flex flex-wrap gap-3 text-muted-foreground">
                          {typeof tool.sources_found === "number" && (
                            <span>{tool.sources_found} source{tool.sources_found === 1 ? "" : "s"} reviewed</span>
                          )}
                          {typeof tool.findings_count === "number" && (
                            <span>{tool.findings_count} finding{tool.findings_count === 1 ? "" : "s"}</span>
                          )}
                          {typeof tool.outputs_count === "number" && (
                            <span>{tool.outputs_count} deliverable{tool.outputs_count === 1 ? "" : "s"}</span>
                          )}
                        </div>
                        {tool.warning && (
                          <p className="mt-1.5 text-warning">{sanitizeHumanText(tool.warning)}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activities.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Execution Log
                </p>
                <ActivityFeed events={activities} compact />
              </div>
            )}
          </div>
        )}
      </SectionCard>

      {/* E. Actual output / deliverables */}
      <SectionCard
        title={`E. ${meta.outputHeading}`}
        description="Concrete outputs produced exclusively by this agent."
      >
        {isLoading && !output ? (
          <p className="text-sm text-muted-foreground">Loading agent results...</p>
        ) : !output ? (
          <p className="rounded-lg border border-border/70 bg-muted/20 p-4 text-sm text-muted-foreground">
            No results recorded for this agent in this execution.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg border border-border/80 bg-muted/20 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <FileText className="size-3.5 text-primary" />
                <span>Executive Summary</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-foreground">
                {output.summary ? sanitizeHumanText(output.summary) : "Not recorded"}
              </p>
            </div>

            {agentId === "campaign" && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/30 bg-warning-soft/50 px-4 py-3 text-sm">
                <div className="space-y-0.5">
                  <p className="font-semibold text-foreground">
                    Approval Status: {formatApprovalLabel(detail?.approval_status, detail?.execution_status ?? execution?.status)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Campaigns never launch automatically without your explicit sign-off.
                  </p>
                </div>
                <Button asChild size="sm" variant="outline">
                  <Link to="/approvals">
                    Review in Approval Center
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </div>
            )}

            {agentId === "orchestrator" && orchestratorPlan.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Specialist Tasks Planned
                </p>
                <div className="grid gap-2.5 md:grid-cols-2">
                  {orchestratorPlan.map((item) => (
                    <div key={item.agentName} className="rounded-lg border border-border/70 p-3 text-xs">
                      <p className="font-semibold text-foreground">{item.agentName}</p>
                      <p className="mt-1 text-muted-foreground">{item.taskTitle}</p>
                      {item.dependencies.length > 0 && (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Follows: {item.dependencies.join(", ")}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {meta.deliverablesNoun}
              </p>
              {output.outputs.length > 0 ? (
                <ul className="space-y-2">
                  {output.outputs.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-lg border border-border/70 px-3.5 py-2.5 text-sm text-foreground"
                    >
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                      <span>{sanitizeHumanText(item)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No specific deliverables recorded.</p>
              )}
            </div>

            {output.sources.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Sources Referenced ({output.sources.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {output.sources.map((src, idx) =>
                    isHttpUrl(src) ? (
                      <a
                        key={idx}
                        href={src}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs text-primary hover:underline"
                      >
                        <span className="truncate">{src}</span>
                        <ExternalLink className="size-3 shrink-0" />
                      </a>
                    ) : (
                      <Badge key={idx} variant="outline" className="text-xs">
                        {sanitizeHumanText(src)}
                      </Badge>
                    ),
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </SectionCard>

      {/* F. Findings and recommendations */}
      <SectionCard
        title="F. Findings and Recommendations"
        description="Verified evidence, clearly labeled assumptions, and actionable recommendations from this agent."
      >
        {findings.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {output
              ? "No structured findings or recommendations recorded for this agent."
              : "No findings available because this agent has not produced results yet."}
          </p>
        ) : (
          <div className="space-y-3">
            {findings.map((finding, idx) => {
              const badgeMeta = FINDING_BADGE_MAP[finding.evidence_type];
              const Icon = badgeMeta.icon;
              const excerpt = finding.evidence_excerpt ? sanitizeHumanText(finding.evidence_excerpt) : null;
              const hasLongExcerpt = Boolean(excerpt && excerpt.length > 180);

              return (
                <article key={idx} className="rounded-lg border border-border/80 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      {finding.title ? sanitizeHumanText(finding.title) : `Finding ${idx + 1}`}
                    </h3>
                    <Badge variant={badgeMeta.variant}>
                      <Icon />
                      {badgeMeta.label}
                    </Badge>
                  </div>

                  <p className="mt-1.5 text-sm leading-relaxed text-foreground">
                    {sanitizeHumanText(finding.detail)}
                  </p>

                  {excerpt && (
                    hasLongExcerpt ? (
                      <details className="mt-3 rounded-md border border-border/60 bg-muted/25 px-3 py-2 text-xs">
                        <summary className="flex cursor-pointer items-center justify-between font-medium text-foreground">
                          <span>View supporting evidence excerpt</span>
                          <ChevronDown className="size-3.5 text-muted-foreground" />
                        </summary>
                        <blockquote className="mt-2 border-l-2 border-primary/40 pl-3 text-muted-foreground">
                          &ldquo;{excerpt}&rdquo;
                        </blockquote>
                      </details>
                    ) : (
                      <blockquote className="mt-2.5 rounded-md border-l-2 border-primary/40 bg-muted/25 px-3 py-2 text-xs text-muted-foreground">
                        &ldquo;{excerpt}&rdquo;
                      </blockquote>
                    )
                  )}

                  {finding.source && (
                    <div className="mt-2.5 text-xs text-muted-foreground">
                      {isHttpUrl(finding.source) ? (
                        <a
                          href={finding.source}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          <span>Source: {finding.source}</span>
                          <ExternalLink className="size-3" />
                        </a>
                      ) : (
                        <span>Source: {sanitizeHumanText(finding.source)}</span>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* G. Limitations and missing information */}
      <SectionCard
        title="G. Limitations and Missing Information"
        description="Failures, skipped dependencies, tool gaps, or missing context that affect these results."
      >
        {!hasExecution ? (
          <p className="text-sm text-muted-foreground">No execution has run yet.</p>
        ) : limitations.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-border/70 bg-muted/20 p-3.5 text-sm text-muted-foreground">
            <Info className="size-4 shrink-0 text-primary" />
            <span>
              {output
                ? "No tool failures, skipped dependencies, or missing information recorded for this run."
                : "No execution output has been recorded for this agent yet."}
            </span>
          </div>
        ) : (
          <div className="space-y-2.5">
            {limitations.map((item, idx) => (
              <div
                key={idx}
                className={
                  item.tone === "danger"
                    ? "flex items-start gap-2.5 rounded-lg border border-danger/30 bg-danger-soft/50 p-3.5 text-sm"
                    : item.tone === "warning"
                      ? "flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning-soft/50 p-3.5 text-sm"
                      : "flex items-start gap-2.5 rounded-lg border border-border/70 bg-muted/25 p-3.5 text-sm"
                }
              >
                {item.tone === "danger" ? (
                  <XCircle className="mt-0.5 size-4 shrink-0 text-danger" />
                ) : item.tone === "warning" ? (
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                ) : (
                  <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                )}
                <div className="space-y-0.5">
                  <p className="font-semibold text-foreground">{item.title}</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
