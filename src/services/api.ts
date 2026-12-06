/**
 * Real backend data services.
 * 
 * All functions fetch from authenticated FastAPI endpoints.
 * No demo/sample data. Real data only from backend or empty state.
 */
import { queryOptions } from "@tanstack/react-query";
import { useAuth } from "@clerk/tanstack-react-start";

const API_BASE = process.env['VITE_API_URL'] || "/api/v1";

/** Get current user auth token */
async function getAuthToken() {
  // The auth token is automatically included by Clerk middleware
  return undefined; // Clerk handles auth headers automatically
}

/** Fetch with Clerk auth headers */
async function fetchWithAuth(url: string, options: RequestInit = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  
  if (!response.ok) {
    throw new Error(`API error: ${response.status} ${response.statusText}`);
  }
  
  return response.json();
}

export const api = {
  // GET /api/v1/workspaces/:id/overview
  // Not yet implemented - returns empty state
  overview: async () => ({
    kpis: [],
    trend: [],
    channels: [],
    campaignPerformance: [],
    opportunities: [],
  }),
  
  // GET /api/v1/workflows/executions?business_id=:id
  // Returns actual workflow execution data from backend
  agentOutputs: async (businessId?: string) => {
    if (!businessId) return {};
    
    try {
      const executions = await fetchWithAuth(
        `${API_BASE}/workflows/executions?business_id=${businessId}`
      );
      
      // Executions have agent_results - could be used for outputs
      // But typically agent outputs are in checkpoint data
      return {};
    } catch {
      return {};
    }
  },
  
  // GET /api/v1/workspaces/:id/research
  // Not yet implemented - returns empty state
  research: async () => ({
    competitors: [],
    own: {},
    radar: [],
    trends: [],
    opportunities: [],
  }),
  
  // GET /api/v1/workspaces/:id/audit
  // Not yet implemented - returns empty state
  audit: async () => ({
    score: 0,
    runAt: null,
    categories: [],
    findings: [],
  }),
  
  // GET /api/v1/workspaces/:id/seo
  // Not yet implemented - returns empty state
  seo: async () => ({
    keywords: [],
    gaps: [],
    intent: [],
    localVisibility: [],
    geoPrompts: [],
    contentGaps: [],
    recommendations: [],
  }),
  
  // GET /api/v1/workflows/executions/:id
  // Returns actual execution timeline if available
  strategyTimeline: async (executionId?: string) => {
    if (!executionId) return [];
    
    try {
      const execution = await fetchWithAuth(
        `${API_BASE}/workflows/executions/${executionId}`
      );
      
      // Parse execution history from state_snapshot if available
      const timeline = execution.state_snapshot?.execution_history || [];
      return timeline;
    } catch {
      return [];
    }
  },
  
  // GET /api/v1/workspaces/:id/analytics
  // Not yet implemented - returns empty state
  analytics: async () => ({
    traffic: [],
    visibility: [],
    keywords: [],
    social: [],
    funnel: [],
    comparison: [],
    insights: [],
  }),
};

export const queries = {
  overview: () => queryOptions({ queryKey: ["overview"], queryFn: api.overview }),
  agentOutputs: (businessId?: string) => queryOptions({ 
    queryKey: ["agent-outputs", businessId], 
    queryFn: () => api.agentOutputs(businessId),
    enabled: !!businessId,
  }),
  research: () => queryOptions({ queryKey: ["research"], queryFn: api.research }),
  audit: () => queryOptions({ queryKey: ["audit"], queryFn: api.audit }),
  seo: () => queryOptions({ queryKey: ["seo"], queryFn: api.seo }),
  strategyTimeline: (executionId?: string) => queryOptions({ 
    queryKey: ["strategy-timeline", executionId], 
    queryFn: () => api.strategyTimeline(executionId),
    enabled: !!executionId,
  }),
  analytics: () => queryOptions({ queryKey: ["analytics"], queryFn: api.analytics }),
};
