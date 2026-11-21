import {
  BarChart3,
  ClipboardCheck,
  Compass,
  Megaphone,
  Network,
  PenLine,
  Search,
  Telescope,
  User,
  type LucideIcon,
} from "lucide-react";

import type { AgentId } from "@/lib/types";

export const agentIcons: Record<AgentId | "user", LucideIcon> = {
  orchestrator: Network,
  "market-research": Telescope,
  "business-audit": ClipboardCheck,
  "seo-geo": Search,
  strategy: Compass,
  content: PenLine,
  campaign: Megaphone,
  performance: BarChart3,
  user: User,
};

export const agentShortNames: Record<AgentId | "user", string> = {
  orchestrator: "Orchestrator",
  "market-research": "Market Research",
  "business-audit": "Business Audit",
  "seo-geo": "SEO/GEO",
  strategy: "Strategy",
  content: "Content",
  campaign: "Campaigns",
  performance: "Performance",
  user: "You",
};
