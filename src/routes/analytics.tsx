import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDownRight, ArrowRight, ArrowUpRight, CheckCircle2, Lightbulb, PlugZap, Stethoscope } from "lucide-react";
import { toast } from "sonner";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import { AgentAvatar } from "@/components/agents/agent-avatar";
import { PageHeader } from "@/components/shared/page-header";
import { SectionCard } from "@/components/shared/section-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { queries } from "@/services/api";
import { useAppStore } from "@/store/app-store";
import { useState, type ReactNode } from "react";

export const Route = createFileRoute("/analytics")({
  head: () => ({
    meta: [
      { title: "Performance Analytics — GrowthPilot AI" },
      { name: "description", content: "Traffic, search visibility, keyword rankings, social engagement and campaign results — with AI optimization recommendations." },
      { property: "og:title", content: "Performance Analytics — GrowthPilot AI" },
      { property: "og:description", content: "Growth trends and next-best actions from your Performance Agent." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(queries.analytics()),
  component: AnalyticsPage,
});

const trafficConfig = {
  sessions: { label: "All sessions", color: "var(--chart-1)" },
  organic: { label: "Organic search", color: "var(--chart-2)" },
  social: { label: "Social", color: "var(--chart-3)" },
} satisfies ChartConfig;
const visConfig = {
  you: { label: "Saffron Table", color: "var(--chart-1)" },
  leader: { label: "Local leader", color: "var(--chart-5)" },
} satisfies ChartConfig;
const socialConfig = { engagement: { label: "Engagement %", color: "var(--chart-1)" } } satisfies ChartConfig;

function AnalyticsPage() {
  const { data } = useSuspenseQuery(queries.analytics());
  const { state } = useAppStore();
  const [series, setSeries] = useState<"all" | "organic" | "social">("all");
  const connected = state.integrations.filter((i) => i.connected && ["ga4", "gsc", "meta"].includes(i.id));
  const maxFunnel = data.funnel[0]?.value ?? 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performance Analytics"
        eyebrow="Performance Optimization Agent"
        description="How your growth activities are performing, and what your Performance Agent recommends next."
      />

      <div className={cn("surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center", connected.length === 0 && "border-sample/30 bg-sample-soft")}>
        <PlugZap className="size-5 shrink-0 text-sample" />
        <div className="flex-1 text-sm">
          <p className="font-medium">Showing sample data — no analytics sources connected</p>
          <p className="text-xs text-muted-foreground">
            Connect Google Analytics, Search Console and Instagram to replace these illustrative numbers with your real results.
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link to="/settings">Connect sources</Link>
        </Button>
      </div>

      <SectionCard
        title="Website traffic trends"
        description="Daily sessions, last 30 days"
        action={
          <Tabs value={series} onValueChange={(v) => setSeries(v as typeof series)}>
            <TabsList className="h-8">
              <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
              <TabsTrigger value="organic" className="text-xs">Organic</TabsTrigger>
              <TabsTrigger value="social" className="text-xs">Social</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      >
        <ChartContainer config={trafficConfig} className="aspect-auto h-64 w-full">
          <AreaChart data={data.traffic} margin={{ left: -16, right: 8, top: 8 }}>
            <defs>
              {(["sessions", "organic", "social"] as const).map((k) => (
                <linearGradient key={k} id={`fill-${k}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={`var(--color-${k})`} stopOpacity={0.25} />
                  <stop offset="95%" stopColor={`var(--color-${k})`} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} />
            <YAxis tickLine={false} axisLine={false} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            {(series === "all" ? (["sessions", "organic", "social"] as const) : ([series] as const)).map((k) => (
              <Area key={k} dataKey={k} type="monotone" stroke={`var(--color-${k})`} fill={`url(#fill-${k})`} strokeWidth={2} />
            ))}
          </AreaChart>
        </ChartContainer>
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Search visibility" description="Share of local queries, weekly">
          <ChartContainer config={visConfig} className="aspect-auto h-56 w-full">
            <LineChart data={data.visibility} margin={{ left: -16, right: 8, top: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} />
              <YAxis tickLine={false} axisLine={false} unit="%" />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Line dataKey="you" stroke="var(--color-you)" strokeWidth={2} dot={{ r: 3 }} />
              <Line dataKey="leader" stroke="var(--color-leader)" strokeWidth={2} strokeDasharray="4 4" dot={false} />
            </LineChart>
          </ChartContainer>
        </SectionCard>
        <SectionCard title="Social engagement by format" description="Average engagement rate, last 30 days">
          <ChartContainer config={socialConfig} className="aspect-auto h-56 w-full">
            <BarChart data={data.social} margin={{ left: -16, right: 8, top: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} />
              <YAxis tickLine={false} axisLine={false} unit="%" />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="engagement" fill="var(--color-engagement)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        </SectionCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Keyword performance" description="Position change over 30 days">
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-5 pb-2 font-medium">Keyword</th>
                  <th className="pb-2 text-right font-medium">Rank</th>
                  <th className="pb-2 text-right font-medium">Change</th>
                  <th className="px-5 pb-2 text-right font-medium">Clicks</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {data.keywords.map((k) => (
                  <tr key={k.keyword} className="border-b last:border-0">
                    <td className="px-5 py-2.5">{k.keyword}</td>
                    <td className="py-2.5 text-right">#{k.rank}</td>
                    <td className={cn("py-2.5 text-right text-xs font-medium", k.change > 0 ? "text-success" : k.change < 0 ? "text-danger" : "text-muted-foreground")}>
                      {k.change > 0 ? `▲ ${k.change}` : k.change < 0 ? `▼ ${Math.abs(k.change)}` : "—"}
                    </td>
                    <td className="px-5 py-2.5 text-right">{k.clicks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
        <SectionCard title="Conversion indicators" description="From discovery to reservation (estimated)">
          <div className="space-y-3">
            {data.funnel.map((f, i) => (
              <div key={f.stage}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">{f.stage}</span>
                  <span className="tabular text-muted-foreground">
                    {formatNumber(f.value)}
                    {i > 0 && ` · ${((f.value / (data.funnel[i - 1]?.value ?? 1)) * 100).toFixed(0)}%`}
                  </span>
                </div>
                <div className="mt-1 h-6 overflow-hidden rounded-md bg-muted">
                  <div className="h-full rounded-md bg-primary/80" style={{ width: `${(f.value / maxFunnel) * 100}%`, opacity: 1 - i * 0.15 }} />
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Performance comparison" description="Last 30 days vs. previous 30 days">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {data.comparison.map((c) => (
            <div key={c.metric} className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">{c.metric}</p>
              <p className="tabular mt-1 text-lg font-semibold">{c.current}</p>
              <p className="tabular flex items-center gap-1 text-xs">
                <span className={cn("inline-flex items-center font-medium", c.change >= 0 ? "text-success" : "text-danger")}>
                  {c.change >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
                  {Math.abs(c.change)}%
                </span>
                <span className="text-muted-foreground">from {c.previous}</span>
              </p>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="How the Performance Agent optimizes"
        description="Detect a problem → diagnose the cause → recommend the next action"
        action={
          <Button asChild variant="ghost" size="sm">
            <Link to="/agents/$agentId" params={{ agentId: "performance" }}>
              Agent details <ArrowRight />
            </Link>
          </Button>
        }
      >
        <div className="space-y-3">
          {data.insights.map((ins) => (
            <div key={ins.id} className="grid gap-3 rounded-lg border p-4 md:grid-cols-[auto_1fr_1fr_1fr_auto] md:items-start">
              <AgentAvatar agentId="performance" size="sm" />
              <Step icon={<Stethoscope className="size-3.5" />} label="Problem" text={ins.problem} />
              <Step icon={<Lightbulb className="size-3.5" />} label="Diagnosis" text={ins.diagnosis} />
              <Step icon={<ArrowRight className="size-3.5" />} label="Recommended action" text={ins.action} />
              {ins.status === "applied" ? (
                <Badge variant="success" className="self-start">
                  <CheckCircle2 /> Applied
                </Badge>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  className="self-start"
                  onClick={() => toast.success("Sent to Strategy Agent", { description: "It'll be added to your plan for approval." })}
                >
                  Add to plan
                </Button>
              )}
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}

function Step({ icon, label, text }: { icon: ReactNode; label: string; text: string }) {
  return (
    <div>
      <p className="flex items-center gap-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {icon}
        {label}
      </p>
      <p className="mt-1 text-sm">{text}</p>
    </div>
  );
}
