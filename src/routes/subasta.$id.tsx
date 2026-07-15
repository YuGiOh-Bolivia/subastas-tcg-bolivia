import { createFileRoute } from "@tanstack/react-router";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Countdown } from "@/components/Countdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { bs } from "@/lib/format";
import { toast } from "sonner";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { AuctionGallery } from "@/components/AuctionGallery";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

export const Route = createFileRoute("/subasta/$id")({
  component: SubastaDetail,
});

function SubastaDetail() {
  const { id } = Route.useParams();
  const { user, profile, isAdmin } = useAuth();
  const qc = useQueryClient();
  const [amount, setAmount] = useState("");

  const auction = useQuery({
    queryKey: ["auction", id],
    refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await supabase.from("auctions").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const isSeller = !!user && auction.data?.seller_id === user.id;
  const canSeeBids = isSeller;
  const missingWhatsapp = !!user && !profile?.whatsapp;

  const bids = useQuery({
    queryKey: ["bids", id],
    enabled: canSeeBids,
    refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bids").select("id, amount, created_at").eq("auction_id", id)
        .order("created_at", { ascending: false }).limit(20);
      if (error) throw error;
      return data;
    },
  });

  const tx = useQuery({
    queryKey: ["tx-auction", id, user?.id],
    enabled: !!user && !!auction.data && new Date(auction.data.ends_at).getTime() <= Date.now(),
    queryFn: async () => {
      const { data, error } = await supabase.from("transactions").select("*").eq("auction_id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const placeBid = useMutation({
    mutationFn: async (override?: number) => {
      const val = override ?? parseFloat(amount);
      if (isNaN(val)) throw new Error("Monto inválido");
      if (!Number.isInteger(val)) throw new Error("must_be_integer");
      const inc = Number(auction.data?.bid_increment ?? 5);
      const minNext = Math.floor(Number(auction.data?.current_price ?? 0)) + inc;
      if (val < minNext) throw new Error("bid_too_low");
      if ((val - Math.floor(Number(auction.data?.current_price ?? 0))) % inc !== 0) {
        throw new Error("bad_increment");
      }
      const { data, error } = await supabase.rpc("place_bid", { _auction_id: id, _amount: val });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Puja registrada");
      setAmount("");
      qc.invalidateQueries({ queryKey: ["auction", id] });
      qc.invalidateQueries({ queryKey: ["bids", id] });
    },
    onError: (e: any) => toast.error(errorMessage(e.message)),
  });

  const a = auction.data;

  // If time has passed but DB still marks it active, close it now.
  const endedTime = a ? new Date(a.ends_at).getTime() <= Date.now() : false;
  const dbActive = a?.status === "active";
  useEffect(() => {
    if (endedTime && dbActive) {
      supabase.rpc("close_auction_if_expired", { _id: id }).then(() => {
        auction.refetch();
        tx.refetch();
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endedTime, dbActive, id]);

  if (auction.isLoading) return <div className="p-8 text-sm text-muted-foreground">Cargando…</div>;
  if (!a) return <div className="p-8 text-sm text-muted-foreground">Subasta no encontrada.</div>;

  const ended = endedTime;
  const isWinner = !!user && ended && a.current_bidder_id === user.id;
  const inc = Number((a as any).bid_increment ?? 5);
  const minNext = Math.floor(Number(a.current_price)) + inc;
  const canReport = !!user && !isSeller;

  return (
    <main className="max-w-4xl mx-auto px-4 py-6 grid md:grid-cols-2 gap-6">
      <div className="border border-border rounded-md bg-card overflow-hidden">
        <AuctionGallery
          images={(a as any).images?.length ? (a as any).images : (a.image_url ? [a.image_url] : [])}
          purged={(a as any).images_purged ?? false}
          alt={a.card_name}
        />
      </div>
      <div className="space-y-4">
        <div>
          <div className="flex gap-2 mb-1">
            <Badge variant="outline">{a.city}</Badge>
            {a.delivery_in_person && <Badge variant="outline">Persona</Badge>}
            {a.delivery_shipping && <Badge variant="outline">Envío</Badge>}
            {a.anti_sniper && <Badge variant="outline">Anti-sniper</Badge>}
            {(a as any).tiered && (
              <Badge className="bg-amber-500 hover:bg-amber-500 text-black">Escalonada / condiciones</Badge>
            )}
          </div>
          <h1 className="text-xl font-semibold">{a.card_name}</h1>
          {a.description && <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">{a.description}</p>}
        </div>

        <div className="grid grid-cols-2 border border-border rounded-md bg-card">
          <div className="p-3 border-r border-border">
            <div className="text-[10px] uppercase text-muted-foreground">Puja actual</div>
            <div className="text-2xl font-semibold tabular text-primary">{bs(a.current_price)}</div>
            <div className="text-xs text-muted-foreground">{a.bid_count} pujas</div>
          </div>
          <div className="p-3">
            <div className="text-[10px] uppercase text-muted-foreground">{ended ? "Estado" : "Cierra en"}</div>
            <div className="text-2xl font-semibold tabular">
              {ended ? "Cerrada" : <Countdown endsAt={a.ends_at} onExpire={async () => {
                await supabase.rpc("close_auction_if_expired", { _id: id });
                auction.refetch();
                tx.refetch();
              }} />}
            </div>
          </div>
        </div>

        {!ended && !isSeller && user && !missingWhatsapp && (
          <form onSubmit={(e) => { e.preventDefault(); placeBid.mutate(undefined); }} className="border border-border rounded-md bg-card p-3 space-y-2">
            <div className="text-sm font-medium">Ingresar puja <span className="text-muted-foreground font-normal">(mínimo {bs(minNext)}, incrementos de {inc} Bs)</span></div>
            <div className="flex gap-2">
              <Input
                type="number"
                step={inc}
                min={minNext}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={`≥ ${minNext}`}
                required
              />
              <Button type="submit" disabled={placeBid.isPending}>Pujar</Button>
            </div>
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              disabled={placeBid.isPending}
              onClick={() => placeBid.mutate(minNext)}
            >
              Pujar +{inc} Bs ({bs(minNext)})
            </Button>
          </form>
        )}

        {!ended && !isSeller && user && missingWhatsapp && (
          <div className="border border-border rounded-md bg-card p-3 text-sm text-muted-foreground">
            Debes completar tu WhatsApp en el perfil antes de pujar.
          </div>
        )}

        {!ended && !user && (
          <div className="border border-border rounded-md bg-card p-3 text-sm text-muted-foreground">
            Inicia sesión para pujar.
          </div>
        )}

        {ended && (
          <div className="border border-border rounded-md bg-card p-3">
            <div className="text-sm font-medium mb-2">Subasta cerrada</div>
            {tx.data && (isSeller || isWinner) ? (
              <WhatsAppButton
                txId={tx.data.id}
                cardName={a.card_name}
                finalPrice={Number(a.current_price)}
                label={isSeller ? "Contactar al ganador por WhatsApp" : "Contactar al subastador por WhatsApp"}
              />
            ) : (
              <div className="text-xs text-muted-foreground">
                {a.current_bidder_id ? "Ganador definido." : "Sin pujas."}
              </div>
            )}
          </div>
        )}

        {canSeeBids && bids.data && (
          <div className="border border-border rounded-md bg-card">
            <div className="p-3 text-sm font-medium border-b border-border">Historial de pujas (privado)</div>
            <ul className="divide-y divide-border text-sm">
              {bids.data.length === 0 && <li className="p-3 text-muted-foreground">Sin pujas.</li>}
              {bids.data.map((b) => (
                <li key={b.id} className="p-2 flex justify-between tabular">
                  <span className="text-primary">{bs(b.amount)}</span>
                  <span className="text-muted-foreground text-xs">{new Date(b.created_at).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {canReport && (
          <ReportBox reportedUserId={a.seller_id} auctionId={a.id} />
        )}

        {isAdmin && (
          <AdminAuctionPanel
            auctionId={a.id}
            paused={(a as any).paused ?? false}
            imagePaths={(a as any).image_paths ?? []}
            imagesPurged={(a as any).images_purged ?? false}
          />
        )}
      </div>
    </main>
  );
}

function ReportBox({ reportedUserId, auctionId }: { reportedUserId: string; auctionId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const { user } = useAuth();
  const submit = async () => {
    if (!user) return;
    if (reason.trim().length < 10) return toast.error("Describe el motivo (mín. 10 caracteres)");
    setBusy(true);
    const { error } = await supabase.from("reports").insert({
      reporter_id: user.id,
      reported_user_id: reportedUserId,
      reason: reason.trim(),
      topic: "suspicious_auction",
      auction_id: auctionId,
    } as any);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Reporte enviado");
    setReason("");
    setOpen(false);
  };
  return (
    <div className="border border-border rounded-md bg-card p-3">
      {!open ? (
        <Button variant="outline" size="sm" onClick={() => setOpen(true)}>Reportar subasta</Button>
      ) : (
        <div className="space-y-2">
          <div className="text-sm font-medium">Reportar subasta</div>
          <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Describe el motivo…" maxLength={500} />
          <div className="flex gap-2">
            <Button size="sm" onClick={submit} disabled={busy}>Enviar</Button>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminAuctionPanel({
  auctionId,
  paused,
  imagePaths,
  imagesPurged,
}: {
  auctionId: string;
  paused: boolean;
  imagePaths: string[];
  imagesPurged: boolean;
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const contact = useQuery({
    queryKey: ["admin-seller", auctionId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_get_seller_contact" as any, { _auction_id: auctionId });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      return row as any;
    },
  });
  const bidsHistory = useQuery({
    queryKey: ["admin-bids", auctionId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_list_bids" as any, { _auction_id: auctionId });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
  const togglePause = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("auctions").update({ paused: !paused } as any).eq("id", auctionId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(paused ? "Subasta reanudada" : "Subasta pausada");
      qc.invalidateQueries({ queryKey: ["auction", auctionId] });
    },
    onError: (e: any) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async () => {
      if (imagePaths?.length) {
        await supabase.storage.from("card-images").remove(imagePaths);
      }
      const { error } = await supabase.from("auctions").delete().eq("id", auctionId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Subasta e imágenes eliminadas");
      navigate({ to: "/" });
    },
    onError: (e: any) => toast.error(e.message),
  });
  const purge = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("admin_purge_auction_images" as any, { _auction_id: auctionId });
      if (error) throw error;
      const paths = ((data ?? []) as any[]).map((r) => r.path).filter(Boolean);
      if (paths.length) await supabase.storage.from("card-images").remove(paths);
    },
    onSuccess: () => {
      toast.success("Imágenes purgadas del almacenamiento");
      qc.invalidateQueries({ queryKey: ["auction", auctionId] });
    },
    onError: (e: any) => toast.error(e.message),
  });
  const c = contact.data;
  const wa = String(c?.whatsapp ?? "").replace(/\D/g, "");
  return (
    <div className="border border-destructive/40 rounded-md bg-destructive/5 p-3 space-y-3">
      <div className="flex items-center gap-2">
        <Badge variant="destructive">Admin</Badge>
        <div className="text-sm font-medium">Panel de administrador</div>
        {paused && <Badge className="bg-yellow-500 hover:bg-yellow-500 text-black">Pausada</Badge>}
      </div>
      {contact.isLoading ? (
        <div className="text-xs text-muted-foreground">Cargando datos del vendedor…</div>
      ) : c ? (
        <div className="text-sm space-y-0.5">
          <div><span className="text-muted-foreground text-xs">Nombre real:</span> {c.full_name ?? "—"}</div>
          <div><span className="text-muted-foreground text-xs">Usuario:</span> {c.username ?? "—"}</div>
          <div><span className="text-muted-foreground text-xs">Correo:</span> {c.email ?? "—"}</div>
          <div><span className="text-muted-foreground text-xs">WhatsApp:</span> {c.whatsapp ?? "—"}</div>
          <div><span className="text-muted-foreground text-xs">Ciudad:</span> {c.city ?? "—"}</div>
          {wa && (
            <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="inline-block pt-1">
              <Button size="sm" variant="outline">Abrir WhatsApp</Button>
            </a>
          )}
        </div>
      ) : (
        <div className="text-xs text-muted-foreground">Sin datos.</div>
      )}
      <Collapsible>
        <CollapsibleTrigger asChild>
          <Button variant="outline" size="sm" className="w-full justify-between">
            <span>Historial de pujas ({bidsHistory.data?.length ?? "…"})</span>
            <span aria-hidden>▾</span>
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-2 border border-border rounded-md bg-card divide-y divide-border">
          {bidsHistory.isLoading && <div className="p-3 text-xs text-muted-foreground">Cargando…</div>}
          {bidsHistory.data?.length === 0 && <div className="p-3 text-xs text-muted-foreground">Sin pujas.</div>}
          {bidsHistory.data?.map((b) => {
            const bwa = String(b.bidder_whatsapp ?? "").replace(/\D/g, "");
            return (
              <div key={b.id} className="p-2 text-xs space-y-0.5">
                <div className="flex justify-between">
                  <span className="font-medium tabular text-primary">{bs(b.amount)}</span>
                  <span className="text-muted-foreground">{new Date(b.created_at).toLocaleString()}</span>
                </div>
                <div>
                  {b.bidder_full_name ?? b.bidder_username ?? "—"}
                  {b.bidder_username && b.bidder_full_name ? (
                    <span className="text-muted-foreground"> · @{b.bidder_username}</span>
                  ) : null}
                </div>
                <div className="text-muted-foreground">
                  WA {b.bidder_whatsapp ?? "—"}
                  {bwa && (
                    <a href={`https://wa.me/${bwa}`} target="_blank" rel="noreferrer" className="text-primary ml-2 underline">Abrir</a>
                  )}
                </div>
              </div>
            );
          })}
        </CollapsibleContent>
      </Collapsible>
      <div className="flex gap-2 flex-wrap pt-1 border-t border-border">
        <Button size="sm" variant="outline" disabled={togglePause.isPending} onClick={() => togglePause.mutate()}>
          {paused ? "Reanudar subasta" : "Pausar subasta"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={purge.isPending || imagesPurged}
          onClick={() => {
            if (confirm("Se eliminarán las imágenes del almacenamiento pero se conservarán los datos de la subasta. ¿Continuar?")) purge.mutate();
          }}
        >
          {imagesPurged ? "Imágenes ya archivadas" : "Purgar imágenes (conservar datos)"}
        </Button>
        <Button
          size="sm"
          variant="destructive"
          disabled={del.isPending}
          onClick={() => {
            if (confirm("¿Eliminar la subasta definitivamente? Esta acción no se puede deshacer.")) del.mutate();
          }}
        >
          Eliminar subasta
        </Button>
      </div>
    </div>
  );
}

function errorMessage(code: string) {
  const map: Record<string, string> = {
    profile_incomplete: "Completa tu perfil primero",
    banned: "Cuenta bloqueada",
    auction_closed: "Subasta cerrada",
    auction_paused: "Subasta pausada por el administrador",
    request_closed: "Solicitud cerrada",
    self_bid: "No puedes pujar en tu propia subasta",
    self_offer: "No puedes ofertar en tu propia búsqueda",
    bid_too_low: "Puja debe ser mayor al actual",
    above_max: "Excede el precio máximo",
    not_lower: "Debe ser menor a la mejor oferta",
    auth_required: "Inicia sesión",
    bad_increment: "El monto no respeta el incremento configurado",
    must_be_integer: "Solo se aceptan números enteros",
  };
  for (const k of Object.keys(map)) if (code.includes(k)) return map[k];
  return code;
}

export { errorMessage };