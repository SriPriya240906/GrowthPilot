import type { ActivityEvent, KpiMetric, MetricPoint, Opportunity } from "@/lib/types";

export const overviewKpis: KpiMetric[] = [
  { id: "traffic", label: "Website visits", value: "4,820", change: 12.4, hint: "Last 30 days" },
  { id: "visibility", label: "Search visibility", value: "38.6%", change: 6.1, hint: "Share of local queries" },
  { id: "engagement", label: "Social engagement", value: "6.2%", change: -2.3, hint: "Avg. engagement rate" },
  { id: "acquisition", label: "New customers (est.)", value: "312", change: 9.8, hint: "Reservations + walk-in codes" },
];

export const growthTrend: MetricPoint[] = [
  { label: "Jun", traffic: 2900, visibility: 24, engagement: 4.8, campaigns: 0 },
  { label: "Jul", traffic: 3150, visibility: 26, engagement: 5.1, campaigns: 1 },
  { label: "Aug", traffic: 3380, visibility: 29, engagement: 5.6, campaigns: 1 },
  { label: "Sep", traffic: 3720, visibility: 31, engagement: 6.4, campaigns: 2 },
  { label: "Oct", traffic: 4290, visibility: 36, engagement: 6.3, campaigns: 3 },
  { label: "Nov", traffic: 4820, visibility: 38.6, engagement: 6.2, campaigns: 2 },
];

export const acquisitionChannels: MetricPoint[] = [
  { label: "Google Maps", value: 128 },
  { label: "Organic search", value: 84 },
  { label: "Instagram", value: 56 },
  { label: "Referrals", value: 28 },
  { label: "Email", value: 16 },
];

export const campaignPerformance: MetricPoint[] = [
  { label: "Diwali menu", reach: 9200, conversions: 74 },
  { label: "Brunch launch", reach: 6100, conversions: 41 },
  { label: "Review drive", reach: 2400, conversions: 58 },
  { label: "Lunch combo", reach: 4800, conversions: 22 },
];

export const opportunities: Opportunity[] = [
  { id: "op-1", title: "Add menu & restaurant schema markup", description: "Search engines and AI assistants can't read your menu. Structured data could surface dishes in rich results.", impact: "high", effort: "low", sourceAgent: "seo-geo", category: "Local SEO", route: "/seo" },
  { id: "op-2", title: "Launch a weeknight thali offer", description: "Competitors have no weekday value offer. Searches for 'thali portland' are up 34% year over year.", impact: "high", effort: "medium", sourceAgent: "strategy", category: "Offer", route: "/strategy" },
  { id: "op-3", title: "Fix inconsistent opening hours", description: "Hours differ across Google, Yelp and your website, which can cost visits and trust.", impact: "medium", effort: "low", sourceAgent: "business-audit", category: "Presence", route: "/audit" },
  { id: "op-4", title: "Post reels after 6pm", description: "Your reels earn 3.1x the engagement of static posts, especially in the evening.", impact: "medium", effort: "low", sourceAgent: "performance", category: "Social", route: "/content" },
  { id: "op-5", title: "Win AI answers for 'best Indian food Portland'", description: "AI assistants mention two competitors but not you. FAQ content and review signals can close the gap.", impact: "high", effort: "medium", sourceAgent: "seo-geo", category: "GEO", route: "/seo" },
];

export const activityEvents: ActivityEvent[] = [
  { id: "a-1", agentId: "orchestrator", kind: "tool_execution", message: "Verified Business Audit output against checklist", detail: "14/14 checks passed", timestamp: "2026-11-21T10:28:00Z", status: "success" },
  { id: "a-2", agentId: "content", kind: "tool_execution", message: "Generated 3 caption variants for 'Weeknight Thali' reel", timestamp: "2026-11-21T10:26:00Z", status: "info" },
  { id: "a-3", agentId: "market-research", kind: "tool_execution", message: "Collected public reviews for Tandoor House", detail: "412 reviews analyzed", timestamp: "2026-11-21T10:24:00Z", status: "info" },
  { id: "a-4", agentId: "seo-geo", kind: "tool_execution", message: "Queried AI assistants with 8 local dining prompts", timestamp: "2026-11-21T10:19:00Z", status: "info" },
  { id: "a-5", agentId: "campaign", kind: "approval_requested", message: "Requested approval to launch Instagram 'Weeknight Thali' campaign", detail: "$300 budget · 7 days", timestamp: "2026-11-21T10:05:00Z", status: "pending" },
  { id: "a-6", agentId: "content", kind: "delegated", message: "Received task from Strategy: draft launch posts", timestamp: "2026-11-21T10:00:00Z", status: "info" },
  { id: "a-7", agentId: "seo-geo", kind: "retry", message: "Retrying competitor menu crawl (attempt 2 of 3)", detail: "Rate limited — backing off 60s", timestamp: "2026-11-21T09:58:00Z", status: "pending" },
  { id: "a-8", agentId: "orchestrator", kind: "delegated", message: "Delegated AI answer testing to SEO/GEO Agent", timestamp: "2026-11-21T09:50:00Z", status: "info" },
  { id: "a-9", agentId: "content", kind: "approval_requested", message: "Requested approval for blog 'A guide to regional thalis'", timestamp: "2026-11-21T09:45:00Z", status: "pending" },
  { id: "a-10", agentId: "orchestrator", kind: "completed", message: "Replanned workflow after analytics sync failure", detail: "Using sample baseline until analytics is connected", timestamp: "2026-11-21T09:18:00Z", status: "success" },
  { id: "a-11", agentId: "performance", kind: "failed", message: "Analytics sync failed after 3 retries", detail: "No analytics integration connected", timestamp: "2026-11-21T09:15:00Z", status: "failed" },
  { id: "a-12", agentId: "market-research", kind: "task_created", message: "Started competitor profiling task", timestamp: "2026-11-21T09:10:00Z", status: "info" },
  { id: "a-13", agentId: "business-audit", kind: "completed", message: "Completed full online presence audit", detail: "Score 62/100 · 14 findings", timestamp: "2026-11-21T08:52:00Z", status: "success" },
  { id: "a-14", agentId: "orchestrator", kind: "task_created", message: "Created execution plan with 11 sub-tasks", timestamp: "2026-11-21T07:02:00Z", status: "info" },
  { id: "a-15", agentId: "user", kind: "approval_granted", message: "Priya approved Diwali tasting menu email", timestamp: "2026-11-02T09:58:00Z", status: "success" },
  { id: "a-16", agentId: "strategy", kind: "completed", message: "Ranked 9 growth opportunities", timestamp: "2026-11-20T17:09:00Z", status: "success" },
  { id: "a-17", agentId: "content", kind: "completed", message: "Finished blog draft 'A guide to regional thalis'", timestamp: "2026-11-20T16:12:00Z", status: "success" },
  { id: "a-18", agentId: "business-audit", kind: "completed", message: "Found 3 inconsistent directory listings", timestamp: "2026-11-20T15:18:00Z", status: "success" },
  { id: "a-19", agentId: "seo-geo", kind: "completed", message: "Keyword scan complete — 12 high-opportunity terms", timestamp: "2026-11-20T11:22:00Z", status: "success" },
  { id: "a-20", agentId: "user", kind: "approval_rejected", message: "Priya rejected 'Free dessert' Facebook ad", detail: "Margin concerns", timestamp: "2026-11-18T14:30:00Z", status: "failed" },
];
