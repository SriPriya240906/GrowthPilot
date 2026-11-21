import { Link, useRouterState } from "@tanstack/react-router";
import { Check, ChevronsUpDown, LogOut, Plus, Settings, UserRound } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { currentUser } from "@/data/workspace";
import { useAppStore, usePendingApprovals, useWorkspace } from "@/store/app-store";
import { useGrowthPlanDialog } from "@/components/growth-plan/growth-plan-context";
import { LogoMark } from "./logo";
import { mainNav, otherNav, type NavItem } from "./nav-items";
import { toast } from "sonner";

function isActivePath(current: string, to: string) {
  return to === "/" ? current === "/" : current === to || current.startsWith(`${to}/`);
}

function NavGroup({ label, items, badges }: { label: string; items: NavItem[]; badges?: Partial<Record<string, number>> }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { setOpenMobile } = useSidebar();
  return (
    <SidebarGroup>
      <SidebarGroupLabel className="text-sidebar-muted">{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => {
            const badge = badges?.[item.to];
            return (
              <SidebarMenuItem key={item.to}>
                <SidebarMenuButton asChild isActive={isActivePath(pathname, item.to)} tooltip={item.title}>
                  <Link to={item.to} onClick={() => setOpenMobile(false)}>
                    <item.icon />
                    <span>{item.title}</span>
                  </Link>
                </SidebarMenuButton>
                {badge ? (
                  <SidebarMenuBadge className="bg-sidebar-primary text-sidebar-primary-foreground rounded-full px-1.5">
                    {badge}
                  </SidebarMenuBadge>
                ) : null}
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

function WorkspaceSwitcher() {
  const { state, dispatch } = useAppStore();
  const workspace = useWorkspace();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SidebarMenuButton
          size="lg"
          className="border border-sidebar-border bg-sidebar-accent/40 data-[state=open]:bg-sidebar-accent"
          tooltip={workspace.name}
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-sidebar-accent text-xs font-semibold text-sidebar-accent-foreground">
            {workspace.initials}
          </span>
          <span className="grid flex-1 text-left leading-tight">
            <span className="truncate text-sm font-medium text-sidebar-accent-foreground">{workspace.name}</span>
            <span className="truncate text-xs text-sidebar-muted">{workspace.category}</span>
          </span>
          <ChevronsUpDown className="ml-auto size-4 text-sidebar-muted" />
        </SidebarMenuButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64" align="start" side="bottom">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Business workspaces</DropdownMenuLabel>
        {state.workspaces.map((w) => (
          <DropdownMenuItem
            key={w.id}
            onSelect={() => {
              dispatch({ type: "workspace/select", workspaceId: w.id });
              if (w.id !== state.workspaceId) toast(`Switched to ${w.name}`, { description: "Sample data is shared across demo workspaces." });
            }}
            className="gap-2"
          >
            <span className="grid size-6 place-items-center rounded bg-muted text-[10px] font-semibold">{w.initials}</span>
            <span className="flex-1 truncate">{w.name}</span>
            {w.id === state.workspaceId && <Check className="size-4 text-primary" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/settings" className="gap-2">
            <Plus className="size-4" /> Add business
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppSidebar() {
  const pending = usePendingApprovals();
  const { openDialog } = useGrowthPlanDialog();
  const { state, setOpenMobile } = useSidebar();
  const collapsed = state === "collapsed";

  return (
    <Sidebar collapsible="icon" className="border-r-0">
      <SidebarHeader className="gap-3 px-3 pt-4">
        <Link to="/" className="flex items-center gap-2.5 px-1" onClick={() => setOpenMobile(false)}>
          <LogoMark className="size-8 shrink-0" />
          {!collapsed && (
            <span className="leading-none">
              <span className="block text-[15px] font-semibold tracking-tight text-sidebar-accent-foreground">GrowthPilot</span>
              <span className="block pt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-sidebar-primary">AI Growth Firm</span>
            </span>
          )}
        </Link>
        <SidebarMenu>
          <SidebarMenuItem>
            <WorkspaceSwitcher />
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => {
                setOpenMobile(false);
                openDialog();
              }}
              tooltip="New Growth Plan"
              className="justify-center bg-sidebar-primary font-medium text-sidebar-primary-foreground hover:bg-sidebar-primary/90 hover:text-sidebar-primary-foreground active:bg-sidebar-primary/90 active:text-sidebar-primary-foreground"
            >
              <Plus />
              <span>New Growth Plan</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <NavGroup label="Workspace" items={mainNav} />
        <NavGroup label="Operations" items={otherNav} badges={{ "/approvals": pending.length }} />
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" tooltip={currentUser.name}>
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sidebar-accent text-xs font-semibold text-sidebar-accent-foreground">
                    {currentUser.initials}
                  </span>
                  <span className="grid flex-1 text-left leading-tight">
                    <span className="truncate text-sm font-medium text-sidebar-accent-foreground">{currentUser.name}</span>
                    <span className="truncate text-xs text-sidebar-muted">{currentUser.role}</span>
                  </span>
                  <ChevronsUpDown className="ml-auto size-4 text-sidebar-muted" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="w-56">
                <DropdownMenuLabel>
                  <div className="text-sm font-medium">{currentUser.name}</div>
                  <div className="text-xs font-normal text-muted-foreground">{currentUser.email}</div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/settings" className="gap-2">
                    <UserRound className="size-4" /> Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/settings" className="gap-2">
                    <Settings className="size-4" /> Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="gap-2"
                  onSelect={() => toast("Sign-in isn't set up yet", { description: "Accounts will be added when the backend is connected." })}
                >
                  <LogOut className="size-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
