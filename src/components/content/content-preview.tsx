import { Bookmark, Heart, MessageCircle, Send } from "lucide-react";

import type { ContentItem } from "@/lib/types";

export function ContentPreview({ item }: { item: ContentItem }) {
  if (item.type === "blog") {
    const [first, ...rest] = item.body.split("\n\n");
    return (
      <article className="mx-auto max-w-prose space-y-3">
        <p className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">saffrontable.example/blog</p>
        <h3 className="text-xl font-semibold tracking-tight">{item.title}</h3>
        <p className="text-sm leading-relaxed">{first}</p>
        {rest.map((p, i) => (
          <p key={i} className="text-sm leading-relaxed text-muted-foreground">
            {p}
          </p>
        ))}
      </article>
    );
  }

  if (item.type === "campaign") {
    return <div className="rounded-lg border bg-muted/30 p-4 font-mono text-sm whitespace-pre-line">{item.body}</div>;
  }

  return (
    <div className="mx-auto max-w-sm overflow-hidden rounded-xl border bg-card">
      <div className="flex items-center gap-2 p-3">
        <span className="grid size-7 place-items-center rounded-full bg-sidebar text-[10px] font-semibold text-sidebar-primary">ST</span>
        <span className="text-xs font-semibold">saffrontable</span>
        <span className="ml-auto text-[10px] text-muted-foreground">{item.platform}</span>
      </div>
      <div className="grid aspect-[4/3] place-items-center bg-gradient-to-br from-primary-soft to-info-soft">
        <span className="px-6 text-center text-sm font-medium text-accent-foreground">{item.title}</span>
      </div>
      <div className="space-y-2 p-3">
        <div className="flex gap-3 text-foreground">
          <Heart className="size-4" />
          <MessageCircle className="size-4" />
          <Send className="size-4" />
          <Bookmark className="ml-auto size-4" />
        </div>
        <p className="text-sm">
          <span className="font-semibold">saffrontable </span>
          {item.body}
        </p>
        {item.hashtags && <p className="text-xs text-info">{item.hashtags.map((h) => `#${h}`).join(" ")}</p>}
      </div>
    </div>
  );
}
