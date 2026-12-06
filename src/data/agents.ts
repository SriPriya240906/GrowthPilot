/**
 * REMOVED: All hardcoded agent data.
 * Agent data must come from actual workflow execution via backend API.
 * 
 * @deprecated Use backend /api/v1/workflows/executions endpoints instead
 */

import type { Agent, AgentOutput, AgentTask } from "@/lib/types";

export const agents: Agent[] = [];
export const agentTasks: AgentTask[] = [];
export const agentOutputs: AgentOutput[] = [];
