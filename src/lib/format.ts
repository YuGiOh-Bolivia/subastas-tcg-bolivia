export const bs = (n: number | string | null | undefined) => {
  if (n === null || n === undefined) return "—";
  const v = typeof n === "string" ? parseFloat(n) : n;
  return `Bs ${v.toFixed(2)}`;
};

export const cities = ["La Paz", "Cochabamba", "Santa Cruz"] as const;
export type City = (typeof cities)[number];