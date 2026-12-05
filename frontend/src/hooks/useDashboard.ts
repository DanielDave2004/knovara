import { useQuery } from "@tanstack/react-query";
import { client } from "@/lib/supabase";
import type { Quiz } from "@/pages/quizzes";

export function useDashboard(userId: string | undefined) {
  const quizzes = useQuery({
    queryKey: ["dashboard", "quizzes", userId],
    enabled: !!userId,
    queryFn: async ({ signal }) => {
      const { data, count, error } = await client()
        .from("quizzes")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false })
        .limit(5)
        .abortSignal(signal);
      if (error) throw error;
      return { recent: (data ?? []) as Quiz[], count };
    },
  });
  const attempts = useQuery({
    queryKey: ["dashboard", "attempts", userId],
    enabled: !!userId,
    queryFn: async ({ signal }) => {
      const { data, count, error } = await client()
        .from("quiz_attempts")
        .select("score", { count: "exact" })
        .not("completed_at", "is", null)
        .order("started_at", { ascending: false })
        .limit(100)
        .abortSignal(signal);
      if (error) throw error;
      return {
        count,
        average: data?.length
          ? `${Math.round(data.reduce((sum, r) => sum + (r.score ?? 0), 0) / data.length)}%`
          : "—",
      };
    },
  });
  return { quizzes, attempts };
}
