import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Bot, CheckCircle2, FileText, MapPin, Search, XCircle } from "lucide-react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";

import { PageHeader } from "@/components/shared/page-header";
import { SectionCard } from "@/components/shared/section-card";
import { EmptyState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatNumber } from "@/lib/format";
import type { Keyword, Recommendation } from "@/lib/types";
import { cn } from "@/lib/utils";
import { queries } from "@/services/api";

export const Route = createFileRoute("/seo")({
  head: () => ({
    meta: [
      { title: "SEO & GEO Analysis — GrowthPilot AI" },
      { name: "description", content: "Keyword opportunities, local search visibility, competitor gaps and AI assistant (GEO) visibility." },
      { property: "og:title", content: "SEO & GEO Analysis — GrowthPilot AI" },
      { property: "og:description", content: "Search and generative engine visibility analysis." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(queries.seo()),
  component: SeoPage,
});

const intentColors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];
const intentConfig = {
  value: { label: "Share %" },
  Transactional: { label: "Transactional", color: intentColors[0] },
  Commercial: { label: "Commercial", color: intentColors[1] },
  Informational: { label: "Informational", color: intentColors[2] },
  Navigational: { label: "Navigational", color: intentColors[3] },
} satisfies ChartConfig;
const visConfig = {
  you: { label: "Saffron Table", color: "var(--chart-1)" },
  competitors: { label: "Top competitor avg.", color: "var(--chart-5)" },
} satisfies ChartConfig;

const areaLabels: Record<Recommendation["area"], string> = {
  "on-page": "On-page SEO",
  local: "Local SEO",
  geo: "GEO visibility",
  content: "Content",
};

function SeoPage() {
  const { data } = useSuspenseQuery(queries.seo());
  const [query, setQuery] = useState("");
  const [intent, setIntent] = useState<"all" | Keyword["intent"]>("all");
  const [localOnly, setLocalOnly] = useState(false);

  const keywords = data.keywords
    .filter((k) => (!query.trim() || k.keyword.includes(query.trim().toLowerCase())) && (intent === "all" || k.intent === intent) && (!localOnly || k.local))
    .sort((a, b) => b.opportunity - a.opportunity);

  const mentioned = data.geoPrompts.filter((p) => p.mentioned).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="SEO & GEO Analysis"
        eyebrow="SEO/GEO Agent · running now"
        description="How people find restaurants like yours on search engines, maps and AI assistants — and where you can win more of those searches."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={Search} label="Keywords tracked" value={String(data.keywords.length)} sub={`${data.keywords.filter((k) => k.opportunity >= 75).length} high-opportunity`} />
        <Kpi icon={MapPin} label="Map pack visibility" value="31%" sub="vs. 68% competitor avg." />
        <Kpi icon={Bot} label="AI answer mentions" value={`${mentioned}/${data.geoPrompts.length}`} sub="Prompts that cite you" />
        <Kpi icon={FileText} label="Content gaps" value={String(data.contentGaps.length)} sub="Topics to cover" />
      </div>

      <SectionCard
        title="Keyword opportunities"
        description="Ranked by opportunity score (volume × difficulty × current position)"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search keywords" className="h-8 w-40 pl-8 text-xs" aria-label="Search keywords" />
            </div>
            <Select value={intent} onValueChange={(v) => setIntent(v as typeof intent)}>
              <SelectTrigger className="h-8 w-36 text-xs" aria-label="Filter by intent">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All intents</SelectItem>
                <SelectItem value="transactional">Transactional</SelectItem>
                <SelectItem value="commercial">Commercial</SelectItem>
                <SelectItem value="informational">Informational</SelectItem>
                <SelectItem value="navigational">Navigational</SelectItem>
              </SelectContent>
            </Select>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <Switch checked={localOnly} onCheckedChange={setLocalOnly} aria-label="Local only" /> Local
            </label>
          </div>
        }
      >
        {keywords.length === 0 ? (
          <EmptyState icon={Search} title="No keywords match these filters" />
        ) : (
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-5 pb-2 font-medium">Keyword</th>
                  <th className="pb-2 font-medium">Intent</th>
                  <th className="pb-2 text-right font-medium">Volume/mo</th>
                  <th className="pb-2 text-right font-medium">Difficulty</th>
                  <th className="pb-2 text-right font-medium">Your rank</th>
                  <th className="px-5 pb-2 font-medium">Opportunity</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {keywords.map((k) => (
                  <tr key={k.id} className="border-b last:border-0">
                    <td className="px-5 py-2.5">
                      <span className="font-medium">{k.keyword}</span>
                      {k.local && <MapPin className="ml-1.5 inline size-3 text-muted-foreground" aria-label="Local" />}
                    </td>
                    <td className="py-2.5 text-xs capitalize text-muted-foreground">{k.intent}</td>
                    <td className="py-2.5 text-right">{formatNumber(k.volume)}</td>
                    <td className="py-2.5 text-right">{k.difficulty}</td>
                    <td className="py-2.5 text-right">{k.currentRank ? `#${k.currentRank}` : <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-5 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                          <div className={cn("h-full rounded-full", k.opportunity >= 75 ? "bg-primary" : k.opportunity >= 50 ? "bg-info" : "bg-muted-foreground")} style={{ width: `${k.opportunity}%` }} />
                        </div>
                        <span className="w-6 text-xs">{k.opportunity}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Search intent analysis" description="What searchers want across your keyword set">
          <ChartContainer config={intentConfig} className="mx-auto aspect-square max-h-64 w-full">
            <PieChart>
              <ChartTooltip content={<ChartTooltipContent nameKey="label" hideLabel />} />
              <Pie data={data.intent} dataKey="value" nameKey="label" innerRadius="55%" outerRadius="85%" strokeWidth={2}>
                {data.intent.map((_, i) => (
                  <Cell key={i} fill={intentColors[i]} />
                ))}
              </Pie>
              <ChartLegend content={<ChartLegendContent nameKey="label" />} />
            </PieChart>
          </ChartContainer>
        </SectionCard>
        <SectionCard title="Local search visibility" description="Share of local dining searches where you appear (%)">
          <ChartContainer config={visConfig} className="aspect-auto h-64 w-full">
            <BarChart data={data.localVisibility} margin={{ left: -16, right: 8, top: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} />
              <YAxis tickLine={false} axisLine={false} unit="%" />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="you" fill="var(--color-you)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="competitors" fill="var(--color-competitors)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        </SectionCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <SectionCard className="lg:col-span-3" title="Competitor keyword gaps" description="Keywords competitors rank for where you don't (or rank low)">
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-5 pb-2 font-medium">Keyword</th>
                  <th className="pb-2 text-right font-medium">You</th>
                  <th className="pb-2 text-right font-medium">Tandoor House</th>
                  <th className="pb-2 text-right font-medium">Masala Lane</th>
                  <th className="px-5 pb-2 text-right font-medium">Volume</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {data.gaps.map((g) => (
                  <tr key={g.keyword} className="border-b last:border-0">
                    <td className="px-5 py-2.5 font-medium">{g.keyword}</td>
                    <td className={cn("py-2.5 text-right", g.you ? "" : "text-danger")}>{g.you ? `#${g.you}` : "Not ranking"}</td>
                    <td className="py-2.5 text-right">{g.competitorA ? `#${g.competitorA}` : "—"}</td>
                    <td className="py-2.5 text-right">{g.competitorB ? `#${g.competitorB}` : "—"}</td>
                    <td className="px-5 py-2.5 text-right">{formatNumber(g.volume)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
        <SectionCard className="lg:col-span-2" title="Content gaps" description="Topics with demand you haven't covered">
          <ul className="divide-y">
            {data.contentGaps.map((c) => (
              <li key={c.topic} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div>
                  <p className="text-sm font-medium">{c.topic}</p>
                  <p className="text-xs text-muted-foreground">{c.competitorsCovering} competitors cover this</p>
                </div>
                <Badge variant={c.searchDemand === "High" ? "primary" : "muted"}>{c.searchDemand} demand</Badge>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>

      <SectionCard title="GEO visibility — AI assistant answers" description="How AI assistants answer common diner questions today">
        <div className="grid gap-3 md:grid-cols-2">
          {data.geoPrompts.map((p) => (
            <div key={p.prompt} className={cn("rounded-lg border p-3", p.mentioned ? "border-success/30 bg-success-soft/50" : "")}>
              <div className="flex items-start gap-2">
                {p.mentioned ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-danger" />}
                <div>
                  <p className="text-sm font-medium">"{p.prompt}"</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {p.mentioned ? "You're cited." : "Not cited."} Cited: {p.competitorsCited.join(", ")}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Prioritized recommendations">
        <Tabs defaultValue="on-page">
          <TabsList className="h-auto flex-wrap">
            {(Object.keys(areaLabels) as Recommendation["area"][]).map((a) => (
              <TabsTrigger key={a} value={a}>
                {areaLabels[a]}
              </TabsTrigger>
            ))}
          </TabsList>
          {(Object.keys(areaLabels) as Recommendation["area"][]).map((a) => (
            <TabsContent key={a} value={a} className="mt-4 space-y-2">
              {data.recommendations
                .filter((r) => r.area === a)
                .map((r) => (
                  <div key={r.id} className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{r.title}</p>
                      <p className="text-xs text-muted-foreground">{r.detail}</p>
                    </div>
                    <StatusBadge kind="priority" value={r.priority} />
                  </div>
                ))}
            </TabsContent>
          ))}
        </Tabs>
      </SectionCard>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, sub }: { icon: typeof Search; label: string; value: string; sub: string }) {
  return (
    <div className="surface flex items-center gap-3 p-4">
      <span className="grid size-9 place-items-center rounded-lg bg-primary-soft text-primary">
        <Icon className="size-4" />
      </span>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="tabular text-lg font-semibold leading-tight">{value}</p>
        <p className="text-[11px] text-muted-foreground">{sub}</p>
      </div>
    </div>
  );
}
