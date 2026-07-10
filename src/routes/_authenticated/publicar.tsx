import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { CardImageInput } from "@/components/CardImageInput";
import { cities } from "@/lib/format";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/publicar")({
  component: Publicar,
});

function Publicar() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"subasta" | "busqueda">("subasta");
  const [cardName, setCardName] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [city, setCity] = useState<string>(profile?.city ?? "");
  const [inPerson, setInPerson] = useState(true);
  const [shipping, setShipping] = useState(false);
  const [price, setPrice] = useState("");
  const [hours, setHours] = useState("24");
  const [antiSniper, setAntiSniper] = useState(true);
  const [bidIncrement, setBidIncrement] = useState<"5" | "2" | "1">("5");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!inPerson && !shipping) return toast.error("Elige al menos un método de entrega");
    const p = parseFloat(price);
    if (isNaN(p) || p <= 0) return toast.error("Precio inválido");
    if (!Number.isInteger(p)) return toast.error("El precio debe ser un número entero");
    const hh = parseInt(hours);
    if (isNaN(hh) || hh < 1) return toast.error("Duración inválida");
    const ends_at = new Date(Date.now() + hh * 3600 * 1000).toISOString();

    setBusy(true);
    if (mode === "subasta") {
      const { data, error } = await supabase
        .from("auctions")
        .insert({
          seller_id: user.id,
          card_name: cardName.trim(),
          description: description.trim() || null,
          image_url: image || null,
          city: city as any,
          delivery_in_person: inPerson,
          delivery_shipping: shipping,
          starting_price: p,
          current_price: p,
          ends_at,
          anti_sniper: antiSniper,
          bid_increment: parseInt(bidIncrement),
        })
        .select("id")
        .single();
      setBusy(false);
      if (error) return toast.error(error.message);
      navigate({ to: "/subasta/$id", params: { id: data.id } });
    } else {
      const { data, error } = await supabase
        .from("search_requests")
        .insert({
          requester_id: user.id,
          card_name: cardName.trim(),
          description: description.trim() || null,
          image_url: image || null,
          city: city as any,
          delivery_in_person: inPerson,
          delivery_shipping: shipping,
          max_price: p,
          ends_at,
          anti_sniper: antiSniper,
        })
        .select("id")
        .single();
      setBusy(false);
      if (error) return toast.error(error.message);
      navigate({ to: "/busqueda/$id", params: { id: data.id } });
    }
  };

  return (
    <main className="max-w-lg mx-auto px-4 py-6">
      <div className="flex gap-2 mb-4">
        <button onClick={() => setMode("subasta")} className={`flex-1 text-sm py-2 rounded ${mode === "subasta" ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground border border-border"}`}>
          Subasta directa
        </button>
        <button onClick={() => setMode("busqueda")} className={`flex-1 text-sm py-2 rounded ${mode === "busqueda" ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground border border-border"}`}>
          Búsqueda inversa
        </button>
      </div>
      <form onSubmit={submit} className="space-y-3 border border-border rounded-md bg-card p-4">
        <div><Label>Nombre de la subasta</Label><Input value={cardName} onChange={(e) => setCardName(e.target.value)} required maxLength={120} /></div>
        <div>
          <Label>Descripción</Label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder="Ej: Condición de la carta, expansión, rareza o detalle del accesorio"
          />
        </div>
        <div><Label>Imagen</Label><CardImageInput value={image} onChange={setImage} /></div>
        <div>
          <Label>Ciudad</Label>
          <Select value={city} onValueChange={setCity}>
            <SelectTrigger><SelectValue placeholder="Selecciona…" /></SelectTrigger>
            <SelectContent>
              {cities.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Métodos de entrega</Label>
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-2"><Checkbox checked={inPerson} onCheckedChange={(v) => setInPerson(!!v)} />Entrega en persona</label>
            <label className="flex items-center gap-2"><Checkbox checked={shipping} onCheckedChange={(v) => setShipping(!!v)} />Envío</label>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>{mode === "subasta" ? "Precio inicial (Bs)" : "Precio máximo (Bs)"}</Label>
            <Input
              type="number"
              step="1"
              min="1"
              pattern="\d+"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
            />
          </div>
          <div>
            <Label>Duración (horas)</Label>
            <Input type="number" min="1" max="720" value={hours} onChange={(e) => setHours(e.target.value)} required />
          </div>
        </div>
        {mode === "subasta" && (
          <div className="space-y-1">
            <Label>Incremento mínimo de puja</Label>
            <RadioGroup value={bidIncrement} onValueChange={(v) => setBidIncrement(v as "5" | "2" | "1")} className="flex gap-4 text-sm">
              <label className="flex items-center gap-2"><RadioGroupItem value="5" id="inc-5" /><span>Múltiplos de 5</span></label>
              <label className="flex items-center gap-2"><RadioGroupItem value="2" id="inc-2" /><span>Múltiplos de 2</span></label>
              <label className="flex items-center gap-2"><RadioGroupItem value="1" id="inc-1" /><span>Números enteros</span></label>
            </RadioGroup>
          </div>
        )}
        <label className="flex items-start gap-2 text-sm">
          <Checkbox checked={antiSniper} onCheckedChange={(v) => setAntiSniper(!!v)} />
          <span>Anti-sniper: extender 10 minutos si hay actividad en los últimos 5 minutos.</span>
        </label>
        <Button type="submit" disabled={busy || !city} className="w-full">
          {busy ? "…" : "Publicar"}
        </Button>
      </form>
    </main>
  );
}