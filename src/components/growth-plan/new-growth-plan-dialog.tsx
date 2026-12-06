import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "@tanstack/react-router";
import { Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAppStore, useWorkspace } from "@/store/app-store";
import { useCreateGoal } from "@/services/use-create-goal";
import { useStartWorkflow } from "@/hooks/use-workflow";
import { focusAreaOptions, growthPlanSchema, timeframeOptions, type GrowthPlanForm } from "./growth-plan-schema";

const goalTemplates = [
  "Increase weekday dinner reservations by 25%",
  "Rank in the top 3 on Google Maps for my cuisine",
  "Grow Instagram followers to 5,000",
  "Get recommended by AI assistants for local searches",
];

const defaults: GrowthPlanForm = { goal: "", focusAreas: [], timeframe: "90 days", monthlyBudget: "", notes: "" };

export function NewGrowthPlanDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { dispatch } = useAppStore();
  const workspace = useWorkspace();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const form = useForm<GrowthPlanForm>({ resolver: zodResolver(growthPlanSchema), defaultValues: defaults });
  const createGoalMutation = useCreateGoal(workspace?.id ?? "");
  const startWorkflowMutation = useStartWorkflow();

  if (!workspace) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>No business selected</DialogTitle>
            <DialogDescription>
              Please select or create a business first to create a growth plan.
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    );
  }

  async function onSubmit(values: GrowthPlanForm) {
    if (!workspace) {
      toast.error("No business selected", {
        description: "Please select or create a business first to create a growth plan.",
      });
      return;
    }

    setSubmitting(true);
    try {
      // Create goal via API
      const goal = await createGoalMutation.mutateAsync({
        goal: values.goal,
        focus_areas: values.focusAreas.map((id) => focusAreaOptions.find((o) => o.id === id)?.label ?? id),
        timeframe: values.timeframe as "30 days" | "60 days" | "90 days" | "6 months",
        monthly_budget: values.monthlyBudget ? Number(values.monthlyBudget) : null,
        currency: "USD",
        notes: values.notes,
      });

      // Start workflow execution with the created goal and business IDs
      const execution = await startWorkflowMutation.mutateAsync({
        businessId: workspace.id,
        goalId: goal.id,
      });

      // Also update local state for UI consistency
      dispatch({
        type: "growthPlan/create",
        plan: {
          goal: values.goal,
          focusAreas: values.focusAreas.map((id) => focusAreaOptions.find((o) => o.id === id)?.label ?? id),
          timeframe: values.timeframe,
          monthlyBudget: values.monthlyBudget ? Number(values.monthlyBudget) : null,
          notes: values.notes,
        },
      });

      onOpenChange(false);
      form.reset(defaults);
      toast.success("Growth plan queued for Orchestrator", {
        description: `Execution ${execution.id.slice(0, 8)} started. Live agent updates will appear shortly.`,
      });

      // Navigate to agents page to see all 8 agents and live progress
      navigate({ to: "/agents" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to create growth plan";
      toast.error("Could not create growth plan", { description: message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!submitting) onOpenChange(o);
      }}
    >
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-md bg-primary-soft text-primary">
              <Sparkles className="size-4" />
            </span>
            New growth plan
          </DialogTitle>
          <DialogDescription>
            Set a business goal for {workspace.name}. The Orchestrator will break it into tasks for your AI team.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <FormField
              control={form.control}
              name="goal"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Growth goal</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Increase weekday dinner reservations by 25%" {...field} />
                  </FormControl>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {goalTemplates.map((t) => (
                      <button
                        type="button"
                        key={t}
                        onClick={() => form.setValue("goal", t, { shouldValidate: true })}
                        className="rounded-full border bg-muted/50 px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="focusAreas"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Focus areas</FormLabel>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {focusAreaOptions.map((opt) => {
                      const checked = field.value.includes(opt.id);
                      return (
                        <label
                          key={opt.id}
                          className="flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2 text-sm transition-colors has-[[data-state=checked]]:border-primary/50 has-[[data-state=checked]]:bg-primary-soft"
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(c) =>
                              field.onChange(c ? [...field.value, opt.id] : field.value.filter((v) => v !== opt.id))
                            }
                          />
                          {opt.label}
                        </label>
                      );
                    })}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="timeframe"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Timeframe</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Choose" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {timeframeOptions.map((t) => (
                          <SelectItem key={t} value={t}>
                            {t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="monthlyBudget"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Monthly ad budget (USD)</FormLabel>
                    <FormControl>
                      <Input inputMode="numeric" placeholder="Optional" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Context for your AI team</FormLabel>
                  <FormControl>
                    <Textarea rows={3} placeholder="Anything they should know — signature dishes, constraints, upcoming events…" {...field} />
                  </FormControl>
                  <FormDescription>Optional · up to 500 characters</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex items-start gap-2.5 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
              Agents will research and prepare work, but every post, campaign or listing change waits in the Approval Center for you.
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="animate-spin" /> : <Sparkles />}
                {submitting ? "Sending to Orchestrator…" : "Create growth plan"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
