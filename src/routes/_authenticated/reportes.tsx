import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/reportes")({
  component: Reportes,
});

const TOPICS = [
  { value: "bug", label: "Bug" },
  { value: "suggestion", label: "Sugerencia" },
  { value: "suspicious_auction", label: "Subasta sospechosa" },
  { value: "other", label: "Otro" },
];

function Reportes() {
  const { user } = useAuth();
  const [topic, setTopic] = useState("bug");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (reason.trim().length < 10) return toast.error("Describe el motivo (mín. 10 caracteres)");
    setBusy(true);
    const { error } = await supabase.from("reports").insert({
      reporter_id: user.id,
      reason: reason.trim(),
      topic,
    } as any);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Reporte enviado. Gracias.");
    setReason("");
    setTopic("bug");
  };

  return (
    <main className="max-w-2xl mx-auto px-4 py-6">
      <h1 className="text-lg font-semibold mb-1">Enviar reporte</h1>
      <p className="text-sm text-muted-foreground mb-4">
        Envía un reporte al administrador. Nos pondremos en contacto por WhatsApp si es necesario.
      </p>
      <form onSubmit={submit} className="space-y-3 border border-border rounded-md bg-card p-4">
        <div className="space-y-1">
          <label className="text-sm font-medium">Tema</label>
          <Select value={topic} onValueChange={setTopic}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {TOPICS.map((t) => (
                <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Descripción</label>
          <Textarea
            rows={6}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe con detalle el problema, sugerencia o subasta sospechosa…"
            maxLength={1000}
            required
          />
          <div className="text-xs text-muted-foreground text-right">{reason.length}/1000</div>
        </div>
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Enviando…" : "Enviar reporte"}
        </Button>
      </form>
    </main>
  );
}