import { FlaskConical } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function SampleDataBadge({ label = "Sample data" }: { label?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="sample" className="cursor-help">
          <FlaskConical />
          {label}
        </Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-60">
        Illustrative data for a sample business. Not real results — connect integrations in Settings to see live data.
      </TooltipContent>
    </Tooltip>
  );
}
