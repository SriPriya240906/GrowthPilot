import type { Workspace } from "@/lib/types";

/** Reference "now" for sample data so server and browser render identical relative times. */
export const SAMPLE_NOW = "2026-11-21T10:30:00Z";

export const workspaces: Workspace[] = [
  {
    id: "ws-saffron",
    name: "Saffron Table",
    category: "Restaurant · Modern Indian",
    location: "Portland, OR",
    website: "saffrontable.example",
    objective: "Increase weekday dinner reservations by 25% in 90 days",
    initials: "ST",
  },
  {
    id: "ws-crumb",
    name: "Crumb & Co. Bakery",
    category: "Bakery · Artisan breads",
    location: "Portland, OR",
    website: "crumbandco.example",
    objective: "Grow pre-order pickups for weekend pastries",
    initials: "CC",
  },
  {
    id: "ws-northside",
    name: "Northside Coffee",
    category: "Café · Specialty coffee",
    location: "Seattle, WA",
    website: "northsidecoffee.example",
    objective: "Rank in the local top 3 for 'best coffee near me'",
    initials: "NC",
  },
];

export const currentUser = {
  name: "Priya Raman",
  email: "priya@saffrontable.example",
  role: "Owner",
  initials: "PR",
};
