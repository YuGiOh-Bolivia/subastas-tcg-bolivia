import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cities, normalizeWhatsapp } from "@/lib/format";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/perfil")({
  component: Perfil,
});

function Perfil() {
  const navigate = useNavigate();
  const { user, profile, refreshProfile } = useAuth();
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [city, setCity] = useState<string>("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile) {
      setUsername(profile.username ?? "");
      setFullName(profile.full_name ?? "");
      setWhatsapp(profile.whatsapp ?? "");
      setCity(profile.city ?? "");
    }
  }, [profile]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!username.trim()) return toast.error("Nombre requerido");
    if (fullName.trim()) {
      const nameRe = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s'\-]+$/;
      if (!nameRe.test(fullName.trim())) {
        return toast.error("Por favor, ingresa un nombre real válido");
      }
    }
    const wa = normalizeWhatsapp(whatsapp);
    if (wa.length < 10) return toast.error("WhatsApp inválido");
    if (!cities.includes(city as any)) return toast.error("Ciudad requerida");
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({ username: username.trim(), full_name: fullName.trim() || null, whatsapp: wa, city: city as any })
      .eq("id", user.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    await refreshProfile();
    toast.success("Perfil actualizado");
    navigate({ to: "/" });
  };

  return (
    <main className="max-w-sm mx-auto px-4 py-8">
      <h1 className="text-lg font-semibold mb-4">Mi perfil</h1>
      <form onSubmit={submit} className="space-y-3 border border-border rounded-md bg-card p-4">
        <div>
          <Label htmlFor="u">Username público</Label>
          <Input id="u" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={40} required />
        </div>
        <div>
          <Label htmlFor="fn">Nombre completo <span className="text-xs text-muted-foreground">(privado)</span></Label>
          <Input id="fn" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={80} placeholder="Solo letras y espacios" />
        </div>
        <div>
          <Label htmlFor="w">WhatsApp</Label>
          <Input id="w" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} maxLength={20} required />
          <p className="text-[11px] text-muted-foreground mt-1">Se guarda con prefijo 591.</p>
        </div>
        <div>
          <Label>Ciudad</Label>
          <Select value={city} onValueChange={setCity}>
            <SelectTrigger><SelectValue placeholder="Selecciona…" /></SelectTrigger>
            <SelectContent>
              {cities.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" disabled={busy} className="w-full">Guardar</Button>
      </form>
    </main>
  );
}