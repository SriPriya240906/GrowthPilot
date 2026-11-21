import type { MetricPoint } from "@/lib/types";

export const trafficTrend: MetricPoint[] = [
  { label: "Oct 25", sessions: 128, organic: 52, social: 31 },
  { label: "Oct 28", sessions: 141, organic: 58, social: 35 },
  { label: "Oct 31", sessions: 176, organic: 61, social: 62 },
  { label: "Nov 3", sessions: 154, organic: 63, social: 41 },
  { label: "Nov 6", sessions: 149, organic: 66, social: 34 },
  { label: "Nov 9", sessions: 162, organic: 70, social: 38 },
  { label: "Nov 12", sessions: 158, organic: 72, social: 33 },
  { label: "Nov 15", sessions: 171, organic: 77, social: 36 },
  { label: "Nov 18", sessions: 166, organic: 79, social: 30 },
  { label: "Nov 21", sessions: 182, organic: 84, social: 35 },
];

export const visibilityTrend: MetricPoint[] = [
  { label: "W40", you: 29, leader: 64 },
  { label: "W41", you: 31, leader: 64 },
  { label: "W42", you: 33, leader: 65 },
  { label: "W43", you: 34, leader: 66 },
  { label: "W44", you: 36, leader: 66 },
  { label: "W45", you: 37, leader: 65 },
  { label: "W46", you: 38.6, leader: 66 },
];

export const keywordPerformance = [
  { keyword: "best indian restaurant portland", rank: 9, change: 3, clicks: 142 },
  { keyword: "indian dinner near me", rank: 11, change: 5, clicks: 118 },
  { keyword: "thali portland", rank: 18, change: 6, clicks: 24 },
  { keyword: "indian restaurant reservations", rank: 24, change: -2, clicks: 9 },
  { keyword: "indian catering portland", rank: 31, change: 0, clicks: 4 },
];

export const socialEngagement: MetricPoint[] = [
  { label: "Reels", engagement: 9.4 },
  { label: "Carousels", engagement: 5.2 },
  { label: "Static", engagement: 3.0 },
  { label: "Stories", engagement: 4.1 },
];

export const conversionFunnel = [
  { stage: "Profile & site views", value: 6420 },
  { stage: "Menu views", value: 2310 },
  { stage: "Reservation clicks", value: 640 },
  { stage: "Reservations", value: 312 },
];

export const periodComparison = [
  { metric: "Website visits", current: "4,820", previous: "4,290", change: 12.4 },
  { metric: "Map views", current: "11,200", previous: "10,050", change: 11.4 },
  { metric: "Direction requests", current: "486", previous: "441", change: 10.2 },
  { metric: "Reservations", current: "312", previous: "284", change: 9.9 },
  { metric: "Engagement rate", current: "6.2%", previous: "6.3%", change: -1.6 },
];

export const optimizationInsights = [
  { id: "i-1", problem: "Lunch combo ad cost per visit is 2.4x the account average", diagnosis: "Audience too broad; creative shows no food.", action: "Pause campaign and reallocate budget to Weeknight Thali reel.", status: "applied" as const },
  { id: "i-2", problem: "Static posts underperform reels by 68%", diagnosis: "Static posts are published at 11am, outside peak hours.", action: "Convert next 4 static posts to reels, post after 6pm.", status: "proposed" as const },
  { id: "i-3", problem: "Menu page has a 71% exit rate on mobile", diagnosis: "PDF menu requires pinch-zoom on phones.", action: "Replace PDF with HTML menu (linked to audit finding).", status: "proposed" as const },
];
