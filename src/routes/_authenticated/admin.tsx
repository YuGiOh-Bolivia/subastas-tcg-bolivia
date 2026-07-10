import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { bs } from "@/lib/format";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin")({
  component: AdminPanel,
});

function AdminPanel() {
  const { isAdmin, loading } = useAuth();
  const [tab, setTab] = useState<"tx" | "reports" | "users">("tx");

  if (loading) return <div className="p-8 text-sm text-muted-foreground">Cargando…</div>;
  if (!isAdmin) return <div className="p-8 text-sm text-destructive">Acceso denegado.</div>;

  return (
    <main className="max-w-6xl mx-auto px-4 py-6">
      <div className="flex gap-2 mb-4">
        {(["tx", "reports", "users"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-3 py-1.5 text-sm rounded border border-border ${tab === t ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground"}`}>
            {t === "tx" ? "Transacciones" : t === "reports" ? "Reportes" : "Usuarios"}
          </button>
        ))}
      </div>
      {tab === "tx" && <TransactionsTab />}
      {tab === "reports" && <ReportsTab />}
      {tab === "users" && <UsersTab />}
    </main>
  );
}

function TransactionsTab() {
  const q = useQuery({
    queryKey: ["admin-tx"],
    queryFn: async () => {
      const { data, error } = await supabase.from("transactions").select("*").order("completed_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data;
    },
  });
  return (
    <div className="border border-border rounded-md bg-card divide-y divide-border">
      {q.data?.map((t) => (
        <div key={t.id} className="p-3 flex justify-between text-sm">
          <div>
            <div className="font-medium">{t.card_name}</div>
            <div className="text-xs text-muted-foreground tabular">
              {t.seller_id.slice(0, 8)} → {t.buyer_id.slice(0, 8)} · {new Date(t.completed_at).toLocaleString()}
            </div>
          </div>
          <div className="tabular text-primary">{bs(t.final_price)}</div>
        </div>
      ))}
      {q.data?.length === 0 && <div className="p-4 text-sm text-muted-foreground">Sin transacciones.</div>}
    </div>
  );
}

function ReportsTab() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-reports"],
    queryFn: async () => {
      const { data, error } = await supabase.from("reports").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const resolve = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("reports").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-reports"] }),
  });
  return (
    <div className="border border-border rounded-md bg-card divide-y divide-border">
      {q.data?.map((r) => (
        <div key={r.id} className="p-3 space-y-1">
          <div className="flex justify-between text-sm">
            <div>
              <Badge variant="outline">{r.status}</Badge>
              <span className="ml-2 text-muted-foreground text-xs tabular">
                Reporter {r.reporter_id.slice(0, 8)} · Reported {r.reported_user_id?.slice(0, 8) ?? "—"}
              </span>
            </div>
            <div className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</div>
          </div>
          <div className="text-sm">{r.reason}</div>
          {r.status === "open" && (
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => resolve.mutate({ id: r.id, status: "resolved" })}>Resolver</Button>
              <Button size="sm" variant="ghost" onClick={() => resolve.mutate({ id: r.id, status: "dismissed" })}>Descartar</Button>
            </div>
          )}
        </div>
      ))}
      {q.data?.length === 0 && <div className="p-4 text-sm text-muted-foreground">Sin reportes.</div>}
    </div>
  );
}

function UsersTab() {
  const [search, setSearch] = useState("");
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-users", search],
    queryFn: async () => {
      let query = supabase.from("profiles").select("id, username, full_name, whatsapp, city, banned, rating_avg, rating_count").order("created_at", { ascending: false }).limit(100);
      if (search) query = query.ilike("username", `%${search}%`);
      const { data, error } = await query;
      if (error) throw error;
      const ids = (data ?? []).map((u) => u.id);
      const { data: roles } = ids.length
        ? await supabase.from("user_roles").select("user_id, role").in("user_id", ids)
        : { data: [] as { user_id: string; role: string }[] };
      const byUser: Record<string, string[]> = {};
      (roles ?? []).forEach((r) => {
        byUser[r.user_id] = [...(byUser[r.user_id] ?? []), r.role];
      });
      return (data ?? []).map((u) => ({ ...u, roles: byUser[u.id] ?? [] }));
    },
  });
  const ban = useMutation({
    mutationFn: async ({ id, banned }: { id: string; banned: boolean }) => {
      const { error } = await supabase.from("profiles").update({ banned }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Actualizado");
      qc.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (e: any) => toast.error(e.message),
  });
  const setRole = useMutation({
    mutationFn: async ({ id, role }: { id: string; role: "admin" | "supervisor" | "user" }) => {
      // Remove admin/supervisor roles (keep 'user' baseline), then add new one if not 'user'
      await supabase.from("user_roles").delete().eq("user_id", id).in("role", ["admin", "supervisor"] as any);
      if (role !== "user") {
        const { error } = await supabase.from("user_roles").insert({ user_id: id, role: role as any });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success("Rol actualizado");
      qc.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (e: any) => toast.error(e.message),
  });
  return (
    <div className="space-y-3">
      <Input placeholder="Buscar por username…" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="border border-border rounded-md bg-card divide-y divide-border">
        {q.data?.map((u) => (
          <div key={u.id} className="p-3 flex justify-between items-center gap-3 text-sm flex-wrap">
            <div>
              <div className="font-medium">{u.username ?? <span className="text-muted-foreground">sin username</span>} {u.banned && <Badge className="ml-1" variant="destructive">Baneado</Badge>}</div>
              <div className="text-xs text-muted-foreground tabular">{u.full_name ?? "—"} · {u.city ?? "—"} · WA {u.whatsapp ?? "—"} · ★ {u.rating_avg} ({u.rating_count})</div>
            </div>
            <div className="flex items-center gap-2">
              <Select
                value={u.roles.includes("admin") ? "admin" : u.roles.includes("supervisor") ? "supervisor" : "user"}
                onValueChange={(v) => setRole.mutate({ id: u.id, role: v as any })}
              >
                <SelectTrigger className="h-8 w-[140px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">Usuario</SelectItem>
                  <SelectItem value="supervisor">Supervisor</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
              <Button size="sm" variant={u.banned ? "outline" : "destructive"} onClick={() => ban.mutate({ id: u.id, banned: !u.banned })}>
                {u.banned ? "Desbanear" : "Banear"}
              </Button>
            </div>
          </div>
        ))}
        {q.data?.length === 0 && <div className="p-4 text-sm text-muted-foreground">Sin usuarios.</div>}
      </div>
    </div>
  );
}