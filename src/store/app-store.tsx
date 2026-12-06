import { createContext, useCallback, useContext, useMemo, useReducer, type ReactNode } from "react";

import { createId } from "@/lib/format";
import { appReducer, initialState, type Action, type AppState, type Meta } from "./reducer";

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type ActionInput = DistributiveOmit<Action, "meta">;

interface AppStore {
  state: AppState;
  dispatch: (action: ActionInput) => void;
}

const AppStoreContext = createContext<AppStore | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [state, rawDispatch] = useReducer(appReducer, initialState);

  const dispatch = useCallback((action: ActionInput) => {
    const meta: Meta = { id: createId("x").slice(2), at: new Date().toISOString() };
    rawDispatch({ ...action, meta } as Action);
  }, []);

  const value = useMemo(() => ({ state, dispatch }), [state, dispatch]);
  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppStore() {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error("useAppStore must be used within AppStoreProvider");
  return ctx;
}

export function useWorkspace() {
  const { state } = useAppStore();
  if (!state.workspaceId) {
    return null;
  }
  return state.workspaces.find((w) => w.id === state.workspaceId) ?? null;
}

export function usePendingApprovals() {
  const { state } = useAppStore();
  return state.approvals.filter((a) => a.status === "pending");
}
