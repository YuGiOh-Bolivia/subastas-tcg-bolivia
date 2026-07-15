import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { bs } from "@/lib/format";
import { toast } from "sonner";

type Tx = {
  id: string;
  card_name: string;
  final_price: number | string;
  seller_id: string;
  buyer_id: string;
  status?: string | null;
  delivered_at?: string | null;
  completed_at: string;
};

export function TransactionDetailsDialog({ tx }: { tx: Tx }) {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const isSeller = user?.id === tx.seller_id;

  const details = useQuery({
    queryKey: ["tx-details", tx.id],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_transaction_details" as any, { _tx_id: tx.id });
      if (error) throw error;
      return Array.isArray(data) ? data[0] : data;
    },
  });

  const markDelivered = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("transactions")
        .update({ status: "delivered", delivered_at: new Date().toISOString(), delivered_by: user!.id } as any)
        .eq("id", tx.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Marcada como entregada");
      qc.invalidateQueries({ queryKey: ["mine"] });
      setOpen(false);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const d: any = details.data;
  const wa = String(d?.counterpart_whatsapp ?? "").replace(/\D/g, "");
  const delivered = tx.status === "delivered";
  const msg = encodeURIComponent(
    `Hola ${d?.counterpart_username ?? ""}, sobre "${tx.card_name}" (Bs ${Math.round(Number(tx.final_price))}) — TCG.BO`,
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="w-full">Ver detalles</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 flex-wrap">
            <span className="truncate">{tx.card_name}</span>
            {delivered ? (
              <Badge className="bg-green-600 hover:bg-green-600">Entregada</Badge>
            ) : (
              <Badge variant="secondary">Pendiente</Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            {isSeller ? "Vendiste" : "Compraste"} · {bs(tx.final_price)} ·{" "}
            {new Date(tx.completed_at).toLocaleString()}
          </DialogDescription>
        </DialogHeader>
        {details.isLoading ? (
          <div className="text-sm text-muted-foreground">Cargando contacto…</div>
        ) : d ? (
          <div className="text-sm space-y-1 rounded-md border border-border p-3 bg-card">
            <div><span className="text-muted-foreground text-xs">Nombre:</span> {d.counterpart_full_name ?? "—"}</div>
            <div><span className="text-muted-foreground text-xs">Usuario:</span> @{d.counterpart_username ?? "—"}</div>
            <div><span className="text-muted-foreground text-xs">WhatsApp:</span> {d.counterpart_whatsapp ?? "—"}</div>
            {wa && (
              <a href={`https://wa.me/${wa}?text=${msg}`} target="_blank" rel="noreferrer" className="inline-block pt-1">
                <Button size="sm" variant="outline">Abrir WhatsApp</Button>
              </a>
            )}
          </div>
        ) : (
          <div className="text-sm text-destructive">No se pudo cargar el contacto.</div>
        )}
        {delivered && d?.counterpart_full_name && (
          <div className="text-xs text-muted-foreground">
            Entregada el {tx.delivered_at ? new Date(tx.delivered_at).toLocaleString() : "—"}.
          </div>
        )}
        <DialogFooter className="flex-col sm:flex-row gap-2 sm:gap-2">
          <Button
            className="bg-green-600 hover:bg-green-700 w-full sm:w-auto"
            disabled={markDelivered.isPending || delivered}
            onClick={() => markDelivered.mutate()}
          >
            {delivered ? "Ya entregada" : "Marcar como entregada"}
          </Button>
          <Button
            variant="destructive"
            className="w-full sm:w-auto"
            onClick={() => {
              setOpen(false);
              navigate({ to: "/reportes", search: { tx: tx.id } });
            }}
          >
            Reportar incumplimiento
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}