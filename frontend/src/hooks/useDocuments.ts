import { useQuery } from "@tanstack/react-query";
import { client } from "@/lib/supabase";
import type { LibraryDocument } from "@/lib/documents";

export const documentsKey = (userId: string | undefined) =>
  ["documents", userId] as const;
export function useDocuments(
  userId: string | undefined,
  {
    enabled = true,
    pollPending = false,
  }: { enabled?: boolean; pollPending?: boolean } = {},
) {
  return useQuery({
    queryKey: documentsKey(userId),
    enabled: enabled && !!userId,
    queryFn: async ({ signal }) => {
      const { data, error } = await client()
        .from("documents")
        .select("*")
        .order("created_at", { ascending: false })
        .abortSignal(signal);
      if (error) throw error;
      return (data ?? []) as LibraryDocument[];
    },
    refetchInterval: pollPending
      ? (q) =>
          q.state.data?.some((d) => d.preview_status === "pending")
            ? 5000
            : false
      : undefined,
  });
}
