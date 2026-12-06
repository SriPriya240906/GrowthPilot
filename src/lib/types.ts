/**
 * Domain types for GrowthPilot AI.
 * These mirror the shapes the FastAPI + LangGraph backend is expected to return,
 * so services in src/services can swap sample data for real API calls without
 * touching UI components.
 */

export type AgentId =
  | "orchestrator"
  | "market-research"
  | "business-audit"
  | "seo-geo"
  | "strategy"
  | "content"
  | "campaign"
  | "performance";

export type AgentStatus = "running" | "queued" | "idle" | "waiting" | "error" | "completed" | "skipped";
export type TaskStatus = "queued" | "running" | "completed" | "failed" | "waiting_approval" | "retrying";
export type Priority = "high" | "medium" | "low";
export type Severity = "critical" | "high" | "medium" | "low";
export type Level = "high" | "medium" | "low";
export type ApprovalStatus = "pending" | "approved" | "rejected" | "changes_requested";
export type ContentStatus = "draft" | "pending_approval" | "approved" | "scheduled";
export type ContentType = "social" | "caption" | "blog" | "campaign";
export type CampaignStatus = "draft" | "awaiting_approval" | "scheduled" | "active" | "paused" | "completed";

export interface Workspace {
  id: string;
  name: string;
  category: string;
  location: string;
  website: string;
  objective: string;
  initials: string;
}

export interface Agent {
  id: AgentId;
  name: string;
  shortName: string;
  purpose: string;
  capabilities: string[];
  status: AgentStatus;
  currentTask: string;
  lastExecution: string; // ISO
  tasksCompleted: number;
  successRate: number; // 0-100
  avgDurationMin: number;
  summary?: string;
  error?: string;
}

export interface AgentTask {
  id: string;
  agentId: AgentId;
  title: string;
  status: TaskStatus;
  progress: number; // 0-100
  startedAt: string;
  updatedAt: string;
  delegatedBy?: AgentId;
  output?: string;
  error?: string;
  retries?: number;
}

export interface AgentOutput {
  id: string;
  agentId: AgentId;
  title: string;
  kind: string;
  createdAt: string;
  summary: string;
}

export interface Opportunity {
  id: string;
  title: string;
  description: string;
  impact: Level;
  effort: Level;
  sourceAgent: AgentId;
  category: string;
  route: "/seo" | "/audit" | "/research" | "/strategy" | "/content" | "/campaigns";
}

export type ActivityKind =
  | "task_created"
  | "delegated"
  | "tool_execution"
  | "completed"
  | "failed"
  | "retry"
  | "approval_requested"
  | "approval_granted"
  | "approval_rejected"
  | "changes_requested"
  | "plan_created";

export interface ActivityEvent {
  id: string;
  agentId: AgentId | "user";
  kind: ActivityKind;
  message: string;
  detail?: string;
  timestamp: string;
  status: "success" | "failed" | "pending" | "info";
}

export interface MetricPoint {
  label: string;
  [series: string]: number | string;
}

export interface KpiMetric {
  id: string;
  label: string;
  value: string;
  change: number; // percent
  hint: string;
}

export interface Competitor {
  id: string;
  name: string;
  category: string;
  distanceKm: number;
  rating: number;
  reviews: number;
  priceLevel: string;
  website: string;
  websiteScore: number;
  instagramFollowers: number;
  postsPerWeek: number;
  localRank: number;
  strategies: string[];
  strengths: string[];
  weaknesses: string[];
}

export interface MarketTrend {
  id: string;
  title: string;
  description: string;
  momentum: number; // percent YoY
  relevance: Level;
}

export interface AuditCategory {
  id: string;
  label: string;
  score: number;
  summary: string;
}

export interface AuditFinding {
  id: string;
  category: string;
  title: string;
  description: string;
  severity: Severity;
  recommendation: string;
}

export interface Keyword {
  id: string;
  keyword: string;
  volume: number;
  difficulty: number;
  currentRank: number | null;
  intent: "informational" | "navigational" | "commercial" | "transactional";
  opportunity: number; // 0-100
  local: boolean;
}

export interface KeywordGap {
  keyword: string;
  you: number | null;
  competitorA: number | null;
  competitorB: number | null;
  volume: number;
}

export interface Recommendation {
  id: string;
  area: "on-page" | "local" | "geo" | "content";
  title: string;
  detail: string;
  priority: Priority;
}

export interface Strategy {
  id: string;
  title: string;
  rationale: string;
  priority: Priority;
  impact: Level;
  difficulty: Level;
  actions: string[];
  timeline: string;
  evidence: AgentId[];
  status: "proposed" | "approved" | "rejected";
}

export interface ContentItem {
  id: string;
  type: ContentType;
  title: string;
  body: string;
  platform: string;
  status: ContentStatus;
  scheduledFor: string | null;
  createdBy: AgentId;
  updatedAt: string;
  hashtags?: string[];
}

export interface Campaign {
  id: string;
  name: string;
  objective: string;
  platform: string;
  type: string;
  status: CampaignStatus;
  scheduledDate: string;
  approval: ApprovalStatus;
  strategy: string;
  audience: string;
  creative: { headline: string; body: string; cta: string };
  budget: number | null;
  metrics: { label: string; value: string }[];
}

export interface ApprovalRequest {
  id: string;
  title: string;
  agentId: AgentId;
  reason: string;
  proposal: string;
  platform: string;
  impact: string;
  risk: Level;
  status: ApprovalStatus;
  requestedAt: string;
  relatedType: "content" | "campaign" | "strategy" | "action";
  relatedId?: string;
  reviewerNote?: string;
}

export interface GrowthPlan {
  id: string;
  goal: string;
  focusAreas: string[];
  timeframe: string;
  monthlyBudget: number | null;
  notes: string;
  createdAt: string;
  status: "planning" | "active";
}

export interface Integration {
  id: string;
  name: string;
  description: string;
  category: string;
  connected: boolean;
}
