import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Lightbulb,
  ListChecks,
  Sparkles,
} from "lucide-react";

import { useGrowthPlanDialog } from "@/components/growth-plan/growth-plan-context";
import { NoDataState } from "@/components/shared/no-data-state";
import { SectionCard } from "@/components/shared/section-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { BackendAgentOutput, StructuredFinding } from "@/hooks/use-agent-execution";
import type { WorkflowExecutionResponse } from "@/services/workflows";

const evidenceMeta: Record<
  StructuredFinding["evidence_type"],
  { label: string; variant: "success" | "warning" | "info"; Icon: typeof CheckCircle2 }
> = {
  verified: { label: "Verified", variant: "success", Icon: CheckCircle2 },
  assumption: { label: "Assumption", variant: "warning", Icon: HelpCircle },
  recommendation: { label: "Recommendation", variant: "info", Icon: Lightbulb },
};

export function AgentOutputView({
  output,
  execution,
  emptyTitle,
  emptyDescription,
  extraBanner,
}: {
  output: BackendAgentOutput | null;
  execution: WorkflowExecutionResponse | null;
  emptyTitle: string;
  emptyDescription: string;
  extraBanner?: React.ReactNode;
}) {
  const { openDialog } = useGrowthPlanDialog();

  if (!execution) {
    return (
      <NoDataState
        title={emptyTitle}
        description={emptyDescription}
        action={
          <Button onClick={openDialog}>
            <Sparkles /> Create Growth Plan
          </Button>
        }
      />
    );
  }

  if (!output) {
    const statusMessage =
      execution.status === "initialized"
        ? "Your workflow is queued and waiting for the Orchestrator to start."
        : execution.status === "running"
          ? "The workflow is currently running. Results for this agent will appear as soon as its stage completes."
          : execution.status === "pending_approval"
            ? "The workflow is paused awaiting human approval in the Approval Center."
            : execution.status === "failed"
              ? `The workflow failed before this agent produced output${execution.error_message ? `: ${execution.error_message}` : "."}`
              : execution.status === "cancelled"
                ? "The workflow was cancelled or rejected before this agent ran."
                : "This agent did not produce output in the selected workflow run.";

    return (
      <NoDataState
        title="No output from this agent yet"
        description={statusMessage}
        {...(execution.status === "failed" || execution.status === "cancelled"
          ? {
              action: (
                <Button onClick={openDialog}>
                  <Sparkles /> Start New Growth Plan
                </Button>
              ),
            }
          : {})}
      />
    );
  }

  return (
    <div className="space-y-6">
      {extraBanner}

      {output.status === "failed" && (
        <div className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <div className="space-y-1">
            <p className="font-semibold">Agent execution failed</p>
            <p className="text-foreground">{output.summary || "This agent encountered an error."}</p>
            {output.errors.length > 0 && (
              <ul className="list-disc pl-4 text-xs text-muted-foreground">
                {output.errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <SectionCard title="Agent summary">
        <p className="text-sm leading-relaxed text-foreground">
          {output.summary || "No summary recorded."}
        </p>
      </SectionCard>

      {output.outputs.length > 0 && (
        <SectionCard
          title="Generated deliverables"
          description={`${output.outputs.length} deliverable${output.outputs.length === 1 ? "" : "s"} produced by this agent`}
        >
          <ul className="space-y-2">
            {output.outputs.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 rounded-lg border bg-muted/30 p-3 text-sm text-foreground"
              >
                <ListChecks className="mt-0.5 size-4 shrink-0 text-primary" />
                <span className="leading-relaxed whitespace-pre-wrap">{item}</span>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      {output.errors.length > 0 && output.status !== "failed" && (
        <SectionCard title="Limitations & warnings">
          <ul className="space-y-1.5 text-sm text-warning">
            {output.errors.map((err, i) => (
              <li key={i} className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span className="text-foreground">{err}</span>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      <SectionCard
        title="Findings & recommendations"
        description={`${output.findings.length} item${output.findings.length === 1 ? "" : "s"} classified by evidence level`}
      >
        {output.findings.length === 0 ? (
          <p className="text-sm text-muted-foreground">No structured findings were returned.</p>
        ) : (
          <div className="space-y-3">
            {output.findings.map((finding, idx) => {
              const meta = evidenceMeta[finding.evidence_type];
              return (
                <div key={idx} className="space-y-2 rounded-lg border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">{finding.title}</h3>
                    <Badge variant={meta.variant}>
                      <meta.Icon />
                      {meta.label}
                    </Badge>
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">{finding.detail}</p>
                  {finding.evidence_excerpt && (
                    <blockquote className="rounded-md border-l-2 border-primary/50 bg-muted/60 px-3 py-2 text-xs italic text-foreground">
                      "{finding.evidence_excerpt}"
                    </blockquote>
                  )}
                  {finding.source && (
                    <a
                      href={finding.source}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      Source: {finding.source}
                      <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {output.sources.length > 0 && (
        <SectionCard title="Verified source URLs" description="External URLs retrieved during execution">
          <ul className="space-y-1.5">
            {output.sources.map((url, idx) => (
              <li key={idx}>
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 break-all text-sm text-primary hover:underline"
                >
                  {url}
                  <ExternalLink className="size-3.5 shrink-0" />
                </a>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </div>
  );
}
