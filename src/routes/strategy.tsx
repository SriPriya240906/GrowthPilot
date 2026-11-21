import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Check, CircleDot, Target, Undo2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AgentAvatar } from "@/components/agents/agent-avatar";
import { agentShortNames } from "@/components/agents/agent-meta";
import { PageHeader } from "@/components/shared/page-header";
import { SectionCard } from "@/components/shared/section-card";
import { EmptyState } from "@/components/shared/states";
import { LevelMeter, StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Priority, Strategy } from "@/lib/types";
import { cn } from "@/lib/utils";
import { queries } from "@/services/api";
import { useAppStore, useWorkspace } from "@/store/app-store";

export const Route = createFileRoute("/strategy")({
  head: () => ({
    meta: [
      { title: "Growth Strategy — GrowthPilot AI" },
      { name: "description", content: "Research-backed, prioritized growth strategies with impact, difficulty and an execution timeline for your approval." },
      { property: "og:title", content: "Growth Strategy — GrowthPilot AI" },
      { property: "og:description", content: "Review and approve your AI-built growth strategy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(queries.strategyTimeline()),
  component: StrategyPage,
});

const priorities: { key: Priority; label: string; description: string }[] = [
  { key: "high", label: "High priority", description: "Biggest impact, start now" },
  { key: "medium", label: "Medium priority", description: "Strong supporting moves" },
  { key: "low", label: "Low priority", description: "Worth doing later" },
];

function StrategyPage() {
  const { state, dispatch } = useAppStore();
  const workspace = useWorkspace();
  const { data: timeline } = useSuspenseQuery(queries.strategyTimeline());
  const [statusFilter, setStatusFilter] = useState<"all" | Strategy["status"]>("all");

  const list = state.strategies.filter((s) => statusFilter === "all" || s.status === statusFilter);
  const approved = state.strategies.filter((s) => s.status === "approved").length;

  function decide(s: Strategy, status: Strategy["status"]) {
    dispatch({ type: "strategy/decide", strategyId: s.id, status });
    if (status === "approved") toast.success("Strategy approved", { description: "The Orchestrator will plan the work. Any publishing still needs your approval." });
    else if (status === "rejected") toast("Strategy rejected", { description: "The Strategy Agent will deprioritize it." });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Growth Strategy"
        eyebrow="Strategy Agent · combines findings from Research, Audit, SEO/GEO and Performance"
        description="Every recommendation is backed by evidence from your AI team. Approve the ones you want executed."
        actions={
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
            <SelectTrigger className="w-40" aria-label="Filter strategies">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All strategies</SelectItem>
              <SelectItem value="proposed">Proposed</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
        }
      />

      <div className="surface flex flex-col gap-4 p-5 md:flex-row md:items-center">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-sidebar text-sidebar-primary">
          <Target className="size-5" />
        </span>
        <div className="flex-1">
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Overall growth objective</p>
          <p className="text-base font-semibold">{workspace.objective}</p>
        </div>
        <div className="flex gap-6 text-sm">
          <div>
            <p className="tabular text-xl font-semibold">{state.strategies.length}</p>
            <p className="text-xs text-muted-foreground">Recommendations</p>
          </div>
          <div>
            <p className="tabular text-xl font-semibold text-success">{approved}</p>
            <p className="text-xs text-muted-foreground">Approved</p>
          </div>
        </div>
      </div>

      {priorities.map((p) => {
        const items = list.filter((s) => s.priority === p.key);
        return (
          <section key={p.key} className="space-y-3">
            <div className="flex items-baseline gap-2">
              <StatusBadge kind="priority" value={p.key} />
              <span className="text-xs text-muted-foreground">{p.description}</span>
            </div>
            {items.length === 0 ? (
              <EmptyState title={`No ${p.label.toLowerCase()} strategies`} description="Change the filter to see more." className="py-6" />
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {items.map((s) => (
                  <StrategyCard key={s.id} s={s} onDecide={decide} />
                ))}
              </div>
            )}
          </section>
        );
      })}

      <SectionCard title="Execution timeline" description="90-day roadmap built from the strategies above">
        <ol className="grid gap-4 md:grid-cols-4">
          {timeline.map((t, i) => (
            <li key={t.phase} className="relative rounded-lg border p-4">
              <span className="font-mono text-[10px] tracking-widest text-primary uppercase">{t.phase}</span>
              <p className="mt-1 text-sm font-semibold">
                {i + 1}. {t.title}
              </p>
              <ul className="mt-2 space-y-1">
                {t.items.map((it) => (
                  <li key={it} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CircleDot className="size-3 text-primary" /> {it}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </SectionCard>
    </div>
  );
}

function StrategyCard({ s, onDecide }: { s: Strategy; onDecide: (s: Strategy, st: Strategy["status"]) => void }) {
  return (
    <article className={cn("surface flex flex-col p-5", s.status === "approved" && "border-success/40", s.status === "rejected" && "opacity-70")}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold">{s.title}</h3>
        <Badge variant={s.status === "approved" ? "success" : s.status === "rejected" ? "danger" : "muted"} className="capitalize">
          {s.status}
        </Badge>
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground">{s.rationale}</p>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        <LevelMeter label="Impact" value={s.impact} />
        <LevelMeter label="Difficulty" value={s.difficulty} invert />
        <span className="text-xs text-muted-foreground">
          Timeline <span className="font-medium text-foreground">{s.timeline}</span>
        </span>
      </div>
      <div className="mt-4">
        <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Recommended actions</p>
        <ul className="mt-1.5 space-y-1">
          {s.actions.map((a) => (
            <li key={a} className="flex items-start gap-2 text-sm">
              <Check className="mt-0.5 size-3.5 shrink-0 text-primary" /> {a}
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
        <div className="flex items-center gap-1">
          <span className="mr-1 text-xs text-muted-foreground">Evidence</span>
          {s.evidence.map((id) => (
            <Tooltip key={id}>
              <TooltipTrigger asChild>
                <span>
                  <AgentAvatar agentId={id} size="sm" className="size-6 [&_svg]:size-3" />
                </span>
              </TooltipTrigger>
              <TooltipContent>{agentShortNames[id]} Agent</TooltipContent>
            </Tooltip>
          ))}
        </div>
        {s.status === "proposed" ? (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => onDecide(s, "rejected")}>
              <X /> Reject
            </Button>
            <Button size="sm" onClick={() => onDecide(s, "approved")}>
              <Check /> Approve
            </Button>
          </div>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => onDecide(s, "proposed")}>
            <Undo2 /> Undo
          </Button>
        )}
      </div>
    </article>
  );
}
