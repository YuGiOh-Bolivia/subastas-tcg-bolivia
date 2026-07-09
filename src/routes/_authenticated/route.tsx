import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth, profileComplete } from "@/hooks/useAuth";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  component: AuthGate,
});

function AuthGate() {
  const { user, profile, loading, profileLoading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (loading || profileLoading) return;
    if (!user) navigate({ to: "/auth" });
    else if (!profileComplete(profile)) navigate({ to: "/perfil/completar" });
  }, [user, profile, loading, profileLoading, navigate]);
  if (loading || profileLoading || !user || !profileComplete(profile)) {
    return <div className="p-8 text-sm text-muted-foreground">Cargando…</div>;
  }
  return <Outlet />;
}