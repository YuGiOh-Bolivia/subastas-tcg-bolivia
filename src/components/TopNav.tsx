import { Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";
import { Menu } from "lucide-react";
import { useState } from "react";

export function TopNav() {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  return (
    <header className="border-b border-border bg-card sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-4">
        <Link to="/" className="font-bold tracking-tight text-primary">TCG.BO</Link>
        <nav className="hidden sm:flex items-center gap-3 text-sm text-muted-foreground">
          <Link to="/" activeOptions={{ exact: true }} activeProps={{ className: "text-foreground" }}>
            Subastas
          </Link>
          {user && (
            <>
              <Link to="/publicar" activeProps={{ className: "text-foreground" }}>
                Publicar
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
              <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger asChild>
                  <Button size="icon" variant="ghost" aria-label="Menú">
                    <Menu className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-72">
                  <SheetHeader>
                    <SheetTitle>Menú</SheetTitle>
                  </SheetHeader>
                  <nav className="flex flex-col gap-1 mt-4 text-sm">
                    <SheetClose asChild>
                      <Link to="/" className="px-3 py-2 rounded hover:bg-muted">Subastas</Link>
                    </SheetClose>
                    <SheetClose asChild>
                      <Link to="/publicar" className="px-3 py-2 rounded hover:bg-muted">Publicar</Link>
                    </SheetClose>
                    <SheetClose asChild>
                      <Link to="/perfil" className="px-3 py-2 rounded hover:bg-muted">Mi perfil</Link>
                    </SheetClose>
                    <SheetClose asChild>
                      <Link to="/mis-subastas" className="px-3 py-2 rounded hover:bg-muted">Mis transacciones</Link>
                    </SheetClose>
                    <SheetClose asChild>
                      <Link to="/reportes" className="px-3 py-2 rounded hover:bg-muted">Enviar reporte</Link>
                    </SheetClose>
                    {isAdmin && (
                      <SheetClose asChild>
                        <Link to="/admin" className="px-3 py-2 rounded hover:bg-muted">Admin</Link>
                      </SheetClose>
                    )}
                  </nav>
                </SheetContent>
              </Sheet>
            </>
          ) : (
            <Button size="sm" onClick={() => navigate({ to: "/auth" })}>Entrar</Button>
          )}
        </div>
      </div>
    </header>
  );
}