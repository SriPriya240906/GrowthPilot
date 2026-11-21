import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Pencil, RefreshCw, Save, Send, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { AgentAvatar } from "@/components/agents/agent-avatar";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { nextVariant } from "@/lib/content-variants";
import { formatDateTime, timeAgo } from "@/lib/format";
import type { ContentItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/store/app-store";
import { ContentPreview } from "./content-preview";

const schema = z.object({
  title: z.string().trim().min(3, "Title needs at least 3 characters").max(90, "Keep the title under 90 characters"),
  body: z.string().trim().min(10, "Content needs at least 10 characters").max(5000, "Content is too long"),
});
type Values = z.infer<typeof schema>;

export function ContentEditor({ item }: { item: ContentItem }) {
  const { dispatch } = useAppStore();
  const [editing, setEditing] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const form = useForm<Values>({ resolver: zodResolver(schema), values: { title: item.title, body: item.body } });

  useEffect(() => setEditing(false), [item.id]);

  const isSocial = item.type === "social" || item.type === "caption";
  const limit = isSocial ? 2200 : 5000;
  const bodyLength = form.watch("body")?.length ?? 0;

  function save(values: Values) {
    dispatch({ type: "content/update", contentId: item.id, patch: values });
    setEditing(false);
    toast.success("Draft saved", {
      description: item.status !== "draft" ? "Edited content returns to draft and needs re-approval." : undefined,
    });
  }

  async function regenerate() {
    setRegenerating(true);
    // Stand-in for POST /api/content/:id/regenerate (Content Creation Agent).
    await new Promise((r) => setTimeout(r, 900));
    dispatch({ type: "content/regenerate", contentId: item.id, body: nextVariant(item, attempt) });
    setAttempt((a) => a + 1);
    setRegenerating(false);
    toast("New version generated", { description: "Saved as a draft. Review before requesting approval." });
  }

  function requestApproval() {
    dispatch({ type: "content/requestApproval", contentId: item.id });
    toast.success("Sent to Approval Center", { description: "It won't be published until you approve it." });
  }

  return (
    <div className="surface flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge kind="content" value={item.status} />
            <span className="text-xs text-muted-foreground">{item.platform}</span>
          </div>
          <h2 className="mt-1.5 text-base font-semibold">{item.title}</h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <AgentAvatar agentId={item.createdBy} size="sm" className="size-5 [&_svg]:size-3" />
            Content Agent · updated {timeAgo(item.updatedAt)}
            {item.scheduledFor && ` · scheduled ${formatDateTime(item.scheduledFor)}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditing((e) => !e)} disabled={regenerating}>
            <Pencil /> {editing ? "Cancel edit" : "Edit"}
          </Button>
          <Button size="sm" variant="outline" onClick={regenerate} disabled={regenerating || editing}>
            {regenerating ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            {regenerating ? "Regenerating…" : "Regenerate"}
          </Button>
        </div>
      </div>

      <div className="p-5">
        {editing ? (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(save)} className="space-y-4" noValidate>
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="body"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between">
                      <FormLabel>Content</FormLabel>
                      <span className={cn("tabular text-xs", bodyLength > limit ? "text-danger" : "text-muted-foreground")}>
                        {bodyLength}/{limit}
                      </span>
                    </div>
                    <FormControl>
                      <Textarea rows={item.type === "blog" ? 12 : 6} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    form.reset();
                    setEditing(false);
                  }}
                >
                  Discard
                </Button>
                <Button type="submit" disabled={bodyLength > limit}>
                  <Save /> Save draft
                </Button>
              </div>
            </form>
          </Form>
        ) : regenerating ? (
          <div className="space-y-2 py-6" aria-busy="true">
            <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
            <div className="h-3 w-full animate-pulse rounded bg-muted" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
            <p className="pt-2 text-xs text-muted-foreground">Content Agent is writing a new version…</p>
          </div>
        ) : (
          <ContentPreview item={item} />
        )}
      </div>

      {!editing && (
        <div className="mt-auto flex flex-col gap-3 border-t bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5 text-primary" />
            {item.status === "pending_approval"
              ? "Waiting in the Approval Center"
              : item.status === "draft"
                ? "Drafts are never published automatically"
                : "Approved by you"}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                dispatch({ type: "content/update", contentId: item.id, patch: {} });
                toast.success("Saved as draft");
              }}
              disabled={item.status === "draft" || regenerating}
            >
              <Save /> Save draft
            </Button>
            <Button size="sm" onClick={requestApproval} disabled={item.status !== "draft" || regenerating}>
              <Send /> Request approval
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
