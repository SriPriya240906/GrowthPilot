import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Megaphone, Search } from "lucide-react";
import { useState } from "react";

import { PageHeader } from "@/components/shared/page-header";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDate } from "@/lib/format";
import type { CampaignStatus } from "@/lib/types";
import { useAppStore } from "@/store/app-store";
import { CalendarClock, CheckCircle2, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/campaigns/")({
  head: () => ({
    meta: [
      { title: "Campaigns — GrowthPilot AI" },
      { name: "description", content: "Campaigns prepared by your Campaign Execution Agent, with status, schedule and approval workflow." },
      { property: "og:title", content: "Campaigns — GrowthPilot AI" },
      { property: "og:description", content: "Plan, approve and track marketing campaigns." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CampaignsPage,
});

function CampaignsPage() {
  const { state } = useAppStore();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | CampaignStatus>("all");
  const [platform, setPlatform] = useState("all");

  const platforms = Array.from(new Set(state.campaigns.map((c) => c.platform)));
  const list = state.campaigns.filter(
    (c) =>
      (status === "all" || c.status === status) &&
      (platform === "all" || c.platform === platform) &&
      (!query.trim() || `${c.name} ${c.objective}`.toLowerCase().includes(query.trim().toLowerCase())),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campaigns"
        eyebrow="Campaign Execution Agent"
        description="Campaigns are prepared by your AI team and only launched after you approve them."
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total campaigns" value={state.campaigns.length} icon={Megaphone} />
        <StatCard label="Awaiting approval" value={state.campaigns.filter((c) => c.status === "awaiting_approval").length} icon={ShieldCheck} tone="warning" to="/approvals" />
        <StatCard label="Scheduled" value={state.campaigns.filter((c) => c.status === "scheduled").length} icon={CalendarClock} />
        <StatCard label="Completed" value={state.campaigns.filter((c) => c.status === "completed").length} icon={CheckCircle2} />
      </div>

      <SectionCard
        title="All campaigns"
        action={
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" className="h-8 w-40 pl-8 text-xs" aria-label="Search campaigns" />
            </div>
            <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
              <SelectTrigger className="h-8 w-40 text-xs" aria-label="Status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="awaiting_approval">Awaiting approval</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="paused">Paused</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
            <Select value={platform} onValueChange={setPlatform}>
              <SelectTrigger className="h-8 w-40 text-xs" aria-label="Platform">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All platforms</SelectItem>
                {platforms.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      >
        {list.length === 0 ? (
          <EmptyState icon={Megaphone} title="No campaigns match" description="Adjust the filters to see more campaigns." />
        ) : (
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-5 pb-2 font-medium">Campaign</th>
                  <th className="pb-2 font-medium">Platform</th>
                  <th className="pb-2 font-medium">Type</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium">Scheduled</th>
                  <th className="pb-2 font-medium">Approval</th>
                  <th className="px-5 pb-2" />
                </tr>
              </thead>
              <tbody>
                {list.map((c) => (
                  <tr
                    key={c.id}
                    className="group cursor-pointer border-b last:border-0 hover:bg-muted/40"
                    onClick={() => navigate({ to: "/campaigns/$campaignId", params: { campaignId: c.id } })}
                  >
                    <td className="px-5 py-3">
                      <Link to="/campaigns/$campaignId" params={{ campaignId: c.id }} className="font-medium group-hover:text-primary" onClick={(e) => e.stopPropagation()}>
                        {c.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">{c.objective}</p>
                    </td>
                    <td className="py-3 text-xs">{c.platform}</td>
                    <td className="py-3 text-xs text-muted-foreground">{c.type}</td>
                    <td className="py-3">
                      <StatusBadge kind="campaign" value={c.status} />
                    </td>
                    <td className="tabular py-3 text-xs whitespace-nowrap">{formatDate(c.scheduledDate)}</td>
                    <td className="py-3">
                      <StatusBadge kind="approval" value={c.approval} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <ArrowRight className="ml-auto size-4 text-muted-foreground group-hover:text-primary" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
