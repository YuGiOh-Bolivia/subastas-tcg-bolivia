import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Countdown } from "@/components/Countdown";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { bs, cities, formatEndsAt, type City } from "@/lib/format";

export const Route = createFileRoute("/")({
  component: Dashboard,
});

type Tab = "activas" | "busquedas";

function Dashboard() {
  const [tab, setTab] = useState<Tab>("activas");
  const [city, setCity] = useState<City | "todas">("todas");

  const auctions = useQuery({
    queryKey: ["auctions", city],
    enabled: tab === "activas",
    queryFn: async () => {
      let q = supabase
        .from("auctions")
        .select("id, card_name, image_url, images, tiered, city, current_price, ends_at, status, bid_count")
        .eq("status", "active")
        .order("ends_at", { ascending: true })
        .limit(60);
      if (city !== "todas") q = q.eq("city", city);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  const requests = useQuery({
    queryKey: ["requests", city],
    enabled: tab === "busquedas",
    queryFn: async () => {
      let q = supabase
        .from("search_requests")
        .select("id, card_name, image_url, city, max_price, lowest_offer, ends_at, status, offer_count")
        .eq("status", "active")
        .order("ends_at", { ascending: true })
        .limit(60);
      if (city !== "todas") q = q.eq("city", city);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  return (
    <main className="max-w-7xl mx-auto px-4 py-4">
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="inline-flex rounded-md border border-border overflow-hidden">
          <button
            onClick={() => setTab("activas")}
            className={`px-3 py-1.5 text-sm ${tab === "activas" ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground"}`}
          >
            Subastas Activas
          </button>
          <button
            onClick={() => setTab("busquedas")}
            className={`px-3 py-1.5 text-sm ${tab === "busquedas" ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground"}`}
          >
            Solicitudes de Búsqueda
          </button>
        </div>
        <div className="ml-auto w-full sm:w-48">
          <Select value={city} onValueChange={(v) => setCity(v as City | "todas")}>
            <SelectTrigger className="h-9">
              <SelectValue placeholder="Ciudad" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas las ciudades</SelectItem>
              {cities.map((c) => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Link to="/publicar">
          <Button size="sm">+ Publicar</Button>
        </Link>
      </div>

      {tab === "activas" ? (
        <Grid
          loading={auctions.isLoading}
          empty={auctions.data?.length === 0}
          emptyText="No hay subastas activas."
        >
          {auctions.data?.map((a) => (
            <Card
              key={a.id}
              to="/subasta/$id"
              params={{ id: a.id }}
              image={(a as any).images?.[0] ?? a.image_url}
              tiered={(a as any).tiered ?? false}
              name={a.card_name}
              city={a.city}
              priceLabel="Puja actual"
              price={a.current_price}
              count={a.bid_count}
              countLabel="pujas"
              endsAt={a.ends_at}
            />
          ))}
        </Grid>
      ) : (
        <Grid
          loading={requests.isLoading}
          empty={requests.data?.length === 0}
          emptyText="No hay solicitudes activas."
        >
          {requests.data?.map((r) => (
            <Card
              key={r.id}
              to="/busqueda/$id"
              params={{ id: r.id }}
              image={r.image_url}
              name={r.card_name}
              city={r.city}
              priceLabel={r.lowest_offer ? "Mejor oferta" : "Precio máx"}
              price={r.lowest_offer ?? r.max_price}
              count={r.offer_count}
              countLabel="ofertas"
              endsAt={r.ends_at}
              inverse
            />
          ))}
        </Grid>
      )}
    </main>
  );
}

function Grid({
  children,
  loading,
  empty,
  emptyText,
}: {
  children: React.ReactNode;
  loading: boolean;
  empty?: boolean;
  emptyText: string;
}) {
  if (loading) return <div className="text-sm text-muted-foreground py-12 text-center">Cargando…</div>;
  if (empty) return <div className="text-sm text-muted-foreground py-12 text-center">{emptyText}</div>;
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
      {children}
    </div>
  );
}

function Card({
  to,
  params,
  image,
  tiered,
  name,
  city,
  priceLabel,
  price,
  count,
  countLabel,
  endsAt,
  inverse,
}: {
  to: "/subasta/$id" | "/busqueda/$id";
  params: { id: string };
  image: string | null;
  tiered?: boolean;
  name: string;
  city: string;
  priceLabel: string;
  price: number | string;
  count: number;
  countLabel: string;
  endsAt: string;
  inverse?: boolean;
}) {
  return (
    <Link
      to={to}
      params={params}
      className="group border border-border rounded-md bg-card overflow-hidden hover:border-primary/60 transition"
    >
      <div className="aspect-[3/4] bg-muted flex items-center justify-center overflow-hidden">
        {image ? (
          <img src={image} alt={name} className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <span className="text-muted-foreground text-xs">Sin imagen</span>
        )}
      </div>
      <div className="p-2 space-y-1">
        <div className="flex items-center justify-between gap-1">
          <Badge variant="outline" className="text-[10px] px-1.5 py-0">{city}</Badge>
          {inverse && <Badge className="bg-warning/20 text-[10px] px-1.5 py-0" style={{ background: "oklch(0.78 0.16 65 / 0.15)", color: "oklch(0.78 0.16 65)" }}>Inversa</Badge>}
          {tiered && <Badge className="text-[10px] px-1.5 py-0 bg-amber-500 hover:bg-amber-500 text-black">Escalonada</Badge>}
        </div>
        <div className="text-sm font-medium truncate" title={name}>{name}</div>
        <div className="text-[10px] uppercase text-muted-foreground tracking-wide">{priceLabel}</div>
        <div className="text-base font-semibold tabular text-primary">{bs(price)}</div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">{count} {countLabel}</span>
          <Countdown endsAt={endsAt} />
        </div>
        <div className="text-[10px] text-muted-foreground">
          Cierra: {formatEndsAt(endsAt)}
        </div>
      </div>
    </Link>
  );
}
