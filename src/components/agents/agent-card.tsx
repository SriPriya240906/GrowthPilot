import { Link } from "@tanstack/react-router";
import { ArrowRight, Clock3 } from "lucide-react";

import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { timeAgo } from "@/lib/format";
import type { Agent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AgentAvatar } from "./agent-avatar";

export function AgentCard({ agent }: { agent: Agent }) {
  const lastRunText = agent.lastExecution ? `Last activity ${timeAgo(agent.lastExecution)}` : "Not run yet";

  return (
    <article
      className={cn(
        "surface surface-interactive flex flex-col",
        agent.status === "error" && "border-danger/30",
        agent.status === "waiting" && "border-warning/30",
      )}
    >
      <div className="flex items-start gap-3 p-5 pb-4">
        <AgentAvatar agentId={agent.id} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-semibold leading-tight">{agent.name}</h3>
            <StatusBadge kind="agent" value={agent.status} />
          </div>
          <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">{agent.purpose}</p>
        </div>
      </div>

      <div className="mx-5 rounded-lg bg-muted/50 px-3 py-2.5">
        <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          {agent.status === "error"
            ? "Failure details"
            : agent.status === "completed"
              ? "Latest output"
              : "Current task"}
        </p>
        <p
          className={cn(
            "mt-0.5 line-clamp-3 text-sm",
            agent.status === "error" ? "text-danger" : "text-foreground",
          )}
        >
          {agent.error || agent.summary || agent.currentTask}
        </p>
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 px-5 py-4">
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Clock3 className="size-3.5" /> {lastRunText}
        </span>
        <Button asChild variant="ghost" size="sm" className="-mr-2">
          <Link to="/agents/$agentId" params={{ agentId: agent.id }}>
            View details <ArrowRight />
          </Link>
        </Button>
      </div>
    </article>
  );
}
