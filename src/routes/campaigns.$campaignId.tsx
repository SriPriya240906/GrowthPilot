import { zodResolver } from "@hookform/resolvers/zod";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, Check, Lock, Rocket, Send, ShieldCheck, Users } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { SampleDataBadge } from "@/components/shared/sample-data-badge";
import { SectionCard } from "@/components/shared/section-card";
import { EmptyState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { campaigns as seedCampaigns } from "@/data/campaigns";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Campaign } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/store/app-store";

export const Route = createFileRoute("/campaigns/$campaignId")({
  loader: ({ params }) => {
    const c = seedCampaigns.find((x) => x.id === params.campaignId);
    if (!c) throw notFound();
    return { name: c.name, objective: c.objective };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData ? `${loaderData.name} — Campaigns — GrowthPilot AI` : "Campaign — GrowthPilot AI" },
      { name: "description", content: loaderData ? `Campaign objective: ${loaderData.objective}` : "Campaign details and approval workflow." },
      { property: "og:title", content: loaderData ? `${loaderData.name} — GrowthPilot AI` : "Campaign — GrowthPilot AI" },
      { property: "og:description", content: loaderData ? `Campaign objective: ${loaderData.objective}` : "Campaign details and approval workflow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  notFoundComponent: () => (
    <EmptyState
      title="Campaign not found"
      action={
        <Button asChild variant="outline" size="sm">
          <Link to="/campaigns">Back to campaigns</Link>
        </Button>
      }
    />
  ),
  component: CampaignDetail,
});

const steps: { key: string; label: string }[] = [
  { key: "draft", label: "Prepared" },
  { key: "awaiting_approval", label: "Owner approval" },
  { key: "scheduled", label: "Scheduled" },
  { key: "active", label: "Running" },
  { key: "completed", label: "Completed" },
];

function stepIndex(c: Campaign) {
  if (c.status === "paused") return 3;
  return steps.findIndex((s) => s.key === c.status);
}

const budgetSchema = z.object({
  budget: z
    .string()
    .trim()
    .refine((v) => /^\d+$/.test(v), "Enter a whole dollar amount")
    .refine((v) => Number(v) >= 20 && Number(v) <= 10000, "Budget must be between $20 and $10,000"),
});

function CampaignDetail() {
  const { campaignId } = Route.useParams();
  const { state, dispatch } = useAppStore();
  const campaign = state.campaigns.find((c) => c.id === campaignId)!;
  const current = stepIndex(campaign);
  const locked = campaign.approval === "approved" || campaign.status === "awaiting_approval";
  const isPaid = campaign.budget !== null;

  const form = useForm<z.infer<typeof budgetSchema>>({
    resolver: zodResolver(budgetSchema),
    values: { budget: campaign.budget ? String(campaign.budget) : "" },
  });

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/campaigns">
          <ArrowLeft /> All campaigns
        </Link>
      </Button>

      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{campaign.name}</h1>
            <StatusBadge kind="campaign" value={campaign.status} />
            <SampleDataBadge />
          </div>
          <p className="text-sm text-muted-foreground">
            {campaign.objective} · {campaign.platform} · {campaign.type} · {formatDate(campaign.scheduledDate)}
          </p>
        </div>
      </div>

      {/* Execution status */}
      <SectionCard title="Execution status">
        <ol className="grid gap-3 sm:grid-cols-5">
          {steps.map((s, i) => {
            const done = i < current || campaign.status === "completed";
            const active = i === current && campaign.status !== "completed";
            return (
              <li key={s.key} className="flex items-center gap-2 sm:flex-col sm:items-start">
                <div className="flex w-full items-center gap-2">
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full border text-[11px] font-semibold",
                      done && "border-success bg-success text-primary-foreground",
                      active && "border-primary bg-primary-soft text-primary",
                    )}
                  >
                    {done ? <Check className="size-3.5" /> : i + 1}
                  </span>
                  {i < steps.length - 1 && <span className={cn("hidden h-px flex-1 sm:block", done ? "bg-success" : "bg-border")} />}
                </div>
                <span className={cn("text-xs", active ? "font-medium text-foreground" : "text-muted-foreground")}>
                  {s.key === "active" && campaign.status === "paused" ? "Paused" : s.label}
                </span>
              </li>
            );
          })}
        </ol>
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <SectionCard title="Campaign strategy">
            <p className="text-sm leading-relaxed">{campaign.strategy}</p>
          </SectionCard>
          <SectionCard title="Target audience">
            <p className="flex items-start gap-2 text-sm leading-relaxed">
              <Users className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              {campaign.audience}
            </p>
          </SectionCard>
          <SectionCard title="Content & creative preview">
            <div className="mx-auto max-w-md overflow-hidden rounded-xl border">
              <div className="grid aspect-video place-items-center bg-gradient-to-br from-primary-soft to-info-soft p-6 text-center">
                <p className="text-lg font-semibold text-accent-foreground">{campaign.creative.headline}</p>
              </div>
              <div className="space-y-3 p-4">
                <p className="text-sm">{campaign.creative.body}</p>
                <span className="inline-flex rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">{campaign.creative.cta}</span>
                <p className="text-[11px] text-muted-foreground">Sponsored · {campaign.platform}</p>
              </div>
            </div>
          </SectionCard>
        </div>

        <div className="space-y-6">
          <ApprovalPanel campaign={campaign} onRequest={() => {
            dispatch({ type: "campaign/requestApproval", campaignId: campaign.id });
            toast.success("Approval requested", { description: "Find it in the Approval Center." });
          }} />

          {isPaid && (
            <SectionCard title="Budget" description={locked ? "Locked while awaiting or after approval" : "Total spend for this campaign"}>
              <Form {...form}>
                <form
                  noValidate
                  className="space-y-3"
                  onSubmit={form.handleSubmit((v) => {
                    dispatch({ type: "campaign/update", campaignId: campaign.id, patch: { budget: Number(v.budget) } });
                    toast.success(`Budget set to ${formatCurrency(Number(v.budget))}`);
                  })}
                >
                  <FormField
                    control={form.control}
                    name="budget"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Total budget (USD)</FormLabel>
                        <FormControl>
                          <Input inputMode="numeric" disabled={locked} {...field} />
                        </FormControl>
                        <FormDescription>$20 – $10,000</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" size="sm" variant="outline" disabled={locked} className="w-full">
                    {locked ? <Lock /> : <Check />} Save budget
                  </Button>
                </form>
              </Form>
            </SectionCard>
          )}

          <SectionCard title="Performance indicators" action={<SampleDataBadge label="Sample" />}>
            <dl className="grid grid-cols-2 gap-3">
              {campaign.metrics.map((m) => (
                <div key={m.label} className="rounded-lg border bg-muted/30 p-3">
                  <dt className="text-[11px] text-muted-foreground">{m.label}</dt>
                  <dd className="tabular text-base font-semibold">{m.value}</dd>
                </div>
              ))}
            </dl>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

function ApprovalPanel({ campaign, onRequest }: { campaign: Campaign; onRequest: () => void }) {
  return (
    <div className="surface overflow-hidden">
      <div className="flex items-center gap-2 border-b bg-sidebar px-5 py-3 text-sidebar-accent-foreground">
        <ShieldCheck className="size-4 text-sidebar-primary" />
        <p className="text-sm font-semibold">Approval workflow</p>
      </div>
      <div className="space-y-3 p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Approval status</span>
          <StatusBadge kind="approval" value={campaign.approval} />
        </div>
        {campaign.status === "completed" ? (
          <p className="text-sm text-muted-foreground">This campaign was approved by you and has finished running.</p>
        ) : campaign.approval === "approved" ? (
          <p className="text-sm text-muted-foreground">
            Approved. The Campaign Agent will run it on schedule once {campaign.platform} is connected in Settings.
          </p>
        ) : campaign.status === "awaiting_approval" ? (
          <>
            <p className="text-sm text-muted-foreground">Waiting for your decision. Nothing has been published or spent.</p>
            <Button asChild className="w-full">
              <Link to="/approvals">
                <ShieldCheck /> Review in Approval Center
              </Link>
            </Button>
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {campaign.approval === "rejected"
                ? "This campaign was rejected. Edit and resubmit when ready."
                : campaign.approval === "changes_requested"
                  ? "You requested changes. Resubmit once they're addressed."
                  : "Ready for review. Submit it for your approval before it can launch."}
            </p>
            <Button className="w-full" onClick={onRequest}>
              <Send /> Request approval
            </Button>
          </>
        )}
        <Button variant="outline" className="w-full" disabled>
          <Rocket /> {campaign.approval !== "approved" ? "Launch (requires approval)" : campaign.status === "completed" ? "Launched" : "Launch (connect platform first)"}
        </Button>
      </div>
    </div>
  );
}
