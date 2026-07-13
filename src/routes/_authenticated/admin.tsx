import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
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
      const { data, error } = await supabase.rpc("admin_list_reports" as any);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
  const resolve = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("reports").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Reporte actualizado");
      qc.invalidateQueries({ queryKey: ["admin-reports"] });
    },
    onError: (e: any) => toast.error(e.message),
  });
  const topicLabel = (t: string) => ({
    bug: "Bug",
    suggestion: "Sugerencia",
    suspicious_auction: "Subasta sospechosa",
    other: "Otro",
  }[t] ?? t);
  const statusBadge = (s: string) => {
    if (s === "resolved") return <Badge className="bg-green-600 hover:bg-green-600">Resuelto</Badge>;
    if (s === "dismissed") return <Badge variant="secondary">Descartado</Badge>;
    return <Badge className="bg-yellow-500 hover:bg-yellow-500 text-black">Pendiente</Badge>;
  };
  return (
    <div className="space-y-3">
      {q.data?.map((r) => {
        const wa = (r.reporter_whatsapp || "").replace(/\D/g, "");
        const msg = encodeURIComponent(`Hola ${r.reporter_username ?? ""}, sobre tu reporte en TCG.BO`);
        return (
          <div key={r.id} className="border border-border rounded-md bg-card p-3 space-y-2">
            <div className="flex justify-between items-start gap-2 flex-wrap">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  {statusBadge(r.status)}
                  <Badge variant="outline">{topicLabel(r.topic ?? "other")}</Badge>
                  <span className="text-xs text-muted-foreground tabular">#{r.id.slice(0, 8)}</span>
                </div>
                <div className="text-sm font-medium">{r.reporter_full_name ?? r.reporter_username ?? "—"}</div>
                <div className="text-xs text-muted-foreground">
                  {r.reporter_email ?? "sin correo"} · {r.reporter_city ?? "—"} · WA {r.reporter_whatsapp ?? "—"}
                </div>
              </div>
              <div className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</div>
            </div>
            <div className="text-sm whitespace-pre-wrap">{r.reason}</div>
            <div className="flex gap-2 flex-wrap">
              {wa && (
                <a href={`https://wa.me/${wa}?text=${msg}`} target="_blank" rel="noreferrer">
                  <Button size="sm" variant="outline">WhatsApp</Button>
                </a>
              )}
              {r.auction_id && (
                <Link to="/subasta/$id" params={{ id: r.auction_id }}>
                  <Button size="sm" variant="outline">Ir a la subasta reportada</Button>
                </Link>
              )}
              {r.status !== "resolved" ? (
                <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => resolve.mutate({ id: r.id, status: "resolved" })}>
                  Marcar resuelto
                </Button>
              ) : (
                <Button size="sm" variant="ghost" onClick={() => resolve.mutate({ id: r.id, status: "open" })}>
                  Reabrir
                </Button>
              )}
            </div>
          </div>
        );
      })}
      {q.data?.length === 0 && <div className="p-4 text-sm text-muted-foreground border border-border rounded-md bg-card">Sin reportes.</div>}
    </div>
  );
}

function UsersTab() {
  const [search, setSearch] = useState("");
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-users", search],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_list_users" as any, { _search: search || null });
      if (error) throw error;
      return ((data ?? []) as any[]).map((u) => ({ ...u, roles: u.roles ?? [] }));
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
              <div className="text-xs text-muted-foreground tabular">{u.email ?? "sin correo"}</div>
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