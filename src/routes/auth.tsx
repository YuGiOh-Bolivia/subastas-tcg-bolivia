import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, profileComplete } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { user, profile, loading } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [terms, setTerms] = useState(false);

  useEffect(() => {
    if (loading || !user) return;
    if (!profileComplete(profile)) navigate({ to: "/perfil/completar" });
    else navigate({ to: "/" });
  }, [user, profile, loading, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "signup" && !terms) {
      return toast.error("Debes aceptar los términos para registrarte.");
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        toast.success("Cuenta creada. Completa tu perfil.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err: any) {
      toast.error(err.message ?? "Error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="max-w-sm mx-auto px-4 py-12">
      <div className="border border-border rounded-md bg-card p-5">
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setMode("login")}
            className={`flex-1 text-sm py-1.5 rounded ${mode === "login" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            Ingresar
          </button>
          <button
            onClick={() => setMode("signup")}
            className={`flex-1 text-sm py-1.5 rounded ${mode === "signup" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            Registrarse
          </button>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} required onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="pw">Contraseña</Label>
            <Input id="pw" type="password" value={password} required minLength={8} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {mode === "signup" && (
            <label className="flex items-start gap-2 text-xs text-muted-foreground">
              <Checkbox
                checked={terms}
                onCheckedChange={(v) => setTerms(!!v)}
                className="mt-0.5"
              />
              <span>
                Al registrarme confirmo que todos mis datos son reales y que de
                enviar algo sospechoso puedo ser baneado y no poder volver a
                registrarme.
              </span>
            </label>
          )}
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "…" : mode === "login" ? "Ingresar" : "Crear cuenta"}
          </Button>
        </form>
      </div>
    </main>
  );
}