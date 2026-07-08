import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth, profileComplete } from "@/hooks/useAuth";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  component: AuthGate,
});

function AuthGate() {
  const { user, profile, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (loading) return;
    if (!user) navigate({ to: "/auth" });
    else if (!profileComplete(profile)) navigate({ to: "/perfil/completar" });
  }, [user, profile, loading, navigate]);
  if (loading || !user || !profileComplete(profile)) {
    return <div className="p-8 text-sm text-muted-foreground">Cargando…</div>;
  }
  return <Outlet />;
}