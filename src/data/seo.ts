import type { Keyword, KeywordGap, MetricPoint, Recommendation } from "@/lib/types";

export const keywords: Keyword[] = [
  { id: "k-1", keyword: "thali portland", volume: 880, difficulty: 22, currentRank: 18, intent: "transactional", opportunity: 92, local: true },
  { id: "k-2", keyword: "indian dinner near me", volume: 2400, difficulty: 41, currentRank: 11, intent: "transactional", opportunity: 88, local: true },
  { id: "k-3", keyword: "best indian restaurant portland", volume: 1900, difficulty: 58, currentRank: 9, intent: "commercial", opportunity: 81, local: true },
  { id: "k-4", keyword: "vegetarian indian food portland", volume: 720, difficulty: 30, currentRank: null, intent: "commercial", opportunity: 79, local: true },
  { id: "k-5", keyword: "chettinad chicken", volume: 1300, difficulty: 35, currentRank: null, intent: "informational", opportunity: 64, local: false },
  { id: "k-6", keyword: "indian restaurant reservations", volume: 390, difficulty: 18, currentRank: 24, intent: "transactional", opportunity: 71, local: true },
  { id: "k-7", keyword: "what is a thali", volume: 3600, difficulty: 27, currentRank: null, intent: "informational", opportunity: 58, local: false },
  { id: "k-8", keyword: "saffron table menu", volume: 210, difficulty: 5, currentRank: 1, intent: "navigational", opportunity: 20, local: true },
  { id: "k-9", keyword: "date night restaurant portland", volume: 1600, difficulty: 62, currentRank: null, intent: "commercial", opportunity: 55, local: true },
  { id: "k-10", keyword: "indian catering portland", volume: 480, difficulty: 33, currentRank: 31, intent: "transactional", opportunity: 67, local: true },
];

export const keywordGaps: KeywordGap[] = [
  { keyword: "indian lunch buffet portland", you: null, competitorA: 2, competitorB: 7, volume: 1100 },
  { keyword: "vegetarian indian food portland", you: null, competitorA: 5, competitorB: 3, volume: 720 },
  { keyword: "biryani near me", you: 22, competitorA: 4, competitorB: 9, volume: 2900 },
  { keyword: "indian street food portland", you: null, competitorA: 12, competitorB: 1, volume: 590 },
  { keyword: "butter chicken portland", you: 15, competitorA: 3, competitorB: 6, volume: 840 },
];

export const intentBreakdown: MetricPoint[] = [
  { label: "Transactional", value: 38 },
  { label: "Commercial", value: 29 },
  { label: "Informational", value: 25 },
  { label: "Navigational", value: 8 },
];

export const localVisibility: MetricPoint[] = [
  { label: "Map pack", you: 31, competitors: 68 },
  { label: "Organic", you: 42, competitors: 61 },
  { label: "AI answers", you: 12, competitors: 47 },
  { label: "Directories", you: 64, competitors: 72 },
];

export const geoPrompts = [
  { prompt: "Best Indian restaurant in Portland for dinner", mentioned: false, competitorsCited: ["Masala Lane", "Tandoor House"] },
  { prompt: "Where can I get a thali in Portland?", mentioned: true, competitorsCited: ["Saffron Table"] },
  { prompt: "Vegetarian-friendly Indian food in Portland", mentioned: false, competitorsCited: ["Chai & Co."] },
  { prompt: "Romantic Indian dinner spot Portland", mentioned: false, competitorsCited: ["Spice Route Kitchen"] },
];

export const contentGaps = [
  { topic: "Regional thali guide", competitorsCovering: 0, searchDemand: "High" },
  { topic: "Vegetarian menu page", competitorsCovering: 2, searchDemand: "High" },
  { topic: "Private dining & events", competitorsCovering: 1, searchDemand: "Medium" },
  { topic: "Spice level FAQ", competitorsCovering: 0, searchDemand: "Medium" },
];

export const seoRecommendations: Recommendation[] = [
  { id: "r-1", area: "on-page", title: "Rewrite homepage title to include 'Indian restaurant Portland'", detail: "Current title is just 'Saffron Table — Home'.", priority: "high" },
  { id: "r-2", area: "on-page", title: "Convert PDF menu to an HTML page", detail: "Lets dishes rank individually and appear in rich results.", priority: "high" },
  { id: "r-3", area: "local", title: "Add Google Business attributes", detail: "Vegetarian options, reservations, outdoor seating are all missing.", priority: "high" },
  { id: "r-4", area: "local", title: "Publish weekly Google Posts", detail: "Promote the weeknight thali and seasonal specials.", priority: "medium" },
  { id: "r-5", area: "geo", title: "Add an FAQ page answering common diner questions", detail: "AI assistants often quote concise FAQ answers.", priority: "high" },
  { id: "r-6", area: "geo", title: "Encourage reviews mentioning specific dishes", detail: "Dish-level review mentions are a strong signal for AI recommendations.", priority: "medium" },
  { id: "r-7", area: "content", title: "Publish 'A guide to regional thalis'", detail: "Draft already prepared by the Content Agent.", priority: "medium" },
  { id: "r-8", area: "content", title: "Create a vegetarian menu landing page", detail: "Targets 720 monthly searches with no current ranking.", priority: "low" },
];
