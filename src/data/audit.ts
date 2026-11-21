import type { AuditCategory, AuditFinding } from "@/lib/types";

export const auditOverallScore = 62;
export const auditRunAt = "2026-11-21T08:52:00Z";

export const auditCategories: AuditCategory[] = [
  { id: "health", label: "Website health", score: 58, summary: "Mobile load time is 4.8s; 2 broken links." },
  { id: "content", label: "Website content", score: 64, summary: "Menu is a PDF; About page lacks story and photos." },
  { id: "presence", label: "Online presence", score: 71, summary: "Listed on 9 of 12 key directories." },
  { id: "local", label: "Local search", score: 55, summary: "Google Business profile missing attributes and posts." },
  { id: "social", label: "Social media", score: 49, summary: "2 posts/week; no reels in the last 30 days." },
  { id: "technical", label: "Technical SEO", score: 74, summary: "HTTPS ok; missing schema and meta descriptions." },
];

export const auditFindings: AuditFinding[] = [
  { id: "f-1", category: "Technical SEO", title: "No restaurant or menu schema markup", description: "Search engines and AI assistants cannot reliably read your cuisine, hours or menu items.", severity: "critical", recommendation: "Add Restaurant and Menu structured data to the homepage and menu page." },
  { id: "f-2", category: "Website health", title: "Slow mobile load (4.8s)", description: "Large uncompressed hero images delay the first view on phones, where 78% of visits happen.", severity: "high", recommendation: "Compress and resize images; lazy-load the gallery." },
  { id: "f-3", category: "Online presence", title: "Opening hours differ across 3 directories", description: "Google says 10pm close on Fridays, Yelp says 9pm, your website says 11pm.", severity: "high", recommendation: "Standardize hours and update Yelp and TripAdvisor listings." },
  { id: "f-4", category: "Website content", title: "Menu only available as a PDF", description: "PDF menus are hard to read on mobile and invisible to most search features.", severity: "high", recommendation: "Publish the menu as an HTML page with dish descriptions." },
  { id: "f-5", category: "Local search", title: "Google Business profile has no posts in 60 days", description: "Inactive profiles tend to rank lower for 'near me' searches.", severity: "medium", recommendation: "Publish weekly updates about specials and events." },
  { id: "f-6", category: "Social media", title: "No short-form video in 30 days", description: "Reels drive most local food discovery on Instagram.", severity: "medium", recommendation: "Post 2 kitchen reels per week." },
  { id: "f-7", category: "Local search", title: "Only 18% of reviews have owner replies", description: "Replying to reviews signals an active business and improves trust.", severity: "medium", recommendation: "Reply to all new reviews within 48 hours." },
  { id: "f-8", category: "Technical SEO", title: "Missing meta descriptions on 6 pages", description: "Search results show auto-generated snippets.", severity: "low", recommendation: "Write unique 150-character descriptions." },
  { id: "f-9", category: "Website health", title: "2 broken internal links", description: "Links to /events and /gift-cards return 404.", severity: "low", recommendation: "Redirect or remove the broken links." },
];
