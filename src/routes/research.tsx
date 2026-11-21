import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, Globe, Instagram, Lightbulb, MapPin, Search, Star, ThumbsDown, ThumbsUp, TrendingUp } from "lucide-react";
import { useState, type ReactNode } from "react";
import { PolarAngleAxis, PolarGrid, Radar, RadarChart } from "recharts";

import { PageHeader } from "@/components/shared/page-header";
import { scoreTone } from "@/components/shared/score-ring";
import { SectionCard } from "@/components/shared/section-card";
import { EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatCompact, formatNumber } from "@/lib/format";
import type { Competitor } from "@/lib/types";
import { cn } from "@/lib/utils";
import { queries } from "@/services/api";

export const Route = createFileRoute("/research")({
  head: () => ({
    meta: [
      { title: "Market Research — GrowthPilot AI" },
      { name: "description", content: "Competitor profiles, comparisons and local market trends gathered by your Market Research Agent." },
      { property: "og:title", content: "Market Research — GrowthPilot AI" },
      { property: "og:description", content: "Competitor intelligence and market trends for your business." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(queries.research()),
  component: ResearchPage,
});

const radarConfig = {
  you: { label: "Saffron Table", color: "var(--chart-1)" },
  leader: { label: "Local leader", color: "var(--chart-5)" },
} satisfies ChartConfig;

type SortKey = "localRank" | "rating" | "reviews" | "websiteScore" | "instagramFollowers";

function ResearchPage() {
  const { data } = useSuspenseQuery(queries.research());
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("localRank");
  const [selected, setSelected] = useState<Competitor | null>(null);

  const filtered = data.competitors
    .filter((c) => {
      const q = query.trim().toLowerCase();
      return !q || c.name.toLowerCase().includes(q) || c.category.toLowerCase().includes(q);
    })
    .sort((a, b) => (sort === "localRank" ? a.localRank - b.localRank : (b[sort] as number) - (a[sort] as number)));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Market Research"
        eyebrow="Market Research Agent · last run 6 min ago"
        description="Who you compete with locally, what they do well, and where the openings are. Collected from publicly available sources."
      />

      {/* Discovery */}
      <SectionCard
        title="Competitor discovery"
        description={`${data.competitors.length} competitors found within 2.5 km`}
        action={
          <div className="flex gap-2">
            <div className="relative">
              <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter" className="h-8 w-36 pl-8 text-xs sm:w-44" aria-label="Filter competitors" />
            </div>
          </div>
        }
      >
        {filtered.length === 0 ? (
          <EmptyState title="No competitors match" description="Try a different name or cuisine." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {filtered.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelected(c)}
                className="surface surface-interactive p-4 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{c.name}</p>
                    <p className="text-xs text-muted-foreground">{c.category} · {c.priceLevel}</p>
                  </div>
                  <span className="tabular rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px]">#{c.localRank}</span>
                </div>
                <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><Star className="size-3.5 fill-warning text-warning" />{c.rating}</span>
                  <span>{formatNumber(c.reviews)} reviews</span>
                  <span className="flex items-center gap-1"><MapPin className="size-3" />{c.distanceKm} km</span>
                </div>
                <p className="mt-3 flex items-center gap-1 text-xs font-medium text-primary">
                  View profile <ArrowUpRight className="size-3" />
                </p>
              </button>
            ))}
          </div>
        )}
      </SectionCard>

      <div className="grid gap-6 xl:grid-cols-5">
        {/* Comparison table */}
        <SectionCard
          className="xl:col-span-3"
          title="Competitor comparison"
          description="How Saffron Table stacks up"
          action={
            <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
              <SelectTrigger className="h-8 w-40 text-xs" aria-label="Sort by">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="localRank">Sort: Local rank</SelectItem>
                <SelectItem value="rating">Sort: Rating</SelectItem>
                <SelectItem value="reviews">Sort: Reviews</SelectItem>
                <SelectItem value="websiteScore">Sort: Website score</SelectItem>
                <SelectItem value="instagramFollowers">Sort: Instagram</SelectItem>
              </SelectContent>
            </Select>
          }
        >
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-5 pb-2 font-medium">Business</th>
                  <th className="pb-2 text-right font-medium">Rank</th>
                  <th className="pb-2 text-right font-medium">Rating</th>
                  <th className="pb-2 text-right font-medium">Reviews</th>
                  <th className="pb-2 text-right font-medium">Website</th>
                  <th className="pb-2 text-right font-medium">Instagram</th>
                  <th className="px-5 pb-2 text-right font-medium">Posts/wk</th>
                </tr>
              </thead>
              <tbody className="tabular">
                <tr className="border-b bg-primary-soft/60">
                  <td className="px-5 py-2.5 font-medium text-primary">{data.own.name} (you)</td>
                  <td className="py-2.5 text-right">#{data.own.localRank}</td>
                  <td className="py-2.5 text-right">{data.own.rating}</td>
                  <td className="py-2.5 text-right">{formatNumber(data.own.reviews)}</td>
                  <td className={cn("py-2.5 text-right font-medium", scoreTone(data.own.websiteScore))}>{data.own.websiteScore}</td>
                  <td className="py-2.5 text-right">{formatCompact(data.own.instagramFollowers)}</td>
                  <td className="px-5 py-2.5 text-right">{data.own.postsPerWeek}</td>
                </tr>
                {filtered.map((c) => (
                  <tr key={c.id} className="cursor-pointer border-b last:border-0 hover:bg-muted/40" onClick={() => setSelected(c)}>
                    <td className="px-5 py-2.5 font-medium">{c.name}</td>
                    <td className="py-2.5 text-right">#{c.localRank}</td>
                    <td className="py-2.5 text-right">{c.rating}</td>
                    <td className="py-2.5 text-right">{formatNumber(c.reviews)}</td>
                    <td className={cn("py-2.5 text-right font-medium", scoreTone(c.websiteScore))}>{c.websiteScore}</td>
                    <td className="py-2.5 text-right">{formatCompact(c.instagramFollowers)}</td>
                    <td className="px-5 py-2.5 text-right">{c.postsPerWeek}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard className="xl:col-span-2" title="Competitive position" description="Index 0–100 vs. the local leader">
          <ChartContainer config={radarConfig} className="mx-auto aspect-square max-h-72 w-full">
            <RadarChart data={data.radar} outerRadius="72%">
              <ChartTooltip content={<ChartTooltipContent />} />
              <PolarGrid />
              <PolarAngleAxis dataKey="label" tick={{ fontSize: 11 }} />
              <Radar dataKey="leader" stroke="var(--color-leader)" fill="var(--color-leader)" fillOpacity={0.12} />
              <Radar dataKey="you" stroke="var(--color-you)" fill="var(--color-you)" fillOpacity={0.3} />
              <ChartLegend content={<ChartLegendContent />} />
            </RadarChart>
          </ChartContainer>
        </SectionCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Market trends" description="Local demand signals">
          <ul className="space-y-3">
            {data.trends.map((t) => (
              <li key={t.id} className="flex gap-3 rounded-lg border p-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-md bg-info-soft text-info">
                  <TrendingUp className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium">{t.title}</p>
                    <span className="tabular text-xs font-medium text-success">+{t.momentum}% YoY</span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{t.description}</p>
                  <Badge variant={t.relevance === "high" ? "primary" : "muted"} className="mt-2 capitalize">
                    {t.relevance} relevance
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        </SectionCard>

        <SectionCard title="Growth opportunities" description="Where competitors leave room">
          <ul className="space-y-3">
            {data.opportunities.map((o) => (
              <li key={o.title} className="flex gap-3 rounded-lg bg-primary-soft/60 p-3">
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-medium">{o.title}</p>
                  <p className="text-xs text-muted-foreground">{o.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle>{selected.name}</SheetTitle>
                <SheetDescription>
                  {selected.category} · {selected.priceLevel} · {selected.distanceKm} km away · Local rank #{selected.localRank}
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-5 px-4 pb-6">
                <div className="grid grid-cols-3 gap-2">
                  <Metric label="Rating" value={`${selected.rating}★`} />
                  <Metric label="Reviews" value={formatNumber(selected.reviews)} />
                  <Metric label="Site score" value={String(selected.websiteScore)} />
                </div>
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Website</h4>
                  <p className="flex items-center gap-2 text-sm"><Globe className="size-4 text-muted-foreground" />{selected.website}</p>
                </div>
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Social presence</h4>
                  <p className="flex items-center gap-2 text-sm">
                    <Instagram className="size-4 text-muted-foreground" />
                    {formatNumber(selected.instagramFollowers)} followers · {selected.postsPerWeek} posts/week
                  </p>
                </div>
                <ListBlock title="Marketing strategies" items={selected.strategies} icon={<Lightbulb className="size-3.5 text-primary" />} />
                <ListBlock title="Strengths" items={selected.strengths} icon={<ThumbsUp className="size-3.5 text-success" />} />
                <ListBlock title="Weaknesses" items={selected.weaknesses} icon={<ThumbsDown className="size-3.5 text-danger" />} />
                <Button variant="outline" className="w-full" onClick={() => setSelected(null)}>
                  Close
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-muted/30 p-2.5 text-center">
      <p className="tabular text-base font-semibold">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}

function ListBlock({ title, items, icon }: { title: string; items: string[]; icon: ReactNode }) {
  return (
    <div className="space-y-2">
      <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h4>
      <ul className="space-y-1.5">
        {items.map((i) => (
          <li key={i} className="flex items-start gap-2 text-sm">
            <span className="mt-1">{icon}</span>
            {i}
          </li>
        ))}
      </ul>
    </div>
  );
}
