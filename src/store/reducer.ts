/**
 * Mutable workspace state (approvals, strategies, content, campaigns, tasks, activity).
 * Pure reducer so rules — especially the human-approval gate — are testable and can
 * later be mirrored by API mutations against the FastAPI backend.
 */
import { agentTasks, agents } from "@/data/agents";
import { approvalRequests } from "@/data/approvals";
import { campaigns } from "@/data/campaigns";
import { contentItems } from "@/data/content";
import { activityEvents } from "@/data/operations";
import { integrations } from "@/data/settings";
import { strategies } from "@/data/strategy";
import { workspaces } from "@/data/workspace";
import type {
  ActivityEvent,
  Agent,
  AgentTask,
  ApprovalRequest,
  ApprovalStatus,
  Campaign,
  ContentItem,
  GrowthPlan,
  Integration,
  Strategy,
  Workspace,
} from "@/lib/types";

export interface AppState {
  workspaces: Workspace[];
  workspaceId: string;
  agents: Agent[];
  tasks: AgentTask[];
  activity: ActivityEvent[];
  approvals: ApprovalRequest[];
  strategies: Strategy[];
  content: ContentItem[];
  campaigns: Campaign[];
  growthPlans: GrowthPlan[];
  integrations: Integration[];
}

export const initialState: AppState = {
  workspaces,
  workspaceId: workspaces[0]!.id,
  agents,
  tasks: agentTasks,
  activity: activityEvents,
  approvals: approvalRequests,
  strategies,
  content: contentItems,
  campaigns,
  growthPlans: [],
  integrations,
};

/** Meta every mutation carries so the reducer stays pure (no clocks or random ids inside). */
export interface Meta {
  id: string;
  at: string;
}

export type Decision = Exclude<ApprovalStatus, "pending">;

export type Action =
  | { type: "workspace/select"; workspaceId: string }
  | { type: "workspace/update"; patch: Partial<Omit<Workspace, "id">> }
  | { type: "approval/decide"; approvalId: string; decision: Decision; note?: string; meta: Meta }
  | { type: "strategy/decide"; strategyId: string; status: Strategy["status"]; meta: Meta }
  | { type: "content/update"; contentId: string; patch: Partial<Pick<ContentItem, "title" | "body" | "scheduledFor">>; meta: Meta }
  | { type: "content/regenerate"; contentId: string; body: string; meta: Meta }
  | { type: "content/requestApproval"; contentId: string; meta: Meta }
  | { type: "campaign/update"; campaignId: string; patch: Partial<Pick<Campaign, "budget">> }
  | { type: "campaign/requestApproval"; campaignId: string; meta: Meta }
  | { type: "growthPlan/create"; plan: Omit<GrowthPlan, "id" | "createdAt" | "status">; meta: Meta };

const decisionLabel: Record<Decision, string> = {
  approved: "approved",
  rejected: "rejected",
  changes_requested: "requested changes on",
};

function event(meta: Meta, e: Omit<ActivityEvent, "id" | "timestamp">, suffix = ""): ActivityEvent {
  return { id: `ev-${meta.id}${suffix}`, timestamp: meta.at, ...e };
}

function withdrawPending(approvals: ApprovalRequest[], contentId: string) {
  return approvals.filter((a) => !(a.status === "pending" && a.relatedType === "content" && a.relatedId === contentId));
}

export function appReducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "workspace/select":
      return { ...state, workspaceId: action.workspaceId };

    case "workspace/update":
      return {
        ...state,
        workspaces: state.workspaces.map((w) => (w.id === state.workspaceId ? { ...w, ...action.patch } : w)),
      };

    case "approval/decide": {
      const approval = state.approvals.find((a) => a.id === action.approvalId);
      if (!approval || approval.status !== "pending") return state;
      const { decision, meta } = action;

      const approvals = state.approvals.map((a) =>
        a.id === approval.id ? { ...a, status: decision, reviewerNote: action.note } : a,
      );

      let campaigns = state.campaigns;
      let content = state.content;
      if (approval.relatedType === "campaign" && approval.relatedId) {
        campaigns = campaigns.map((c) =>
          c.id === approval.relatedId
            ? { ...c, approval: decision, status: decision === "approved" ? "scheduled" : "draft" }
            : c,
        );
      }
      if (approval.relatedType === "content" && approval.relatedId) {
        content = content.map((c) =>
          c.id === approval.relatedId
            ? { ...c, status: decision === "approved" ? (c.scheduledFor ? "scheduled" : "approved") : "draft", updatedAt: meta.at }
            : c,
        );
      }

      const tasks = state.tasks.map((t) =>
        t.status === "waiting_approval" && t.agentId === approval.agentId
          ? { ...t, status: decision === "approved" ? ("completed" as const) : ("queued" as const), updatedAt: meta.at }
          : t,
      );

      const kind =
        decision === "approved" ? "approval_granted" : decision === "rejected" ? "approval_rejected" : "changes_requested";
      return {
        ...state,
        approvals,
        campaigns,
        content,
        tasks,
        activity: [
          event(meta, {
            agentId: "user",
            kind,
            message: `You ${decisionLabel[decision]} "${approval.title}"`,
            detail: action.note || undefined,
            status: decision === "approved" ? "success" : decision === "rejected" ? "failed" : "pending",
          }),
          ...state.activity,
        ],
      };
    }

    case "strategy/decide": {
      const strategy = state.strategies.find((s) => s.id === action.strategyId);
      if (!strategy) return state;
      return {
        ...state,
        strategies: state.strategies.map((s) => (s.id === strategy.id ? { ...s, status: action.status } : s)),
        activity: [
          event(action.meta, {
            agentId: "user",
            kind: action.status === "approved" ? "approval_granted" : "approval_rejected",
            message: `You ${action.status === "approved" ? "approved" : action.status === "rejected" ? "rejected" : "reopened"} strategy "${strategy.title}"`,
            status: action.status === "approved" ? "success" : action.status === "rejected" ? "failed" : "info",
          }),
          ...state.activity,
        ],
      };
    }

    case "content/update":
      return {
        ...state,
        // Editing withdraws any pending approval: the reviewer must see the final version.
        approvals: withdrawPending(state.approvals, action.contentId),
        content: state.content.map((c) =>
          c.id === action.contentId
            ? // Editing approved content sends it back to draft — it must be re-approved.
              { ...c, ...action.patch, status: "draft", updatedAt: action.meta.at }
            : c,
        ),
      };

    case "content/regenerate": {
      const item = state.content.find((c) => c.id === action.contentId);
      if (!item) return state;
      return {
        ...state,
        approvals: withdrawPending(state.approvals, item.id),
        content: state.content.map((c) =>
          c.id === item.id ? { ...c, body: action.body, status: "draft", updatedAt: action.meta.at } : c,
        ),
        activity: [
          event(action.meta, {
            agentId: "content",
            kind: "tool_execution",
            message: `Regenerated "${item.title}"`,
            status: "info",
          }),
          ...state.activity,
        ],
      };
    }

    case "content/requestApproval": {
      const item = state.content.find((c) => c.id === action.contentId);
      if (!item || item.status === "pending_approval") return state;
      const approval: ApprovalRequest = {
        id: `ap-${action.meta.id}`,
        title: `Publish ${item.type === "blog" ? "blog" : "post"}: ${item.title}`,
        agentId: item.createdBy,
        reason: "Content is ready and requires owner sign-off before publishing.",
        proposal: item.body.slice(0, 180) + (item.body.length > 180 ? "…" : ""),
        platform: item.platform,
        impact: "Publishes publicly under your brand",
        risk: "low",
        status: "pending",
        requestedAt: action.meta.at,
        relatedType: "content",
        relatedId: item.id,
      };
      return {
        ...state,
        content: state.content.map((c) => (c.id === item.id ? { ...c, status: "pending_approval", updatedAt: action.meta.at } : c)),
        approvals: [approval, ...state.approvals],
        activity: [
          event(action.meta, {
            agentId: item.createdBy,
            kind: "approval_requested",
            message: `Requested approval for "${item.title}"`,
            status: "pending",
          }),
          ...state.activity,
        ],
      };
    }

    case "campaign/update":
      return {
        ...state,
        campaigns: state.campaigns.map((c) => (c.id === action.campaignId ? { ...c, ...action.patch } : c)),
      };

    case "campaign/requestApproval": {
      const campaign = state.campaigns.find((c) => c.id === action.campaignId);
      if (!campaign) return state;
      const alreadyPending = state.approvals.some(
        (a) => a.relatedId === campaign.id && a.status === "pending",
      );
      if (alreadyPending) return state;
      const approval: ApprovalRequest = {
        id: `ap-${action.meta.id}`,
        title: `Launch campaign: ${campaign.name}`,
        agentId: "campaign",
        reason: campaign.strategy,
        proposal: `${campaign.creative.headline} — ${campaign.creative.body}${campaign.budget ? ` · Budget $${campaign.budget}` : ""}`,
        platform: campaign.platform,
        impact: campaign.objective,
        risk: campaign.budget ? "medium" : "low",
        status: "pending",
        requestedAt: action.meta.at,
        relatedType: "campaign",
        relatedId: campaign.id,
      };
      return {
        ...state,
        campaigns: state.campaigns.map((c) =>
          c.id === campaign.id ? { ...c, status: "awaiting_approval", approval: "pending" } : c,
        ),
        approvals: [approval, ...state.approvals],
        activity: [
          event(action.meta, {
            agentId: "campaign",
            kind: "approval_requested",
            message: `Requested approval to launch "${campaign.name}"`,
            status: "pending",
          }),
          ...state.activity,
        ],
      };
    }

    case "growthPlan/create": {
      const { meta, plan } = action;
      const growthPlan: GrowthPlan = { ...plan, id: `gp-${meta.id}`, createdAt: meta.at, status: "planning" };
      const task: AgentTask = {
        id: `t-${meta.id}`,
        agentId: "orchestrator",
        title: `Plan: ${plan.goal}`,
        status: "queued",
        progress: 0,
        startedAt: meta.at,
        updatedAt: meta.at,
      };
      return {
        ...state,
        growthPlans: [growthPlan, ...state.growthPlans],
        workspaces: state.workspaces.map((w) => (w.id === state.workspaceId ? { ...w, objective: plan.goal } : w)),
        tasks: [task, ...state.tasks],
        activity: [
          event(meta, { agentId: "orchestrator", kind: "task_created", message: `Queued planning for "${plan.goal}"`, detail: `Focus: ${plan.focusAreas.join(", ")}`, status: "pending" }, "-b"),
          event(meta, { agentId: "user", kind: "plan_created", message: "You created a new growth plan", detail: plan.goal, status: "success" }, "-a"),
          ...state.activity,
        ],
      };
    }

    default:
      return state;
  }
}
