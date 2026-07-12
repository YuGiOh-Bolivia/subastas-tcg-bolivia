import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/reportes")({
  component: Reportes,
});

function Reportes() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-lg font-semibold mb-2">Reportes</h1>
      <p className="text-sm text-muted-foreground">
        Próximamente podrás revisar aquí los reportes enviados por los usuarios.
      </p>
    </main>
  );
}