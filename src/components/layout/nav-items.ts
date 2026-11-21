import {
  Activity,
  BarChart3,
  Bot,
  ClipboardCheck,
  Compass,
  LayoutDashboard,
  Megaphone,
  PenLine,
  Search,
  Settings,
  ShieldCheck,
  Telescope,
  type LucideIcon,
} from "lucide-react";

export type NavPath =
  | "/"
  | "/agents"
  | "/research"
  | "/audit"
  | "/seo"
  | "/strategy"
  | "/content"
  | "/campaigns"
  | "/analytics"
  | "/approvals"
  | "/activity"
  | "/settings";

export interface NavItem {
  title: string;
  to: NavPath;
  icon: LucideIcon;
}

export const mainNav: NavItem[] = [
  { title: "Overview", to: "/", icon: LayoutDashboard },
  { title: "AI Agents", to: "/agents", icon: Bot },
  { title: "Market Research", to: "/research", icon: Telescope },
  { title: "Business Audit", to: "/audit", icon: ClipboardCheck },
  { title: "SEO & GEO Analysis", to: "/seo", icon: Search },
  { title: "Growth Strategy", to: "/strategy", icon: Compass },
  { title: "Content Studio", to: "/content", icon: PenLine },
  { title: "Campaigns", to: "/campaigns", icon: Megaphone },
  { title: "Performance Analytics", to: "/analytics", icon: BarChart3 },
];

export const otherNav: NavItem[] = [
  { title: "Approval Center", to: "/approvals", icon: ShieldCheck },
  { title: "Activity Logs", to: "/activity", icon: Activity },
  { title: "Settings", to: "/settings", icon: Settings },
];

export const allNav = [...mainNav, ...otherNav];
