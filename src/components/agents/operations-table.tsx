import { Link } from "@tanstack/react-router";

import { Progress } from "@/components/ui/progress";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { timeAgo } from "@/lib/format";
import type { AgentTask } from "@/lib/types";
import { AgentAvatar } from "./agent-avatar";
import { agentShortNames } from "./agent-meta";

export function OperationsTable({ tasks }: { tasks: AgentTask[] }) {
  if (tasks.length === 0) {
    return <EmptyState title="No active operations" description="Start a growth plan to put your AI team to work." />;
  }
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b text-left text-xs text-muted-foreground">
            <th className="px-5 pb-2 font-medium">Agent</th>
            <th className="pb-2 font-medium">Current task</th>
            <th className="pb-2 font-medium">Status</th>
            <th className="pb-2 font-medium">Progress</th>
            <th className="px-5 pb-2 text-right font-medium">Last activity</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((t) => (
            <tr key={t.id} className="group border-b last:border-0">
              <td className="px-5 py-3">
                <Link to="/agents/$agentId" params={{ agentId: t.agentId }} className="flex items-center gap-2.5">
                  <AgentAvatar agentId={t.agentId} size="sm" />
                  <span className="font-medium whitespace-nowrap group-hover:text-primary">{agentShortNames[t.agentId]}</span>
                </Link>
              </td>
              <td className="max-w-[280px] py-3 pr-4">
                <span className="line-clamp-1 text-foreground">{t.title}</span>
              </td>
              <td className="py-3 pr-4">
                <StatusBadge kind="task" value={t.status} />
              </td>
              <td className="py-3 pr-4">
                <div className="flex items-center gap-2">
                  <Progress value={t.progress} className="h-1.5 w-24" />
                  <span className="tabular w-8 text-xs text-muted-foreground">{t.progress}%</span>
                </div>
              </td>
              <td className="px-5 py-3 text-right text-xs whitespace-nowrap text-muted-foreground">{timeAgo(t.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
