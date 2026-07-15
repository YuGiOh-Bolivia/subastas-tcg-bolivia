import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Countdown } from "@/components/Countdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TransactionDetailsDialog } from "@/components/TransactionDetailsDialog";
import { bs } from "@/lib/format";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/mis-subastas")({
  component: MisSubastas,
});

function MisSubastas() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const mine = useQuery({
    queryKey: ["mine", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const [a, r, tx, hidden] = await Promise.all([
        supabase.from("auctions").select("*").eq("seller_id", user!.id).order("created_at", { ascending: false }),
        supabase.from("search_requests").select("*").eq("requester_id", user!.id).order("created_at", { ascending: false }),
        supabase.from("transactions").select("*").or(`seller_id.eq.${user!.id},buyer_id.eq.${user!.id}`).order("completed_at", { ascending: false }),
        supabase.from("user_hidden_transactions").select("transaction_id").eq("user_id", user!.id),
      ]);
      const hiddenIds = new Set((hidden.data ?? []).map((h: any) => h.transaction_id));
      return {
        auctions: a.data ?? [],
        requests: r.data ?? [],
        transactions: (tx.data ?? []).filter((t: any) => !hiddenIds.has(t.id)),
      };
    },
  });

  const hideTx = useMutation({
    mutationFn: async (txId: string) => {
      const { error } = await supabase
        .from("user_hidden_transactions")
        .insert({ user_id: user!.id, transaction_id: txId });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Transacción oculta");
      qc.invalidateQueries({ queryKey: ["mine", user?.id] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const d = mine.data;
  return (
    <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <section>
        <h2 className="text-sm font-semibold uppercase text-muted-foreground mb-2">Mis subastas</h2>
        <div className="grid gap-2">
          {d?.auctions.map((a) => {
            const closed = a.status !== "active" || new Date(a.ends_at).getTime() <= Date.now();
            return (
            <Link key={a.id} to="/subasta/$id" params={{ id: a.id }} className="border border-border rounded-md bg-card p-3 flex items-center justify-between hover:border-primary/60">
              <div>
                <div className="text-sm font-medium">{a.card_name}</div>
                <div className="text-xs text-muted-foreground flex gap-2 mt-1">
                  <Badge variant="outline">{closed ? "Cerrada" : "Activa"}</Badge>
                  <span>{a.bid_count} pujas</span>
                </div>
              </div>
              <div className="text-right">
                <div className="tabular text-primary">{bs(a.current_price)}</div>
                <div className="text-xs tabular text-muted-foreground">
                  {closed ? new Date(a.ends_at).toLocaleDateString() : <Countdown endsAt={a.ends_at} />}
                </div>
              </div>
            </Link>
            );
          })}
          {d && d.auctions.length === 0 && <div className="text-sm text-muted-foreground">Sin subastas.</div>}
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold uppercase text-muted-foreground mb-2">Mis búsquedas</h2>
        <div className="grid gap-2">
          {d?.requests.map((r) => {
            const closed = r.status !== "active" || new Date(r.ends_at).getTime() <= Date.now();
            return (
            <Link key={r.id} to="/busqueda/$id" params={{ id: r.id }} className="border border-border rounded-md bg-card p-3 flex items-center justify-between hover:border-primary/60">
              <div>
                <div className="text-sm font-medium">{r.card_name}</div>
                <div className="text-xs text-muted-foreground flex gap-2 mt-1">
                  <Badge variant="outline">{closed ? "Cerrada" : "Activa"}</Badge>
                  <span>{r.offer_count} ofertas</span>
                </div>
              </div>
              <div className="text-right">
                <div className="tabular text-primary">{r.lowest_offer ? bs(r.lowest_offer) : bs(r.max_price)}</div>
                <div className="text-xs tabular text-muted-foreground">
                  {closed ? new Date(r.ends_at).toLocaleDateString() : <Countdown endsAt={r.ends_at} />}
                </div>
              </div>
            </Link>
            );
          })}
          {d && d.requests.length === 0 && <div className="text-sm text-muted-foreground">Sin búsquedas.</div>}
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold uppercase text-muted-foreground mb-2">Transacciones</h2>
        <div className="border border-border rounded-md bg-card divide-y divide-border">
          {d?.transactions.map((t) => (
            <div key={t.id} className="p-3 text-sm flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
              <div className="flex items-start justify-between gap-2 sm:flex-1 sm:min-w-0">
                <div className="min-w-0">
                  <div className="font-medium truncate">{t.card_name}</div>
                  <div className="text-xs text-muted-foreground">
                    {t.seller_id === user?.id ? "Vendiste" : "Compraste"} · {new Date(t.completed_at).toLocaleString()}
                  </div>
                  {t.status === "delivered" && (
                    <Badge className="mt-1 bg-green-600 hover:bg-green-600">Entregada</Badge>
                  )}
                  <div className="tabular text-primary mt-1 sm:hidden">{bs(t.final_price)}</div>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Ocultar"
                  onClick={() => hideTx.mutate(t.id)}
                  disabled={hideTx.isPending}
                  className="shrink-0"
                >
                  ✕
                </Button>
              </div>
              <div className="hidden sm:block tabular text-primary">{bs(t.final_price)}</div>
              <div className="w-full sm:w-40">
                <TransactionDetailsDialog tx={t as any} />
              </div>
            </div>
          ))}
          {d && d.transactions.length === 0 && <div className="p-3 text-sm text-muted-foreground">Sin transacciones.</div>}
        </div>
      </section>
    </main>
  );
}