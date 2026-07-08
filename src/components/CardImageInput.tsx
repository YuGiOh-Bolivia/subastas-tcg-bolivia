import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export function CardImageInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (url: string) => void;
}) {
  const { user } = useAuth();
  const [mode, setMode] = useState<"upload" | "url">("upload");
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    if (!user) return;
    setBusy(true);
    const ext = file.name.split(".").pop() ?? "jpg";
    const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("card-images").upload(path, file, {
      cacheControl: "3600",
      upsert: false,
    });
    if (error) {
      setBusy(false);
      return toast.error(error.message);
    }
    const { data } = await supabase.storage.from("card-images").createSignedUrl(path, 60 * 60 * 24 * 365);
    setBusy(false);
    if (data?.signedUrl) onChange(data.signedUrl);
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-1 text-xs">
        <button type="button" onClick={() => setMode("upload")} className={`px-2 py-1 rounded ${mode === "upload" ? "bg-accent text-foreground" : "text-muted-foreground"}`}>Subir</button>
        <button type="button" onClick={() => setMode("url")} className={`px-2 py-1 rounded ${mode === "url" ? "bg-accent text-foreground" : "text-muted-foreground"}`}>URL</button>
      </div>
      {mode === "upload" ? (
        <Input type="file" accept="image/*" disabled={busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      ) : (
        <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder="https://…" />
      )}
      {value && (
        <div className="flex items-center gap-2">
          <img src={value} alt="preview" className="h-16 w-16 object-cover rounded border border-border" />
          <Button type="button" size="sm" variant="ghost" onClick={() => onChange("")}>Quitar</Button>
        </div>
      )}
    </div>
  );
}