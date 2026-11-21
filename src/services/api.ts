/**
 * Read-only data services.
 *
 * Every function returns sample data today. To connect the FastAPI backend,
 * replace each body with a fetch to the matching endpoint (suggested paths noted)
 * and keep the return types — components consume these through TanStack Query.
 */
import { queryOptions } from "@tanstack/react-query";

import * as analytics from "@/data/analytics";
import * as audit from "@/data/audit";
import { agentOutputs } from "@/data/agents";
import * as ops from "@/data/operations";
import * as research from "@/data/research";
import * as seo from "@/data/seo";
import { strategyTimeline } from "@/data/strategy";

/** Simulated network latency so loading states are exercised during navigation. */
const LATENCY_MS = 350;
const delay = <T>(value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), LATENCY_MS));

export const api = {
  // GET /api/workspaces/:id/overview
  overview: () =>
    delay({
      kpis: ops.overviewKpis,
      trend: ops.growthTrend,
      channels: ops.acquisitionChannels,
      campaignPerformance: ops.campaignPerformance,
      opportunities: ops.opportunities,
    }),
  // GET /api/workspaces/:id/agents/outputs
  agentOutputs: () => delay(agentOutputs),
  // GET /api/workspaces/:id/research
  research: () =>
    delay({
      competitors: research.competitors,
      own: research.ownBusinessBenchmark,
      radar: research.competitorRadar,
      trends: research.marketTrends,
      opportunities: research.researchOpportunities,
    }),
  // GET /api/workspaces/:id/audit
  audit: () =>
    delay({
      score: audit.auditOverallScore,
      runAt: audit.auditRunAt,
      categories: audit.auditCategories,
      findings: audit.auditFindings,
    }),
  // GET /api/workspaces/:id/seo
  seo: () =>
    delay({
      keywords: seo.keywords,
      gaps: seo.keywordGaps,
      intent: seo.intentBreakdown,
      localVisibility: seo.localVisibility,
      geoPrompts: seo.geoPrompts,
      contentGaps: seo.contentGaps,
      recommendations: seo.seoRecommendations,
    }),
  // GET /api/workspaces/:id/strategy/timeline
  strategyTimeline: () => delay(strategyTimeline),
  // GET /api/workspaces/:id/analytics
  analytics: () =>
    delay({
      traffic: analytics.trafficTrend,
      visibility: analytics.visibilityTrend,
      keywords: analytics.keywordPerformance,
      social: analytics.socialEngagement,
      funnel: analytics.conversionFunnel,
      comparison: analytics.periodComparison,
      insights: analytics.optimizationInsights,
    }),
};

export const queries = {
  overview: () => queryOptions({ queryKey: ["overview"], queryFn: api.overview }),
  agentOutputs: () => queryOptions({ queryKey: ["agent-outputs"], queryFn: api.agentOutputs }),
  research: () => queryOptions({ queryKey: ["research"], queryFn: api.research }),
  audit: () => queryOptions({ queryKey: ["audit"], queryFn: api.audit }),
  seo: () => queryOptions({ queryKey: ["seo"], queryFn: api.seo }),
  strategyTimeline: () => queryOptions({ queryKey: ["strategy-timeline"], queryFn: api.strategyTimeline }),
  analytics: () => queryOptions({ queryKey: ["analytics"], queryFn: api.analytics }),
};
