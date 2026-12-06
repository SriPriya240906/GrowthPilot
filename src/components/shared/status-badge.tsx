import { Badge, type BadgeProps } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type {
  AgentStatus,
  ApprovalStatus,
  CampaignStatus,
  ContentStatus,
  Level,
  Priority,
  Severity,
  TaskStatus,
} from "@/lib/types";

type Variant = NonNullable<BadgeProps["variant"]>;
type Entry = { label: string; variant: Variant; dot?: boolean };

const agentStatus: Record<AgentStatus, Entry> = {
  running: { label: "Running", variant: "primary", dot: true },
  queued: { label: "Queued", variant: "info" },
  idle: { label: "Idle", variant: "muted" },
  waiting: { label: "Waiting for Approval", variant: "warning" },
  error: { label: "Failed", variant: "danger" },
  completed: { label: "Completed", variant: "success" },
  skipped: { label: "Skipped", variant: "muted" },
};

const taskStatus: Record<TaskStatus, Entry> = {
  queued: { label: "Queued", variant: "muted" },
  running: { label: "Running", variant: "primary", dot: true },
  completed: { label: "Completed", variant: "success" },
  failed: { label: "Failed", variant: "danger" },
  waiting_approval: { label: "Needs approval", variant: "warning" },
  retrying: { label: "Retrying", variant: "info", dot: true },
};

const approvalStatus: Record<ApprovalStatus, Entry> = {
  pending: { label: "Pending", variant: "warning" },
  approved: { label: "Approved", variant: "success" },
  rejected: { label: "Rejected", variant: "danger" },
  changes_requested: { label: "Changes requested", variant: "info" },
};

const contentStatus: Record<ContentStatus, Entry> = {
  draft: { label: "Draft", variant: "muted" },
  pending_approval: { label: "Pending approval", variant: "warning" },
  approved: { label: "Approved", variant: "success" },
  scheduled: { label: "Scheduled", variant: "info" },
};

const campaignStatus: Record<CampaignStatus, Entry> = {
  draft: { label: "Draft", variant: "muted" },
  awaiting_approval: { label: "Awaiting approval", variant: "warning" },
  scheduled: { label: "Scheduled", variant: "info" },
  active: { label: "Active", variant: "primary", dot: true },
  paused: { label: "Paused", variant: "secondary" },
  completed: { label: "Completed", variant: "success" },
};

const severity: Record<Severity, Entry> = {
  critical: { label: "Critical", variant: "danger" },
  high: { label: "High", variant: "warning" },
  medium: { label: "Medium", variant: "info" },
  low: { label: "Low", variant: "muted" },
};

const priority: Record<Priority, Entry> = {
  high: { label: "High priority", variant: "danger" },
  medium: { label: "Medium priority", variant: "warning" },
  low: { label: "Low priority", variant: "muted" },
};

const maps = {
  agent: agentStatus,
  task: taskStatus,
  approval: approvalStatus,
  content: contentStatus,
  campaign: campaignStatus,
  severity,
  priority,
} as const;

type Maps = typeof maps;

export function StatusBadge<K extends keyof Maps>({
  kind,
  value,
  className,
}: {
  kind: K;
  value: keyof Maps[K];
  className?: string;
}) {
  const entry = (maps[kind] as Record<string, Entry>)[value as string];
  if (!entry) return null;
  return (
    <Badge variant={entry.variant} className={className}>
      {entry.dot && <span className="pulse-dot size-1.5 rounded-full bg-current" />}
      {entry.label}
    </Badge>
  );
}

const levelTone: Record<Level, string> = {
  high: "text-success",
  medium: "text-warning",
  low: "text-muted-foreground",
};

/** Three-bar meter for impact / effort / difficulty. `invert` makes "high" read as bad (effort). */
export function LevelMeter({ label, value, invert = false }: { label: string; value: Level; invert?: boolean }) {
  const filled = value === "high" ? 3 : value === "medium" ? 2 : 1;
  const tone = invert
    ? value === "high"
      ? "text-danger"
      : value === "medium"
        ? "text-warning"
        : "text-success"
    : levelTone[value];
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("flex items-end gap-0.5", tone)} aria-label={`${label}: ${value}`}>
        {[1, 2, 3].map((i) => (
          <span
            key={i}
            className={cn("w-1 rounded-sm", i <= filled ? "bg-current" : "bg-border")}
            style={{ height: 4 + i * 3 }}
          />
        ))}
      </span>
      <span className="font-medium capitalize text-foreground">{value}</span>
    </div>
  );
}
