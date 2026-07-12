export const bs = (n: number | string | null | undefined) => {
  if (n === null || n === undefined) return "—";
  const v = typeof n === "string" ? parseFloat(n) : n;
  return `Bs ${Math.round(v)}`;
};

export const cities = [
  "Cochabamba",
  "La Paz",
  "Santa Cruz",
  "Tarija",
  "Oruro",
  "Sucre",
  "Beni",
  "Pando",
  "Potosí",
  "El Alto",
  "Quillacollo",
] as const;
export type City = (typeof cities)[number];

// Normaliza un número de WhatsApp: elimina todo lo que no sea dígito
// y antepone el prefijo 591 (Bolivia) cuando falta.
export function normalizeWhatsapp(raw: string): string {
  const digits = (raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("591")) return digits;
  // si el usuario incluyó un 0 inicial u otro prefijo local, lo respetamos
  // solo si empieza con "+591" ya fue capturado arriba
  return "591" + digits;
}

export function formatEndsAt(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString("es-BO", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}