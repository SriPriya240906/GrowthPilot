import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, ChevronDown, Wrench } from "lucide-react";
import { useState } from "react";

import { PageHeader } from "@/components/shared/page-header";
import { ScoreRing, scoreTone } from "@/components/shared/score-ring";
import { SectionCard } from "@/components/shared/section-card";
import { EmptyState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateTime } from "@/lib/format";
import type { Severity } from "@/lib/types";
import { cn } from "@/lib/utils";
import { queries } from "@/services/api";

export const Route = createFileRoute("/audit")({
  head: () => ({
    meta: [
      { title: "Business Audit — GrowthPilot AI" },
      { name: "description", content: "Website health, online presence, local search and technical SEO audit with prioritized fixes." },
      { property: "og:title", content: "Business Audit — GrowthPilot AI" },
      { property: "og:description", content: "Audit scores, issues and recommended improvements." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(queries.audit()),
  component: AuditPage,
});

type SevFilter = "all" | Severity;

function AuditPage() {
  const { data } = useSuspenseQuery(queries.audit());
  const [sev, setSev] = useState<SevFilter>("all");
  const [resolved, setResolved] = useState<Set<string>>(new Set());

  const counts = data.findings.reduce<Record<string, number>>((acc, f) => ((acc[f.severity] = (acc[f.severity] ?? 0) + 1), acc), {});
  const findings = data.findings.filter((f) => sev === "all" || f.severity === sev);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Business Audit"
        eyebrow={`Business Audit Agent · completed ${formatDateTime(data.runAt)}`}
        description="A full check of your website and online presence, with issues ranked by how much they hold you back."
      />

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <div className="surface flex flex-col items-center justify-center gap-3 p-6 text-center">
          <ScoreRing score={data.score} size={132} stroke={10} label="of 100" />
          <div>
            <p className="text-sm font-semibold">Overall presence score</p>
            <p className="text-xs text-muted-foreground">{data.findings.length} findings · {counts.critical ?? 0} critical</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.categories.map((c) => (
            <div key={c.id} className="surface p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">{c.label}</p>
                <span className={cn("tabular text-lg font-semibold", scoreTone(c.score))}>{c.score}</span>
              </div>
              <Progress value={c.score} className="mt-2 h-1.5" />
              <p className="mt-2 text-xs text-muted-foreground">{c.summary}</p>
            </div>
          ))}
        </div>
      </div>

      <SectionCard
        title="Identified issues & recommended improvements"
        description={`${resolved.size} of ${data.findings.length} marked as fixed`}
        action={
          <Tabs value={sev} onValueChange={(v) => setSev(v as SevFilter)}>
            <TabsList className="h-8">
              {(["all", "critical", "high", "medium", "low"] as const).map((s) => (
                <TabsTrigger key={s} value={s} className="px-2 text-xs capitalize">
                  {s}
                  {s !== "all" && <span className="tabular ml-1 text-muted-foreground">{counts[s] ?? 0}</span>}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        }
      >
        {findings.length === 0 ? (
          <EmptyState icon={CheckCircle2} title="No issues at this severity" />
        ) : (
          <ul className="space-y-2">
            {findings.map((f) => {
              const done = resolved.has(f.id);
              return (
                <Collapsible key={f.id} asChild>
                  <li className={cn("rounded-lg border transition-colors", done && "bg-muted/40")}>
                    <CollapsibleTrigger className="group flex w-full items-center gap-3 p-3 text-left">
                      <StatusBadge kind="severity" value={f.severity} className="w-16 justify-center" />
                      <div className="min-w-0 flex-1">
                        <p className={cn("text-sm font-medium", done && "text-muted-foreground line-through")}>{f.title}</p>
                        <p className="text-xs text-muted-foreground">{f.category}</p>
                      </div>
                      <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
                    </CollapsibleTrigger>
                    <CollapsibleContent className="border-t px-3 pt-3 pb-3">
                      <p className="text-sm text-muted-foreground">{f.description}</p>
                      <div className="mt-3 flex flex-col gap-3 rounded-md bg-primary-soft/60 p-3 sm:flex-row sm:items-center">
                        <Wrench className="size-4 shrink-0 text-primary" />
                        <p className="flex-1 text-sm">{f.recommendation}</p>
                        <button
                          onClick={() =>
                            setResolved((prev) => {
                              const next = new Set(prev);
                              if (next.has(f.id)) next.delete(f.id);
                              else next.add(f.id);
                              return next;
                            })
                          }
                          className="shrink-0 rounded-md border bg-card px-2.5 py-1 text-xs font-medium hover:bg-muted"
                        >
                          {done ? "Mark as open" : "Mark as fixed"}
                        </button>
                      </div>
                    </CollapsibleContent>
                  </li>
                </Collapsible>
              );
            })}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
