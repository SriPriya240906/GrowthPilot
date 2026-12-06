import { useAuth } from "@clerk/tanstack-react-start";
import { useQuery } from "@tanstack/react-query";

import { businessApi } from "./business-api";
import { businessToWorkspace } from "./workspace-mapper";

export function useBusinesses() {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();

  const query = useQuery({
    queryKey: ["businesses", userId],
    enabled: isLoaded && Boolean(isSignedIn && userId),
    staleTime: 30_000,
    queryFn: async () => {
      const token = await getToken();

      if (!token) {
        throw new Error("Unable to obtain your authentication token.");
      }

      const businesses = await businessApi.list(token);

      return businesses.map(businessToWorkspace);
    },
  });

  return {
    ...query,
    isAuthLoaded: isLoaded,
    isAuthenticated: Boolean(isSignedIn && userId),
  };
}
