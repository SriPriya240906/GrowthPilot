import { useAuth } from "@clerk/tanstack-react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { businessApi, type BusinessGoalCreate } from "./business-api";

export function useCreateGoal(businessId: string) {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (data: BusinessGoalCreate) => {
      const token = await getToken();
      if (!token) {
        throw new Error("Unable to obtain your authentication token.");
      }
      return businessApi.createGoal(token, businessId, data);
    },
    onSuccess: () => {
      // Invalidate goals query for this business
      queryClient.invalidateQueries({ queryKey: ["goals", businessId] });
    },
  });

  return mutation;
}
