import { z } from "zod";

export const focusAreaOptions = [
  { id: "local-seo", label: "Local search & maps" },
  { id: "geo", label: "AI assistant visibility" },
  { id: "social", label: "Social media" },
  { id: "content", label: "Website content" },
  { id: "campaigns", label: "Paid campaigns" },
  { id: "reviews", label: "Reviews & reputation" },
] as const;

export const timeframeOptions = ["30 days", "60 days", "90 days", "6 months"] as const;

export const growthPlanSchema = z.object({
  goal: z
    .string()
    .trim()
    .min(10, "Describe your goal in at least 10 characters")
    .max(140, "Keep the goal under 140 characters"),
  focusAreas: z.array(z.string()).min(1, "Pick at least one focus area"),
  timeframe: z.enum(timeframeOptions, { errorMap: () => ({ message: "Choose a timeframe" }) }),
  monthlyBudget: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) <= 100000), "Enter a whole number up to 100,000, or leave blank"),
  notes: z.string().max(500, "Notes must be under 500 characters"),
});

export type GrowthPlanForm = z.infer<typeof growthPlanSchema>;
