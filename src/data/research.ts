import type { Competitor, MarketTrend, MetricPoint } from "@/lib/types";

export const competitors: Competitor[] = [
  {
    id: "c-1", name: "Tandoor House", category: "North Indian", distanceKm: 0.8, rating: 4.4, reviews: 1240, priceLevel: "$$",
    website: "tandoorhouse.example", websiteScore: 78, instagramFollowers: 8400, postsPerWeek: 5, localRank: 1,
    strategies: ["Weekly reels of tandoor cooking", "Lunch buffet promoted on Google Posts", "Responds to every review within 24h"],
    strengths: ["Strong review volume", "Consistent social posting", "Online ordering built into site"],
    weaknesses: ["No vegetarian-focused messaging", "Dated photography", "No weekday dinner offer"],
  },
  {
    id: "c-2", name: "Masala Lane", category: "Indian street food", distanceKm: 1.6, rating: 4.6, reviews: 860, priceLevel: "$",
    website: "masalalane.example", websiteScore: 84, instagramFollowers: 15200, postsPerWeek: 7, localRank: 2,
    strategies: ["Influencer collaborations", "Limited-time chaat specials", "TikTok behind-the-scenes"],
    strengths: ["Large, engaged Instagram audience", "Fast mobile site", "Appears in AI assistant answers"],
    weaknesses: ["No reservations", "Limited dine-in seating", "Weak Google Business photos"],
  },
  {
    id: "c-3", name: "Spice Route Kitchen", category: "Pan-Asian fusion", distanceKm: 2.1, rating: 4.2, reviews: 540, priceLevel: "$$$",
    website: "spiceroute.example", websiteScore: 66, instagramFollowers: 5100, postsPerWeek: 3, localRank: 4,
    strategies: ["Chef's tasting menu events", "Email newsletter with event invites"],
    strengths: ["Premium positioning", "Active email list"],
    weaknesses: ["Slow website", "Inconsistent posting", "Few reviews mention value"],
  },
  {
    id: "c-4", name: "Chai & Co.", category: "Indian café", distanceKm: 1.1, rating: 4.7, reviews: 390, priceLevel: "$",
    website: "chaiandco.example", websiteScore: 71, instagramFollowers: 9800, postsPerWeek: 6, localRank: 3,
    strategies: ["User-generated content reposts", "Loyalty punch card", "Seasonal drinks"],
    strengths: ["Excellent ratings", "Strong community feel"],
    weaknesses: ["Limited dinner menu", "No blog or SEO content"],
  },
];

/** Saffron Table baseline for comparison rows. */
export const ownBusinessBenchmark = {
  name: "Saffron Table", rating: 4.5, reviews: 310, websiteScore: 58, instagramFollowers: 3200, postsPerWeek: 2, localRank: 7,
};

export const competitorRadar: MetricPoint[] = [
  { label: "Reviews", you: 45, leader: 92 },
  { label: "Website", you: 58, leader: 84 },
  { label: "Social", you: 32, leader: 88 },
  { label: "Local SEO", you: 41, leader: 80 },
  { label: "AI visibility", you: 18, leader: 70 },
  { label: "Content", you: 35, leader: 62 },
];

export const marketTrends: MarketTrend[] = [
  { id: "m-1", title: "Weeknight value dining", description: "Searches for weekday meal deals in Portland rose sharply as diners cut back on weekend spending.", momentum: 34, relevance: "high" },
  { id: "m-2", title: "Regional Indian cuisine", description: "Interest in specific regional dishes (Chettinad, Goan, Bengali) is outpacing generic 'Indian food' searches.", momentum: 27, relevance: "high" },
  { id: "m-3", title: "AI assistants for restaurant discovery", description: "More diners ask AI assistants for recommendations; being cited depends on reviews and structured content.", momentum: 61, relevance: "medium" },
  { id: "m-4", title: "Short-form kitchen video", description: "Behind-the-scenes cooking reels drive the highest engagement among local food accounts.", momentum: 22, relevance: "medium" },
  { id: "m-5", title: "Plant-forward menus", description: "Vegetarian and vegan filters are used in 1 in 4 local restaurant searches.", momentum: 15, relevance: "low" },
];

export const researchOpportunities = [
  { title: "Own the weekday dinner slot", detail: "None of the top 4 competitors promote a weekday dinner offer." },
  { title: "Lead with vegetarian thalis", detail: "Tandoor House lacks vegetarian messaging despite strong local demand." },
  { title: "Close the AI visibility gap", detail: "Masala Lane is cited by AI assistants; Saffron Table is not yet." },
];
