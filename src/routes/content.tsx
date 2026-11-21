import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, FileText, LayoutList, Megaphone, MessageSquareText, Search, Share2 } from "lucide-react";
import { useMemo, useState } from "react";

import { PageHeader } from "@/components/shared/page-header";
import { SectionCard } from "@/components/shared/section-card";
import { EmptyState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { ContentEditor } from "@/components/content/content-editor";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SAMPLE_NOW } from "@/data/workspace";
import { BUSINESS_TZ, formatShortDate, timeAgo } from "@/lib/format";
import type { ContentItem, ContentStatus, ContentType } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/store/app-store";

export const Route = createFileRoute("/content")({
  head: () => ({
    meta: [
      { title: "Content Studio — GrowthPilot AI" },
      { name: "description", content: "Review, edit and approve AI-generated social posts, captions, blog articles and campaign copy." },
      { property: "og:title", content: "Content Studio — GrowthPilot AI" },
      { property: "og:description", content: "AI-drafted content, ready for your review." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ContentPage,
});

const typeMeta: Record<ContentType, { label: string; icon: typeof FileText }> = {
  social: { label: "Social post", icon: Share2 },
  caption: { label: "Caption", icon: MessageSquareText },
  blog: { label: "SEO blog", icon: FileText },
  campaign: { label: "Campaign copy", icon: Megaphone },
};

type StatusFilter = "all" | ContentStatus;

function ContentPage() {
  const { state } = useAppStore();
  const [status, setStatus] = useState<StatusFilter>("all");
  const [type, setType] = useState<"all" | ContentType>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(state.content[0]?.id ?? "");
  const [view, setView] = useState("library");

  const items = state.content.filter(
    (c) =>
      (status === "all" || c.status === status) &&
      (type === "all" || c.type === type) &&
      (!query.trim() || `${c.title} ${c.body}`.toLowerCase().includes(query.trim().toLowerCase())),
  );
  const selected = state.content.find((c) => c.id === selectedId) ?? items[0];
  const count = (s: ContentStatus) => state.content.filter((c) => c.status === s).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Content Studio"
        eyebrow="Content Creation Agent · drafting 'Weeknight Thali' launch posts"
        description="Everything your Content Agent writes lands here first. Edit, regenerate, and request approval — nothing is posted without you."
      />

      <Tabs value={view} onValueChange={setView}>
        <TabsList>
          <TabsTrigger value="library">
            <LayoutList className="size-4" /> Library
          </TabsTrigger>
          <TabsTrigger value="calendar">
            <CalendarDays className="size-4" /> Calendar
          </TabsTrigger>
        </TabsList>

        <TabsContent value="library" className="mt-4 space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <Tabs value={status} onValueChange={(v) => setStatus(v as StatusFilter)}>
              <TabsList className="h-auto flex-wrap">
                <TabsTrigger value="all">All {state.content.length}</TabsTrigger>
                <TabsTrigger value="draft">Drafts {count("draft")}</TabsTrigger>
                <TabsTrigger value="pending_approval">Pending {count("pending_approval")}</TabsTrigger>
                <TabsTrigger value="approved">Approved {count("approved")}</TabsTrigger>
                <TabsTrigger value="scheduled">Scheduled {count("scheduled")}</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="flex gap-2">
              <div className="relative flex-1 lg:w-60 lg:flex-none">
                <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search content" className="pl-9" aria-label="Search content" />
              </div>
              <Select value={type} onValueChange={(v) => setType(v as typeof type)}>
                <SelectTrigger className="w-40" aria-label="Content type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All types</SelectItem>
                  {(Object.keys(typeMeta) as ContentType[]).map((t) => (
                    <SelectItem key={t} value={t}>
                      {typeMeta[t].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
            <div className="space-y-2">
              {items.length === 0 ? (
                <EmptyState title="No content matches" description="Try another status, type or search." />
              ) : (
                items.map((c) => <ContentRow key={c.id} item={c} active={selected?.id === c.id} onSelect={() => setSelectedId(c.id)} />)
              )}
            </div>
            {selected && items.some((i) => i.id === selected.id) ? (
              <ContentEditor item={selected} />
            ) : (
              <EmptyState title="Select a piece of content" description="Choose an item to preview and edit it." className="min-h-80" />
            )}
          </div>
        </TabsContent>

        <TabsContent value="calendar" className="mt-4">
          <ContentCalendar
            items={state.content}
            onOpen={(id) => {
              setSelectedId(id);
              setStatus("all");
              setType("all");
              setQuery("");
              setView("library");
            }}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ContentRow({ item, active, onSelect }: { item: ContentItem; active: boolean; onSelect: () => void }) {
  const Icon = typeMeta[item.type].icon;
  return (
    <button
      onClick={onSelect}
      className={cn(
        "surface flex w-full items-start gap-3 p-3 text-left transition-colors hover:border-primary/30",
        active && "border-primary/50 ring-1 ring-primary/30",
      )}
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{item.title}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {typeMeta[item.type].label} · {item.platform} · {timeAgo(item.updatedAt)}
        </span>
      </span>
      <StatusBadge kind="content" value={item.status} />
    </button>
  );
}

const dayKeyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: BUSINESS_TZ, year: "numeric", month: "2-digit", day: "2-digit" });

function ContentCalendar({ items, onOpen }: { items: ContentItem[]; onOpen: (id: string) => void }) {
  const days = useMemo(() => {
    const start = new Date(SAMPLE_NOW);
    return Array.from({ length: 14 }, (_, i) => new Date(start.getTime() + i * 86400000).toISOString());
  }, []);
  const scheduled = items.filter((i) => i.scheduledFor);
  const unscheduled = items.filter((i) => !i.scheduledFor && i.status !== "approved");

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_280px]">
      <SectionCard title="Next two weeks" description="Scheduled posts publish only after approval">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {days.map((d) => {
            const key = dayKeyFmt.format(new Date(d));
            const dayItems = scheduled.filter((s) => dayKeyFmt.format(new Date(s.scheduledFor!)) === key);
            return (
              <div key={d} className="min-h-28 rounded-lg border bg-muted/20 p-2">
                <p className="text-[11px] font-medium text-muted-foreground">{formatShortDate(d)}</p>
                <div className="mt-1.5 space-y-1">
                  {dayItems.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => onOpen(s.id)}
                      className={cn(
                        "block w-full truncate rounded px-1.5 py-1 text-left text-[11px] font-medium",
                        s.status === "pending_approval" ? "bg-warning-soft text-warning" : s.status === "draft" ? "bg-muted text-muted-foreground" : "bg-info-soft text-info",
                      )}
                      title={s.title}
                    >
                      {s.title}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </SectionCard>
      <SectionCard title="Unscheduled" description="Drafts and pending items">
        {unscheduled.length === 0 ? (
          <p className="text-sm text-muted-foreground">Everything is scheduled.</p>
        ) : (
          <ul className="space-y-2">
            {unscheduled.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-2 rounded-md border p-2">
                <span className="truncate text-xs font-medium">{u.title}</span>
                <StatusBadge kind="content" value={u.status} />
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
