import { useQuery } from "@tanstack/react-query";
import { client } from "@/lib/supabase";
export type ProfileRecord = { full_name: string; avatar_id: string | null };
export const profileKey = (id: string) => ["user-profile", id] as const;
export function useUserProfile(id: string) {
  return useQuery({
    queryKey: profileKey(id),
    enabled: !!id,
    queryFn: async ({ signal }): Promise<ProfileRecord> => {
      const { data, error } = await client()
        .from("profiles")
        .select("full_name,avatar_id")
        .eq("id", id)
        .abortSignal(signal)
        .single();
      if (error) throw error;
      return data as ProfileRecord;
    },
  });
}
