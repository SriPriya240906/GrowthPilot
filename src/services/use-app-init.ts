import { useEffect, useRef } from "react";
import { useAppStore } from "@/store/app-store";
import { useBusinesses } from "./use-businesses";

/**
 * Initializes the app by loading real businesses and syncing them to the store.
 * Call this once from __root to populate the workspace list.
 * 
 * Uses a ref to track initialization to prevent double-initialization during SSR + hydration.
 */
export function useAppInit() {
  const { dispatch, state } = useAppStore();
  const { data: workspaces, isLoading, error } = useBusinesses();
  const initializedRef = useRef(false);

  useEffect(() => {
    // Skip if already initialized to prevent double-initialization during SSR/hydration
    if (initializedRef.current) {
      console.debug("[useAppInit] Already initialized, skipping");
      return;
    }

    if (workspaces && workspaces.length > 0) {
      console.debug("[useAppInit] Setting workspaces:", workspaces.length);
      dispatch({
        type: "workspace/set-list",
        workspaces,
      });
      initializedRef.current = true;
    }
  }, [workspaces, dispatch]);

  return { isLoading, error };
}
