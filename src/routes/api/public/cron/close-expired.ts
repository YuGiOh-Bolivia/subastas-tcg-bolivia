import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

export const Route = createFileRoute("/api/public/cron/close-expired")({
  server: {
    handlers: {
      POST: async () => {
        const url = process.env.SUPABASE_URL!;
        const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
        const supabase = createClient(url, key, {
          auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
        });
        const { data, error } = await supabase.rpc("close_expired");
        if (error) return Response.json({ error: error.message }, { status: 500 });
        return Response.json({ closed: data ?? 0 });
      },
      GET: async () => Response.json({ ok: true }),
    },
  },
});