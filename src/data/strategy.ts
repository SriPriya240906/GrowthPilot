import type { Strategy } from "@/lib/types";

export const strategies: Strategy[] = [
  { id: "s-1", title: "Launch a 'Weeknight Thali' offer", rationale: "Weekday covers are 40% below weekends; no nearby competitor runs a weekday value offer and 'thali portland' searches are rising.", priority: "high", impact: "high", difficulty: "medium", actions: ["Price a $24 Mon–Thu thali", "Create menu page + Google Post", "Run 7-day Instagram reel campaign"], timeline: "Weeks 1–3", evidence: ["market-research", "seo-geo", "performance"], status: "proposed" },
  { id: "s-2", title: "Fix local search foundations", rationale: "Audit found missing schema, inconsistent hours and an inactive Google profile — low-effort fixes with direct visibility impact.", priority: "high", impact: "high", difficulty: "low", actions: ["Add Restaurant + Menu schema", "Standardize hours on 3 directories", "Publish weekly Google Posts"], timeline: "Weeks 1–2", evidence: ["business-audit", "seo-geo"], status: "proposed" },
  { id: "s-3", title: "Become visible in AI assistant answers", rationale: "AI assistants cite 2 competitors for 'best Indian food Portland' but not Saffron Table.", priority: "high", impact: "medium", difficulty: "medium", actions: ["Publish FAQ page", "Ask regulars for dish-specific reviews", "Publish thali guide article"], timeline: "Weeks 2–6", evidence: ["seo-geo", "market-research"], status: "approved" },
  { id: "s-4", title: "Shift social to evening kitchen reels", rationale: "Reels earn 3.1x engagement; evening posts lift saves by 40%.", priority: "medium", impact: "medium", difficulty: "low", actions: ["2 reels per week after 6pm", "Repurpose reels to Google Posts"], timeline: "Ongoing", evidence: ["performance", "market-research"], status: "proposed" },
  { id: "s-5", title: "Review response program", rationale: "Only 18% of reviews have replies, versus 90%+ at the local leader.", priority: "medium", impact: "medium", difficulty: "low", actions: ["Draft reply templates", "Reply to backlog of 40 reviews"], timeline: "Weeks 1–4", evidence: ["business-audit"], status: "proposed" },
  { id: "s-6", title: "Private dining & events page", rationale: "Moderate search demand with only one competitor covering it.", priority: "low", impact: "medium", difficulty: "medium", actions: ["Photograph private room", "Write events landing page"], timeline: "Weeks 6–10", evidence: ["seo-geo"], status: "proposed" },
  { id: "s-7", title: "Email list for regulars", rationale: "Useful for retention but needs a sign-up mechanism first.", priority: "low", impact: "low", difficulty: "medium", actions: ["Add sign-up to reservation flow", "Monthly specials email"], timeline: "Weeks 8–12", evidence: ["strategy"], status: "proposed" },
];

export const strategyTimeline = [
  { phase: "Weeks 1–2", title: "Foundations", items: ["Schema markup", "Directory hours", "Google profile refresh"] },
  { phase: "Weeks 2–4", title: "Offer launch", items: ["Weeknight Thali menu page", "Instagram campaign", "Google Posts"] },
  { phase: "Weeks 4–8", title: "Visibility", items: ["FAQ & thali guide", "Review program", "Evening reels"] },
  { phase: "Weeks 8–12", title: "Optimize", items: ["Performance review", "Double down on winners", "Events page"] },
];
