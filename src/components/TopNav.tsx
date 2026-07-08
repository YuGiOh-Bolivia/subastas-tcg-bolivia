import { Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export function TopNav() {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="border-b border-border bg-card sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-4">
        <Link to="/" className="font-bold tracking-tight text-primary">TCG.BO</Link>
        <nav className="flex items-center gap-3 text-sm text-muted-foreground">
          <Link to="/" activeOptions={{ exact: true }} activeProps={{ className: "text-foreground" }}>
            Subastas
          </Link>
          {user && (
            <>
              <Link to="/publicar" activeProps={{ className: "text-foreground" }}>
                Publicar
              </Link>
              <Link to="/mis-subastas" activeProps={{ className: "text-foreground" }}>
                Mis subastas
              </Link>
            </>
          )}
          {isAdmin && (
            <Link to="/admin" activeProps={{ className: "text-foreground" }}>
              Admin
            </Link>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <>
              <span className="text-xs text-muted-foreground hidden sm:inline">{user.email}</span>
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  await supabase.auth.signOut();
                  navigate({ to: "/" });
                }}
              >
                Salir
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={() => navigate({ to: "/auth" })}>Entrar</Button>
          )}
        </div>
      </div>
    </header>
  );
}