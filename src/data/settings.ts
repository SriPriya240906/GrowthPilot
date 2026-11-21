import type { Integration } from "@/lib/types";

/** Every integration starts disconnected — nothing is wired to a real service yet. */
export const integrations: Integration[] = [
  { id: "ga4", name: "Google Analytics", description: "Website traffic and conversions", category: "Analytics", connected: false },
  { id: "gsc", name: "Google Search Console", description: "Search rankings and clicks", category: "Search", connected: false },
  { id: "gbp", name: "Google Business Profile", description: "Local listing, reviews and posts", category: "Local", connected: false },
  { id: "meta", name: "Instagram & Facebook", description: "Publish posts and run ads", category: "Social", connected: false },
  { id: "yelp", name: "Yelp", description: "Listing and review data", category: "Local", connected: false },
  { id: "resy", name: "Reservation platform", description: "Track bookings from campaigns", category: "Bookings", connected: false },
  { id: "mail", name: "Email marketing", description: "Send newsletters and campaigns", category: "Email", connected: false },
];

export const teamMembers = [
  { name: "Priya Raman", email: "priya@saffrontable.example", role: "Owner" },
  { name: "Arjun Mehta", email: "arjun@saffrontable.example", role: "Approver" },
  { name: "Lena Ortiz", email: "lena@saffrontable.example", role: "Viewer" },
];
