import { apiRequest } from "@/lib/api";

export interface Business {
  id: string;
  name: string;
  description: string | null;
  business_category: string | null;
  business_type: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string | null;
  timezone: string | null;
  website_url: string | null;
  social_profiles: Record<string, unknown>;
  products_services: Record<string, unknown>[];
  target_audience: Record<string, unknown>;
  unique_selling_points: string[];
  competitor_names: string[];
  preferred_language: string | null;
  brand_voice: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type BusinessCreate = {
  name: string;
  description?: string | null;
  business_category?: string | null;
  business_type?: string | null;
  address_line1?: string | null;
  address_line2?: string | null;
  city?: string | null;
  state?: string | null;
  postal_code?: string | null;
  country?: string | null;
  timezone?: string | null;
  website_url?: string | null;
  social_profiles?: Record<string, unknown>;
  products_services?: Record<string, unknown>[];
  target_audience?: Record<string, unknown>;
  unique_selling_points?: string[];
  competitor_names?: string[];
  preferred_language?: string | null;
  brand_voice?: string | null;
};

export type BusinessUpdate = Partial<BusinessCreate> & {
  is_active?: boolean;
};

export type GoalTimeframe = "30 days" | "60 days" | "90 days" | "6 months";

export interface BusinessGoal {
  id: string;
  business_id: string;
  goal: string;
  focus_areas: string[];
  timeframe: GoalTimeframe;
  monthly_budget: number | null;
  currency: string;
  notes: string;
  status: "planning" | "active" | "paused" | "completed" | "cancelled";
  success_criteria: Record<string, unknown>;
  current_progress: number;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BusinessGoalCreate {
  goal: string;
  focus_areas?: string[];
  timeframe: GoalTimeframe;
  monthly_budget?: number | null;
  currency?: string;
  notes?: string;
  success_criteria?: Record<string, unknown>;
}

export type BusinessGoalUpdate = Partial<BusinessGoalCreate> & {
  status?: BusinessGoal["status"];
  current_progress?: number;
};

export const businessApi = {
  list(token: string) {
    return apiRequest<Business[]>("/businesses", {
      method: "GET",
      token,
    });
  },

  get(token: string, businessId: string) {
    return apiRequest<Business>(
      `/businesses/${encodeURIComponent(businessId)}`,
      { method: "GET", token },
    );
  },

  create(token: string, data: BusinessCreate) {
    return apiRequest<Business>("/businesses", {
      method: "POST",
      token,
      body: JSON.stringify(data),
    });
  },

  update(token: string, businessId: string, data: BusinessUpdate) {
    return apiRequest<Business>(
      `/businesses/${encodeURIComponent(businessId)}`,
      {
        method: "PATCH",
        token,
        body: JSON.stringify(data),
      },
    );
  },

  delete(token: string, businessId: string) {
    return apiRequest<void>(
      `/businesses/${encodeURIComponent(businessId)}`,
      { method: "DELETE", token },
    );
  },

  listGoals(token: string, businessId: string) {
    return apiRequest<BusinessGoal[]>(
      `/businesses/${encodeURIComponent(businessId)}/goals`,
      { method: "GET", token },
    );
  },

  createGoal(token: string, businessId: string, data: BusinessGoalCreate) {
    return apiRequest<BusinessGoal>(
      `/businesses/${encodeURIComponent(businessId)}/goals`,
      {
        method: "POST",
        token,
        body: JSON.stringify(data),
      },
    );
  },

  getGoal(token: string, businessId: string, goalId: string) {
    return apiRequest<BusinessGoal>(
      `/businesses/${encodeURIComponent(businessId)}/goals/${encodeURIComponent(goalId)}`,
      { method: "GET", token },
    );
  },

  updateGoal(
    token: string,
    businessId: string,
    goalId: string,
    data: BusinessGoalUpdate,
  ) {
    return apiRequest<BusinessGoal>(
      `/businesses/${encodeURIComponent(businessId)}/goals/${encodeURIComponent(goalId)}`,
      {
        method: "PATCH",
        token,
        body: JSON.stringify(data),
      },
    );
  },

  deleteGoal(token: string, businessId: string, goalId: string) {
    return apiRequest<void>(
      `/businesses/${encodeURIComponent(businessId)}/goals/${encodeURIComponent(goalId)}`,
      { method: "DELETE", token },
    );
  },
};
