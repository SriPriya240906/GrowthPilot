import { Link } from "@tanstack/react-router";
import { ArrowDown, RefreshCcw } from "lucide-react";

import type { Agent, AgentId, AgentStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AgentAvatar } from "./agent-avatar";
import { agentShortNames } from "./agent-meta";

const stages: { label: string; ids: AgentId[] }[] = [
  { label: "Discover", ids: ["market-research", "business-audit", "seo-geo"] },
  { label: "Plan", ids: ["strategy"] },
  { label: "Execute", ids: ["content", "campaign"] },
  { label: "Optimize", ids: ["performance"] },
];

const statusRing: Record<AgentStatus, string> = {
  running: "ring-primary/40",
  queued: "ring-info/40",
  waiting: "ring-warning/50",
  error: "ring-danger/50",
  completed: "ring-success/40",
  idle: "ring-border",
  skipped: "ring-border",
};

function Node({ agent }: { agent: Agent }) {
  return (
    <Link
      to="/agents/$agentId"
      params={{ agentId: agent.id }}
      className={cn(
        "flex items-center gap-2 rounded-lg border bg-card px-2.5 py-2 ring-2 ring-offset-0 transition-shadow hover:shadow-[var(--shadow-raised)]",
        statusRing[agent.status],
      )}
    >
      <AgentAvatar agentId={agent.id} size="sm" />
      <span className="text-xs font-medium whitespace-nowrap">{agentShortNames[agent.id]}</span>
    </Link>
  );
}

export function OrchestrationMap({ agents }: { agents: Agent[] }) {
  const byId = Object.fromEntries(agents.map((a) => [a.id, a])) as Record<AgentId, Agent>;
  return (
    <div className="space-y-3">
      <div className="flex justify-center">
        <Node agent={byId.orchestrator} />
      </div>
      <div className="flex justify-center text-muted-foreground">
        <ArrowDown className="size-4" />
      </div>
      <div className="grid gap-3 md:grid-cols-4">
        {stages.map((stage, i) => (
          <div key={stage.label} className="relative rounded-xl border border-dashed bg-muted/30 p-3">
            <p className="mb-2 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
              {String(i + 1).padStart(2, "0")} · {stage.label}
            </p>
            <div className="flex flex-wrap gap-2">
              {stage.ids.map((id) => (
                <Node key={id} agent={byId[id]} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <RefreshCcw className="size-3" /> Performance insights feed back to the Orchestrator for replanning
      </p>
    </div>
  );
}
