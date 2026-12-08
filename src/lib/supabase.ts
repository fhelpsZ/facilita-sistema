import { createClient } from "@supabase/supabase-js";
// Scaffold only: demo UI never silently sends local records to a remote database.
const env = import.meta.env;
export const supabaseConfigured = Boolean(
  env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY,
);
export const supabase = supabaseConfigured
  ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
export async function requireSession() {
  if (!supabase) throw new Error("Supabase ainda não configurado");
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("Autenticação necessária");
  return data.user;
}
