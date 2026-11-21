import { CheckCircle2, CircleAlert, CircleDot, Clock3 } from "lucide-react";

import { AgentAvatar } from "@/components/agents/agent-avatar";
import { agentShortNames } from "@/components/agents/agent-meta";
import { timeAgo } from "@/lib/format";
import type { ActivityEvent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EmptyState } from "./states";

const statusIcon = {
  success: { Icon: CheckCircle2, className: "text-success" },
  failed: { Icon: CircleAlert, className: "text-danger" },
  pending: { Icon: Clock3, className: "text-warning" },
  info: { Icon: CircleDot, className: "text-muted-foreground" },
};

export function ActivityFeed({ events, compact = false }: { events: ActivityEvent[]; compact?: boolean }) {
  if (events.length === 0) {
    return <EmptyState title="No activity yet" description="Agent activity will appear here as your AI team works." />;
  }
  return (
    <ol className="relative space-y-0">
      {events.map((e, i) => {
        const s = statusIcon[e.status];
        return (
          <li key={e.id} className="relative flex gap-3 pb-4 last:pb-0">
            {i < events.length - 1 && <span className="absolute top-8 bottom-0 left-[13px] w-px bg-border" aria-hidden />}
            <AgentAvatar agentId={e.agentId} size="sm" />
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex items-start justify-between gap-2">
                <p className={cn("text-sm text-foreground", compact && "line-clamp-2")}>
                  <span className="font-medium">{agentShortNames[e.agentId]}</span>
                  <span className="text-muted-foreground"> · </span>
                  {e.message}
                </p>
                <s.Icon className={cn("mt-0.5 size-3.5 shrink-0", s.className)} />
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                <span>{timeAgo(e.timestamp)}</span>
                {e.detail && (
                  <>
                    <span aria-hidden>·</span>
                    <span className="truncate">{e.detail}</span>
                  </>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
