import { useQuery } from "@tanstack/react-query";
import { client } from "@/lib/supabase";

export function useGenerationUsage(
  userId: string | undefined,
  refreshOnMount = false,
) {
  return useQuery({
    queryKey: ["settings-generation-usage", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await client().rpc("my_generation_usage");
      if (error) throw error;
      return Number(data);
    },
    refetchOnMount: refreshOnMount ? "always" : undefined,
  });
}
