import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Loader2, ShieldCheck, Sparkles, XCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useGrowthPlanDialog } from "@/components/growth-plan/growth-plan-context";
import { NoDataState } from "@/components/shared/no-data-state";
import { PageHeader } from "@/components/shared/page-header";
import { SectionCard } from "@/components/shared/section-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { WorkflowStatusBanner } from "@/components/shared/workflow-status-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useApprovalDecision, useApprovals, useWorkflowExecutions } from "@/hooks/use-workflow";
import { timeAgo } from "@/lib/format";
import { useWorkspace } from "@/store/app-store";

export const Route = createFileRoute("/approvals")({
  head: () => ({
    meta: [
      { title: "Approval Center — GrowthPilot AI" },
      { name: "description", content: "Review and authorize AI-prepared campaigns before external execution." },
    ],
  }),
  component: ApprovalsPage,
});

function ApprovalsPage() {
  const workspace = useWorkspace();
  const { openDialog } = useGrowthPlanDialog();
  const { approvals, isLoading, error } = useApprovals(workspace?.id ?? null, "all");
  const { mostRecent: execution, error: executionsError } = useWorkflowExecutions(
    workspace?.id ?? null,
  );
  const decisionMutation = useApprovalDecision();
  const [reasons, setReasons] = useState<Record<string, string>>({});

  const pendingApprovals = approvals.filter((a) => a.status === "pending");
  const decidedApprovals = approvals.filter((a) => a.status !== "pending");

  async function handleDecision(approvalId: string, approved: boolean) {
    try {
      const reason = reasons[approvalId]?.trim();
      await decisionMutation.mutateAsync({
        approvalId,
        approved,
        ...(reason ? { reason } : {}),
      });
      toast.success(
        approved
          ? "Approved — resuming workflow execution"
          : "Rejected — workflow stopped without external action",
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to submit approval decision.";
      toast.error("Approval decision failed", { description: message });
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approval Center"
        eyebrow="Human-in-the-Loop Governance"
        description="Consequential actions never publish, message, or spend budget without your explicit authorization."
      />

      <WorkflowStatusBanner execution={execution} error={error ?? executionsError} />

      {!workspace ? (
        <NoDataState
          title="No business selected"
          description="Select or create a business workspace first."
        />
      ) : isLoading ? (
        <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 size-4 animate-spin" /> Loading approval requests...
        </div>
      ) : pendingApprovals.length === 0 && decidedApprovals.length === 0 ? (
        <NoDataState
          title="No approval requests yet"
          description="When your Campaign Execution agent prepares a campaign plan, it will pause here for your explicit review."
          action={
            <Button onClick={openDialog}>
              <Sparkles /> Create Growth Plan
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          <SectionCard
            title="Pending approvals"
            description={`${pendingApprovals.length} waiting for your decision`}
          >
            {pendingApprovals.length === 0 ? (
              <p className="text-sm text-muted-foreground">No pending approval requests right now.</p>
            ) : (
              <div className="space-y-4">
                {pendingApprovals.map((approval) => {
                  const details = (approval.details ?? {}) as Record<string, unknown>;
                  const actionsList = Array.isArray(details["actions_requiring_approval"])
                    ? details["actions_requiring_approval"].map(String)
                    : [];
                  const findings = Array.isArray(details["findings"])
                    ? (details["findings"] as Record<string, unknown>[])
                    : [];

                  return (
                    <div key={approval.id} className="rounded-xl border p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <ShieldCheck className="size-4 text-warning" />
                            <h3 className="text-base font-semibold">{approval.title}</h3>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Agent: {approval.agent} · Requested {timeAgo(approval.created_at)} · Execution{" "}
                            {approval.execution_id.slice(0, 8)}
                          </p>
                        </div>
                        <StatusBadge kind="approval" value="pending" />
                      </div>

                      <p className="text-sm text-foreground leading-relaxed">{approval.description}</p>

                      {actionsList.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-xs font-medium text-muted-foreground uppercase">
                            Actions gated by this approval
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {actionsList.map((act, i) => (
                              <Badge key={i} variant="warning">
                                {act}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {findings.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-muted-foreground uppercase">
                            Proposed campaign details
                          </p>
                          <div className="space-y-2">
                            {findings.slice(0, 5).map((f, idx) => (
                              <div key={idx} className="rounded-lg bg-muted/50 p-3 text-xs space-y-1">
                                <p className="font-medium text-foreground">
                                  {String(f["title"] ?? "Proposed item")}
                                </p>
                                <p className="text-muted-foreground">{String(f["detail"] ?? "")}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="space-y-2">
                        <label
                          htmlFor={`reason-${approval.id}`}
                          className="text-xs font-medium text-muted-foreground"
                        >
                          Decision note (optional)
                        </label>
                        <Textarea
                          id={`reason-${approval.id}`}
                          rows={2}
                          placeholder="Add approval conditions or rejection reason..."
                          value={reasons[approval.id] ?? ""}
                          onChange={(e) =>
                            setReasons((prev) => ({ ...prev, [approval.id]: e.target.value }))
                          }
                          disabled={decisionMutation.isPending}
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          onClick={() => handleDecision(approval.id, true)}
                          disabled={decisionMutation.isPending}
                        >
                          {decisionMutation.isPending ? (
                            <Loader2 className="animate-spin" />
                          ) : (
                            <CheckCircle2 />
                          )}
                          Approve & Resume Workflow
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => handleDecision(approval.id, false)}
                          disabled={decisionMutation.isPending}
                        >
                          <XCircle />
                          Reject
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>

          {decidedApprovals.length > 0 && (
            <SectionCard title="Decision history">
              <div className="space-y-3">
                {decidedApprovals.map((approval) => (
                  <div
                    key={approval.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-lg border p-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium">{approval.title}</p>
                        <StatusBadge
                          kind="approval"
                          value={approval.status === "approved" ? "approved" : "rejected"}
                        />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {approval.approved_at
                          ? `Decided ${timeAgo(approval.approved_at)}`
                          : `Updated ${timeAgo(approval.updated_at)}`}
                        {approval.approval_reason ? ` · Note: "${approval.approval_reason}"` : ""}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>
          )}
        </div>
      )}
    </div>
  );
}
