import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
export const supabase =
  url &&
  key &&
  !url.includes("YOUR_PROJECT_REF") &&
  !key.includes("YOUR_PUBLISHABLE")
    ? createClient(url, key)
    : null;
export function client() {
  if (!supabase)
    throw new Error(
      "Supabase is not configured. Set the URL and publishable key in frontend/.env.local.",
    );
  return supabase;
}
