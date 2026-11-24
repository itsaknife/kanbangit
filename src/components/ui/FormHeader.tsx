import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Tooltip } from "./Tooltip";

export function FormHeader({ context, title }: { context: ReactNode; title: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-2 text-sm">
      <Tooltip content={context}>
        <span className="min-w-0 max-w-[55%] truncate rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">
          {context}
        </span>
      </Tooltip>
      <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1 truncate">{title}</span>
    </span>
  );
}
