import { useAuth } from "@clerk/tanstack-react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { businessApi, type BusinessCreate } from "./business-api";

export function useCreateBusiness() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (data: BusinessCreate) => {
      const token = await getToken();
      if (!token) {
        throw new Error("Unable to obtain your authentication token.");
      }
      return businessApi.create(token, data);
    },
    onSuccess: () => {
      // Invalidate businesses query to trigger a refetch
      queryClient.invalidateQueries({ queryKey: ["businesses"] });
    },
  });

  return mutation;
}
