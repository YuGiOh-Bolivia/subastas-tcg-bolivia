import { useEffect, useState } from "react";

export function Countdown({ endsAt, onExpire }: { endsAt: string; onExpire?: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const end = new Date(endsAt).getTime();
  const diff = Math.max(0, end - now);
  const critical = diff > 0 && diff < 5 * 60 * 1000;
  useEffect(() => {
    if (diff === 0 && onExpire) onExpire();
  }, [diff, onExpire]);

  if (diff === 0) return <span className="tabular text-muted-foreground">Cerrada</span>;
  const s = Math.floor(diff / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  const text = d > 0 ? `${d}d ${pad(h)}:${pad(m)}:${pad(sec)}` : `${pad(h)}:${pad(m)}:${pad(sec)}`;
  return (
    <span
      className="tabular"
      style={{ color: critical ? "oklch(0.78 0.16 65)" : undefined }}
    >
      {text}
    </span>
  );
}