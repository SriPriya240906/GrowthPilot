import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

import { NewGrowthPlanDialog } from "./new-growth-plan-dialog";

const Ctx = createContext<{ openDialog: () => void } | null>(null);

export function GrowthPlanDialogProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const value = useMemo(() => ({ openDialog: () => setOpen(true) }), []);
  return (
    <Ctx.Provider value={value}>
      {children}
      <NewGrowthPlanDialog open={open} onOpenChange={setOpen} />
    </Ctx.Provider>
  );
}

export function useGrowthPlanDialog() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useGrowthPlanDialog must be used within GrowthPlanDialogProvider");
  return ctx;
}
