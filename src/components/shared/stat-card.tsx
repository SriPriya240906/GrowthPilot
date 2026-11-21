import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type StatCardProps = {
  label: string;
  value: ReactNode;
  icon?: LucideIcon;
  change?: number;
  hint?: ReactNode;
  to?: LinkProps["to"];
  tone?: "default" | "warning" | "primary";
};

export function StatCard({ label, value, icon: Icon, change, hint, to, tone = "default" }: StatCardProps) {
  const body = (
    <div className="flex h-full flex-col gap-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        {Icon && (
          <span
            className={cn(
              "grid size-7 place-items-center rounded-md [&_svg]:size-3.5",
              tone === "warning" ? "bg-warning-soft text-warning" : "bg-primary-soft text-primary",
            )}
          >
            <Icon />
          </span>
        )}
      </div>
      <div className="flex items-end justify-between gap-2">
        <span className="tabular text-2xl font-semibold tracking-tight text-foreground">{value}</span>
        {typeof change === "number" && (
          <span
            className={cn(
              "tabular inline-flex items-center gap-0.5 text-xs font-medium",
              change >= 0 ? "text-success" : "text-danger",
            )}
          >
            {change >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
            {Math.abs(change).toFixed(1)}%
          </span>
        )}
      </div>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="surface surface-interactive block focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
        {body}
      </Link>
    );
  }
  return <div className="surface">{body}</div>;
}
