import { Link, useRouterState } from "@tanstack/react-router";
import { AlertTriangle, Bell, Plus, ShieldCheck } from "lucide-react";

import { AgentAvatar } from "@/components/agents/agent-avatar";
import { useGrowthPlanDialog } from "@/components/growth-plan/growth-plan-context";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { timeAgo } from "@/lib/format";
import { useAppStore, usePendingApprovals, useWorkspace } from "@/store/app-store";
import { allNav } from "./nav-items";

function useCurrentTitle() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (pathname.startsWith("/agents/")) return "Agent details";
  if (pathname.startsWith("/campaigns/")) return "Campaign details";
  return allNav.find((n) => n.to === pathname)?.title ?? "GrowthPilot";
}

function Notifications() {
  const pending = usePendingApprovals();
  const { state } = useAppStore();
  const failures = state.tasks.filter((t) => t.status === "failed");
  const count = pending.length + failures.length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`Notifications (${count})`}>
          <Bell />
          {count > 0 && (
            <span className="tabular absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] leading-4 font-semibold text-primary-foreground">
              {count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-4 py-3">
          <p className="text-sm font-semibold">Notifications</p>
          <span className="text-xs text-muted-foreground">{count} need attention</span>
        </div>
        <Separator />
        <div className="max-h-80 overflow-y-auto py-1">
          {failures.map((t) => (
            <Link
              key={t.id}
              to="/agents/$agentId"
              params={{ agentId: t.agentId }}
              className="flex gap-3 px-4 py-2.5 transition-colors hover:bg-muted/60"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-md bg-danger-soft text-danger">
                <AlertTriangle className="size-3.5" />
              </span>
              <span className="min-w-0 text-xs">
                <span className="block font-medium text-foreground">{t.title} failed</span>
                <span className="line-clamp-2 text-muted-foreground">{t.error}</span>
              </span>
            </Link>
          ))}
          {pending.map((a) => (
            <Link key={a.id} to="/approvals" className="flex gap-3 px-4 py-2.5 transition-colors hover:bg-muted/60">
              <AgentAvatar agentId={a.agentId} size="sm" />
              <span className="min-w-0 text-xs">
                <span className="block font-medium text-foreground">{a.title}</span>
                <span className="text-muted-foreground">Awaiting approval · {timeAgo(a.requestedAt)}</span>
              </span>
            </Link>
          ))}
          {count === 0 && <p className="px-4 py-6 text-center text-xs text-muted-foreground">You're all caught up.</p>}
        </div>
        <Separator />
        <Link to="/approvals" className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium text-primary hover:underline">
          <ShieldCheck className="size-3.5" /> Open Approval Center
        </Link>
      </PopoverContent>
    </Popover>
  );
}

export function TopBar() {
  const title = useCurrentTitle();
  const workspace = useWorkspace();
  const { openDialog } = useGrowthPlanDialog();
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur md:px-6">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mx-1 h-5" />
      <div className="flex min-w-0 items-center gap-1.5 text-sm">
        <span className="hidden truncate text-muted-foreground sm:inline">{workspace.name}</span>
        <span className="hidden text-muted-foreground sm:inline">/</span>
        <span className="truncate font-medium text-foreground">{title}</span>
      </div>
      <div className="ml-auto flex items-center gap-1.5">
        <span className="mr-2 hidden items-center gap-1.5 text-xs text-muted-foreground lg:flex">
          <span className="pulse-dot size-1.5 rounded-full bg-success text-success" />
          AI team active
        </span>
        <Notifications />
        <Button size="sm" onClick={openDialog} className="md:hidden" aria-label="New Growth Plan">
          <Plus />
        </Button>
      </div>
    </header>
  );
}
