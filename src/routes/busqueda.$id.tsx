import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Countdown } from "@/components/Countdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { bs } from "@/lib/format";
import { toast } from "sonner";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { errorMessage } from "./subasta.$id";

export const Route = createFileRoute("/busqueda/$id")({
  component: BusquedaDetail,
});

function BusquedaDetail() {
  const { id } = Route.useParams();
  const { user, profile } = useAuth();
  const qc = useQueryClient();
  const [amount, setAmount] = useState("");

  const req = useQuery({
    queryKey: ["request", id],
    refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await supabase.from("search_requests").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const isOwner = !!user && req.data?.requester_id === user.id;
  const missingWhatsapp = !!user && !profile?.whatsapp;

  const myOffer = useQuery({
    queryKey: ["my-offer", id, user?.id],
    enabled: !!user && !isOwner,
    queryFn: async () => {
      const { data } = await supabase.from("search_offers").select("amount, created_at")
        .eq("request_id", id).eq("offerer_id", user!.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
      return data;
    },
  });

  const tx = useQuery({
    queryKey: ["tx-request", id, user?.id],
    enabled: !!user && !!req.data && new Date(req.data.ends_at).getTime() <= Date.now(),
    queryFn: async () => {
      const { data } = await supabase.from("transactions").select("*").eq("request_id", id).maybeSingle();
      return data;
    },
  });

  const placeOffer = useMutation({
    mutationFn: async () => {
      const val = parseFloat(amount);
      if (isNaN(val)) throw new Error("Monto inválido");
      if (!Number.isInteger(val) || val <= 0) throw new Error("must_be_integer");
      const { data, error } = await supabase.rpc("place_offer", { _request_id: id, _amount: val });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Oferta enviada");
      setAmount("");
      qc.invalidateQueries({ queryKey: ["request", id] });
      qc.invalidateQueries({ queryKey: ["my-offer", id, user?.id] });
    },
    onError: (e: any) => toast.error(errorMessage(e.message)),
  });

  const r = req.data;
  const endedTime = r ? new Date(r.ends_at).getTime() <= Date.now() : false;
  const dbActive = r?.status === "active";
  useEffect(() => {
    if (endedTime && dbActive) {
      supabase.rpc("close_request_if_expired", { _id: id }).then(() => {
        req.refetch();
        tx.refetch();
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endedTime, dbActive, id]);

  if (req.isLoading) return <div className="p-8 text-sm text-muted-foreground">Cargando…</div>;
  if (!r) return <div className="p-8 text-sm text-muted-foreground">No encontrada.</div>;

  const ended = endedTime;
  const isWinner = !!user && ended && r.lowest_offer_user_id === user.id;

  return (
    <main className="max-w-4xl mx-auto px-4 py-6 grid md:grid-cols-2 gap-6">
      <div className="border border-border rounded-md bg-card overflow-hidden">
        {r.image_url
          ? <img src={r.image_url} alt={r.card_name} className="w-full aspect-[3/4] object-cover" />
          : <div className="w-full aspect-[3/4] flex items-center justify-center text-muted-foreground">Sin imagen</div>}
      </div>
      <div className="space-y-4">
        <div>
          <div className="flex gap-2 mb-1">
            <Badge variant="outline">{r.city}</Badge>
            <Badge style={{ background: "oklch(0.78 0.16 65 / 0.15)", color: "oklch(0.78 0.16 65)" }}>Búsqueda inversa</Badge>
            {r.delivery_in_person && <Badge variant="outline">Persona</Badge>}
            {r.delivery_shipping && <Badge variant="outline">Envío</Badge>}
          </div>
          <h1 className="text-xl font-semibold">{r.card_name}</h1>
          {r.description && <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">{r.description}</p>}
        </div>

        <div className="grid grid-cols-2 border border-border rounded-md bg-card">
          <div className="p-3 border-r border-border">
            <div className="text-[10px] uppercase text-muted-foreground">Precio máximo</div>
            <div className="text-2xl font-semibold tabular">{bs(r.max_price)}</div>
          </div>
          <div className="p-3">
            <div className="text-[10px] uppercase text-muted-foreground">Mejor oferta</div>
            <div className="text-2xl font-semibold tabular text-primary">{r.lowest_offer ? bs(r.lowest_offer) : "—"}</div>
            <div className="text-xs text-muted-foreground">{r.offer_count} ofertas</div>
          </div>
        </div>

        <div className="border border-border rounded-md bg-card p-3 flex justify-between">
          <span className="text-sm text-muted-foreground">{ended ? "Estado" : "Cierra en"}</span>
          <span className="text-lg font-semibold tabular">
            {ended ? "Cerrada" : <Countdown endsAt={r.ends_at} onExpire={async () => {
              await supabase.rpc("close_request_if_expired", { _id: id });
              req.refetch();
              tx.refetch();
            }} />}
          </span>
        </div>

        {!ended && !isOwner && user && !missingWhatsapp && (
          <form onSubmit={(e) => { e.preventDefault(); placeOffer.mutate(); }} className="border border-border rounded-md bg-card p-3 space-y-2">
            <div className="text-sm font-medium">Ofrecer precio (menor gana)</div>
            <div className="flex gap-2">
              <Input
                type="number"
                step="1"
                min="1"
                pattern="\d+"
                max={r.lowest_offer ? Number(r.lowest_offer) - 1 : Number(r.max_price)}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={r.lowest_offer ? `< ${r.lowest_offer}` : `≤ ${r.max_price}`}
                required
              />
              <Button type="submit" disabled={placeOffer.isPending}>Ofertar</Button>
            </div>
            {myOffer.data && <div className="text-xs text-muted-foreground">Tu última oferta: <span className="tabular">{bs(myOffer.data.amount)}</span></div>}
          </form>
        )}

        {!ended && !isOwner && user && missingWhatsapp && (
          <div className="border border-border rounded-md bg-card p-3 text-sm text-muted-foreground">
            Debes completar tu WhatsApp en el perfil antes de ofertar.
          </div>
        )}

        {!ended && !user && (
          <div className="border border-border rounded-md bg-card p-3 text-sm text-muted-foreground">
            Inicia sesión para ofertar.
          </div>
        )}

        {ended && (
          <div className="border border-border rounded-md bg-card p-3">
            <div className="text-sm font-medium mb-2">Búsqueda cerrada</div>
            {tx.data && (isOwner || isWinner) ? (
              <WhatsAppButton
                txId={tx.data.id}
                cardName={r.card_name}
                finalPrice={Number(r.lowest_offer ?? r.max_price)}
                label={isOwner ? "Contactar al vendedor por WhatsApp" : "Contactar al comprador por WhatsApp"}
              />
            ) : (
              <div className="text-xs text-muted-foreground">
                {r.lowest_offer_user_id ? "Ganador definido." : "Sin ofertas."}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}