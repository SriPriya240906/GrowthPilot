import type { Workspace } from "@/lib/types";
import type { Business } from "./business-api";

export function businessToWorkspace(business: Business): Workspace {
  const location = [
    business.city,
    business.state,
    business.country,
  ]
    .filter(Boolean)
    .join(", ");

  const website = business.website_url
    ? business.website_url.replace(/^https?:\/\//, "").replace(/\/$/, "")
    : "";

  const initials = business.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return {
    id: business.id,
    name: business.name,
    category:
      business.business_category ??
      business.business_type ??
      "Business",
    location: location || "Location not provided",
    website,
    objective: "Create a growth plan to get started",
    initials: initials || "B",
  };
}
