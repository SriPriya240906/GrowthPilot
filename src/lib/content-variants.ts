import type { ContentItem } from "@/lib/types";

const variants: Record<ContentItem["type"], string[]> = {
  social: [
    "Weeknights, upgraded. 🍛 Eight small plates, warm roti and something sweet — our Weeknight Thali is $24, Mon–Thu from 5pm.",
    "Can't decide what to order? Don't. The Weeknight Thali brings you a little of everything for $24, Monday to Thursday.",
    "New ritual unlocked: Thali Thursdays (and Mondays, Tuesdays, Wednesdays). $24, from 5pm. See you at the table.",
  ],
  caption: [
    "Some things can't be rushed. Our dal simmers overnight so it's ready for you tonight.",
    "Grandmother's recipe, 18 hours on the stove, one very happy bowl.",
    "Slow-cooked, small-batch, made with patience. That's the Saffron Table way.",
  ],
  blog: [
    "Thalis tell the story of a region on one plate. Here's how to read a Gujarati, South Indian and Bengali thali — and what to try first at Saffron Table...",
    "Never ordered a thali? This beginner's guide explains every bowl, the right order to eat them in, and the regional traditions behind each...",
  ],
  campaign: [
    "Headline: Weeknights taste better here\nPrimary: One tray, eight plates, $24. Mon–Thu from 5pm.\nCTA: Book your table",
    "Headline: The $24 dinner Portland's talking about\nPrimary: Our Weeknight Thali — a little of everything, every weeknight.\nCTA: Reserve now",
  ],
};

/** Deterministic stand-in for the Content Agent until the backend generates real copy. */
export function nextVariant(item: ContentItem, attempt: number) {
  const list = variants[item.type];
  const options = list.filter((v) => v !== item.body);
  return options[attempt % options.length] ?? item.body;
}
