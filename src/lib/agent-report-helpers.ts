import type { AgentId, AgentStatus } from "@/lib/types";
import type { AgentTaskAssignment } from "@/services/workflows";

export interface AgentReportMeta {
  id: AgentId;
  title: string;
  responsibility: string;
  mainQuestion: string;
  outputHeading: string;
  deliverablesNoun: string;
}

export const AGENT_REPORT_METADATA: Record<AgentId, AgentReportMeta> = {
  orchestrator: {
    id: "orchestrator",
    title: "Orchestrator",
    responsibility: "Understands your business goal, turns it into concrete specialist tasks, and coordinates the AI growth team.",
    mainQuestion: "How was your growth goal broken down into specialist assignments and dependencies?",
    outputHeading: "Coordinated Growth Plan & Delegation Summary",
    deliverablesNoun: "Assigned Specialist Plan",
  },
  "market-research": {
    id: "market-research",
    title: "Market Research",
    responsibility: "Researches your market demand, customer segments, competitors, and local opportunities.",
    mainQuestion: "Who are your best customers and what are your competitors doing right now?",
    outputHeading: "Market Findings & Competitor Insights",
    deliverablesNoun: "Market Research Deliverables",
  },
  "business-audit": {
    id: "business-audit",
    title: "Business Audit",
    responsibility: "Evaluates your website, messaging, brand positioning, and conversion readiness for growth.",
    mainQuestion: "What gaps in your website, positioning, or customer journey are holding growth back?",
    outputHeading: "Website & Brand Audit Findings",
    deliverablesNoun: "Audit Deliverables",
  },
  "seo-geo": {
    id: "seo-geo",
    title: "SEO / GEO",
    responsibility: "Checks how easily customers find your business on Google Search, Maps, and AI-powered search tools.",
    mainQuestion: "Where can your business rank higher and show up more clearly in search and AI answers?",
    outputHeading: "Search Visibility & Local Discovery Findings",
    deliverablesNoun: "SEO / GEO Deliverables",
  },
  strategy: {
    id: "strategy",
    title: "Growth Strategy",
    responsibility: "Combines research, audit, and search insights into a focused growth plan with clear priorities.",
    mainQuestion: "Which channels, offers, and priorities give your business the best return first?",
    outputHeading: "Growth Roadmap & Priority Recommendations",
    deliverablesNoun: "Strategy Deliverables",
  },
  content: {
    id: "content",
    title: "Content Creation",
    responsibility: "Writes ready-to-use copy, campaign messaging, social posts, and landing page improvements aligned to your strategy.",
    mainQuestion: "What ready-to-review messages and content assets bring your growth plan to life?",
    outputHeading: "Drafted Content & Creative Assets",
    deliverablesNoun: "Content Deliverables",
  },
  campaign: {
    id: "campaign",
    title: "Campaign Execution",
    responsibility: "Organizes your launch sequence, channel schedule, and approval package before anything goes live.",
    mainQuestion: "What is ready to launch once you review and approve the campaign plan?",
    outputHeading: "Campaign Launch Plan & Approval Status",
    deliverablesNoun: "Campaign Deliverables",
  },
  performance: {
    id: "performance",
    title: "Performance Optimization",
    responsibility: "Defines KPIs, tracks campaign results, and highlights practical improvements to keep growth compounding.",
    mainQuestion: "Which metrics matter most and what should be tuned based on actual performance?",
    outputHeading: "Measurement Plan & Optimization Insights",
    deliverablesNoun: "Optimization Deliverables",
  },
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INLINE_UUID_REGEX = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

const HIDDEN_CONTEXT_KEYS = new Set([
  "id",
  "business_id",
  "goal_id",
  "execution_id",
  "profile_id",
  "workspace_id",
  "user_id",
  "clerk_id",
  "tenant_id",
  "created_at",
  "updated_at",
  "raw_state",
  "state",
  "snapshot",
  "current_goal",
  "goal",
]);

const AGENT_LABELS: Record<string, string> = {
  orchestrator: "Orchestrator",
  market_research: "Market Research",
  "market-research": "Market Research",
  business_audit: "Business Audit",
  "business-audit": "Business Audit",
  seo_geo: "SEO / GEO",
  "seo-geo": "SEO / GEO",
  strategy: "Growth Strategy",
  content: "Content Creation",
  content_creation: "Content Creation",
  campaign: "Campaign Execution",
  campaign_execution: "Campaign Execution",
  performance: "Performance Optimization",
  performance_optimization: "Performance Optimization",
  user: "You",
  human: "You",
};

const TOOL_LABELS: Record<string, string> = {
  "olostep.web_search": "Live Web Research",
  olostep_web_search: "Live Web Research",
  web_search: "Live Web Research",
  "olostep.scrape_page": "Website Page Review",
  olostep_scrape: "Website Page Review",
  web_scrape: "Website Page Review",
  "ollama.structured_llm": "AI Analysis Engine",
  structured_llm: "AI Analysis Engine",
  ollama: "AI Analysis Engine",
  internal_analytics: "Analytics Review",
  analytics_reader: "Analytics Review",
  approval_gate: "Human Approval Review",
};

const BUSINESS_FIELD_LABELS: Record<string, string> = {
  name: "Business Name",
  business_name: "Business Name",
  category: "Industry / Category",
  industry: "Industry / Category",
  location: "Location",
  city: "City",
  region: "Region",
  country: "Country",
  website_url: "Website",
  website: "Website",
  domain: "Website",
  description: "Business Description",
  summary: "Business Summary",
  target_audience: "Target Audience",
  products_services: "Products & Services",
  offerings: "Products & Services",
  unique_selling_points: "Unique Selling Points",
  value_proposition: "Value Proposition",
  competitor_names: "Known Competitors",
  competitors: "Known Competitors",
  social_profiles: "Social Channels",
  brand_voice: "Brand Voice",
  tone: "Brand Tone",
  business_stage: "Business Stage",
  team_size: "Team Size",
  pricing_model: "Pricing Model",
  primary_channels: "Current Marketing Channels",
  channels: "Current Marketing Channels",
  notes: "Additional Business Notes",
};

const GOAL_FIELD_LABELS: Record<string, string> = {
  goal_text: "Goal",
  objective: "Goal",
  description: "Goal",
  title: "Goal Focus",
  timeframe: "Timeframe",
  timeline: "Timeframe",
  duration: "Timeframe",
  focus_areas: "Priority Focus Areas",
  target_metric: "Target Metric",
  target_value: "Target Goal",
  notes: "Goal Notes",
  priority: "Priority",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toTitleCase(input: string): string {
  return input
    .replace(/[_.-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function isUuidLike(value: unknown): boolean {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export function formatHumanAgentName(rawId: string): string {
  const normalized = rawId.trim().toLowerCase();
  const mapped = AGENT_LABELS[normalized];
  if (mapped) {
    return mapped;
  }
  return toTitleCase(rawId);
}

export function formatHumanToolName(rawTool: string): string {
  const normalized = rawTool.trim().toLowerCase();
  const mapped = TOOL_LABELS[normalized];
  if (mapped) {
    return mapped;
  }
  const withoutVendor = normalized.replace(/^(olostep|ollama|langgraph|internal)\./, "");
  const withoutPrefix = TOOL_LABELS[withoutVendor];
  if (withoutPrefix) {
    return withoutPrefix;
  }
  return toTitleCase(withoutVendor);
}

export function sanitizeHumanText(rawText: string): string {
  let cleaned = rawText;

  // Replace tool identifiers first
  for (const [key, label] of Object.entries(TOOL_LABELS)) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    cleaned = cleaned.replace(new RegExp(`\\b${escaped}\\b`, "gi"), label);
  }

  // Replace backend snake_case agent identifiers with human names
  for (const [key, label] of Object.entries(AGENT_LABELS)) {
    if (key.includes("_") || key.includes("-")) {
      const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      cleaned = cleaned.replace(new RegExp(`\\b${escaped}\\b`, "gi"), label);
    }
  }

  // Remove accidental UUIDs and internal schema names
  cleaned = cleaned.replace(INLINE_UUID_REGEX, "selected record");
  cleaned = cleaned.replace(/\b(AgentResult|GrowthPilotState|task_assignments|agent_results|upstream_inputs|input_context)\b/g, "execution record");
  return cleaned.replace(/\s{2,}/g, " ").trim();
}

export function formatHumanValue(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value.toLocaleString() : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed || isUuidLike(trimmed)) {
      return null;
    }
    return sanitizeHumanText(trimmed);
  }
  if (Array.isArray(value)) {
    const items = value
      .map((item) => formatHumanValue(item))
      .filter((item): item is string => Boolean(item));
    return items.length > 0 ? items.join(", ") : null;
  }
  if (isRecord(value)) {
    const parts: string[] = [];
    for (const [k, v] of Object.entries(value)) {
      if (HIDDEN_CONTEXT_KEYS.has(k.toLowerCase()) || k.toLowerCase().endsWith("_id")) {
        continue;
      }
      const formatted = formatHumanValue(v);
      if (formatted) {
        parts.push(`${toTitleCase(k)}: ${formatted}`);
      }
    }
    return parts.length > 0 ? parts.join(" · ") : null;
  }
  return null;
}

export interface ReadableField {
  label: string;
  value: string;
}

export function formatReadableBusinessContext(
  ctx: Record<string, unknown> | null | undefined,
): ReadableField[] {
  if (!ctx || !isRecord(ctx)) {
    return [];
  }

  const fields: ReadableField[] = [];
  const budgetValue = ctx["monthly_budget"];
  const currencyValue = typeof ctx["currency"] === "string" ? ctx["currency"].trim() : "";

  for (const [key, rawValue] of Object.entries(ctx)) {
    const lowerKey = key.toLowerCase();
    if (HIDDEN_CONTEXT_KEYS.has(lowerKey) || lowerKey.endsWith("_id") || lowerKey === "currency") {
      continue;
    }

    if (lowerKey === "monthly_budget") {
      if (typeof budgetValue === "number" && Number.isFinite(budgetValue)) {
        const formattedBudget = currencyValue
          ? `${currencyValue} ${budgetValue.toLocaleString()}`
          : `$${budgetValue.toLocaleString()}`;
        fields.push({ label: "Monthly Budget", value: formattedBudget });
      } else {
        const fallback = formatHumanValue(rawValue);
        if (fallback) {
          fields.push({ label: "Monthly Budget", value: fallback });
        }
      }
      continue;
    }

    const value = formatHumanValue(rawValue);
    if (!value) {
      continue;
    }

    const label = BUSINESS_FIELD_LABELS[lowerKey] ?? toTitleCase(key);
    fields.push({ label, value });
  }

  return fields;
}

export interface ReadableGoalContext {
  goal: string;
  details: ReadableField[];
}

export function formatReadableGoalContext(
  inputContext: Record<string, unknown> | null | undefined,
  fallbackGoalText?: string | null,
): ReadableGoalContext | null {
  const rawGoalObj =
    inputContext && isRecord(inputContext["current_goal"])
      ? inputContext["current_goal"]
      : inputContext && isRecord(inputContext["goal"])
        ? inputContext["goal"]
        : null;

  let goalText = "";
  const details: ReadableField[] = [];

  if (rawGoalObj) {
    const candidate =
      rawGoalObj["goal_text"] ??
      rawGoalObj["objective"] ??
      rawGoalObj["description"] ??
      rawGoalObj["title"];
    if (typeof candidate === "string" && candidate.trim() && !isUuidLike(candidate)) {
      goalText = sanitizeHumanText(candidate);
    }

    const budgetNum = rawGoalObj["budget"];
    const currency = typeof rawGoalObj["currency"] === "string" ? rawGoalObj["currency"].trim() : "";
    if (typeof budgetNum === "number" && Number.isFinite(budgetNum)) {
      details.push({
        label: "Goal Budget",
        value: currency ? `${currency} ${budgetNum.toLocaleString()}` : `$${budgetNum.toLocaleString()}`,
      });
    }

    for (const [key, rawValue] of Object.entries(rawGoalObj)) {
      const lowerKey = key.toLowerCase();
      if (
        HIDDEN_CONTEXT_KEYS.has(lowerKey) ||
        lowerKey.endsWith("_id") ||
        lowerKey === "goal_text" ||
        lowerKey === "objective" ||
        lowerKey === "description" ||
        lowerKey === "title" ||
        lowerKey === "budget" ||
        lowerKey === "currency"
      ) {
        continue;
      }
      const value = formatHumanValue(rawValue);
      if (value) {
        details.push({
          label: GOAL_FIELD_LABELS[lowerKey] ?? toTitleCase(key),
          value,
        });
      }
    }
  } else if (inputContext && typeof inputContext["current_goal"] === "string") {
    const text = inputContext["current_goal"].trim();
    if (text && !isUuidLike(text)) {
      goalText = sanitizeHumanText(text);
    }
  }

  if (!goalText && fallbackGoalText && fallbackGoalText.trim() && !isUuidLike(fallbackGoalText)) {
    goalText = sanitizeHumanText(fallbackGoalText);
  }

  if (!goalText && details.length === 0) {
    return null;
  }

  return {
    goal: goalText || "Current workspace growth goal",
    details,
  };
}

export interface ReadableUpstreamInput {
  sourceKey: string;
  sourceAgentName: string;
  statusLabel: string | null;
  summary: string | null;
  outputs: string[];
  reason: string | null;
}

export function formatReadableUpstreamInputs(
  upstreamInputs: Record<string, unknown> | null | undefined,
): ReadableUpstreamInput[] {
  if (!upstreamInputs || !isRecord(upstreamInputs)) {
    return [];
  }

  const entries: ReadableUpstreamInput[] = [];

  for (const [depKey, raw] of Object.entries(upstreamInputs)) {
    const sourceAgentName = formatHumanAgentName(depKey);

    if (typeof raw === "string") {
      const text = sanitizeHumanText(raw);
      if (text) {
        entries.push({
          sourceKey: depKey,
          sourceAgentName,
          statusLabel: null,
          summary: text,
          outputs: [],
          reason: null,
        });
      }
      continue;
    }

    if (!isRecord(raw)) {
      continue;
    }

    const rawStatus = typeof raw["status"] === "string" ? raw["status"].trim().toLowerCase() : null;
    const statusLabel =
      rawStatus === "completed"
        ? "Completed"
        : rawStatus === "skipped"
          ? "Skipped"
          : rawStatus === "failed" || rawStatus === "error"
            ? "Failed"
            : rawStatus === "waiting_approval" || rawStatus === "waiting"
              ? "Waiting for Approval"
              : rawStatus
                ? toTitleCase(rawStatus)
                : null;

    const summary =
      typeof raw["summary"] === "string" && raw["summary"].trim()
        ? sanitizeHumanText(raw["summary"])
        : null;

    const reason =
      typeof raw["reason"] === "string" && raw["reason"].trim()
        ? sanitizeHumanText(raw["reason"])
        : null;

    const outputs = Array.isArray(raw["outputs"])
      ? raw["outputs"]
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .map((item) => sanitizeHumanText(item))
      : [];

    if (!summary && outputs.length === 0 && !reason) {
      const fallback = formatHumanValue(raw);
      if (fallback) {
        entries.push({
          sourceKey: depKey,
          sourceAgentName,
          statusLabel,
          summary: fallback,
          outputs: [],
          reason: null,
        });
      }
      continue;
    }

    entries.push({
      sourceKey: depKey,
      sourceAgentName,
      statusLabel,
      summary,
      outputs,
      reason,
    });
  }

  return entries;
}

export interface AgentStatusDisplay {
  badgeStatus: AgentStatus;
  label: "Queued" | "Running" | "Completed" | "Failed" | "Skipped" | "Waiting for Approval" | "Idle";
}

export function resolveAgentStatusDisplay({
  detailStatus,
  outputStatus,
  mappedStatus,
  hasErrors,
  executionStatus,
  hasExecution,
}: {
  detailStatus?: string | null;
  outputStatus?: string | null;
  mappedStatus?: AgentStatus;
  hasErrors: boolean;
  executionStatus?: string | null;
  hasExecution: boolean;
}): AgentStatusDisplay {
  if (!hasExecution) {
    return { badgeStatus: "idle", label: "Idle" };
  }

  const raw = (detailStatus ?? outputStatus ?? "").trim().toLowerCase();

  if (raw === "failed" || raw === "error" || mappedStatus === "error" || (hasErrors && raw !== "skipped")) {
    return { badgeStatus: "error", label: "Failed" };
  }
  if (raw === "skipped" || mappedStatus === "skipped") {
    return { badgeStatus: "skipped", label: "Skipped" };
  }
  if (raw === "waiting_approval" || raw === "waiting" || mappedStatus === "waiting") {
    return { badgeStatus: "waiting", label: "Waiting for Approval" };
  }
  if (raw === "running" || mappedStatus === "running") {
    return { badgeStatus: "running", label: "Running" };
  }
  if (raw === "queued" || raw === "initialized" || mappedStatus === "queued") {
    return { badgeStatus: "queued", label: "Queued" };
  }
  if (raw === "completed" || mappedStatus === "completed") {
    return { badgeStatus: "completed", label: "Completed" };
  }

  if (executionStatus === "initialized" || executionStatus === "running") {
    return { badgeStatus: "queued", label: "Queued" };
  }
  if (executionStatus === "waiting_approval") {
    return { badgeStatus: "waiting", label: "Waiting for Approval" };
  }
  if (executionStatus === "failed") {
    return { badgeStatus: "error", label: "Failed" };
  }

  return { badgeStatus: "idle", label: "Idle" };
}

export function buildOrchestratorPlanSummary(
  assignments: Record<string, AgentTaskAssignment> | null | undefined,
): { agentName: string; taskTitle: string; dependencies: string[] }[] {
  if (!assignments || !isRecord(assignments)) {
    return [];
  }
  return Object.entries(assignments)
    .filter(([key]) => key !== "orchestrator")
    .map(([key, item]) => ({
      agentName: formatHumanAgentName(item.agent_id || key),
      taskTitle: sanitizeHumanText(item.task_title || item.assigned_task || "Assigned specialist task"),
      dependencies: Array.isArray(item.dependencies)
        ? item.dependencies.map((dep) => formatHumanAgentName(dep))
        : [],
    }));
}
