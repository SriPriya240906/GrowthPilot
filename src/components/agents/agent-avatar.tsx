import { cn } from "@/lib/utils";
import type { AgentId } from "@/lib/types";
import { agentIcons } from "./agent-meta";

const sizes = {
  sm: "size-7 rounded-md [&_svg]:size-3.5",
  md: "size-9 rounded-lg [&_svg]:size-4",
  lg: "size-12 rounded-xl [&_svg]:size-5",
};

export function AgentAvatar({
  agentId,
  size = "md",
  className,
}: {
  agentId: AgentId | "user";
  size?: keyof typeof sizes;
  className?: string;
}) {
  const Icon = agentIcons[agentId];
  const tone =
    agentId === "orchestrator"
      ? "bg-sidebar text-sidebar-primary"
      : agentId === "user"
        ? "bg-secondary text-secondary-foreground"
        : "bg-primary-soft text-primary";
  return (
    <div className={cn("grid shrink-0 place-items-center", sizes[size], tone, className)}>
      <Icon />
    </div>
  );
}
