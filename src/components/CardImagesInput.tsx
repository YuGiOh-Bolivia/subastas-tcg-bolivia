import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import imageCompression from "browser-image-compression";

export type UploadedImage = { url: string; path: string };

export function CardImagesInput({
  value,
  onChange,
  max = 5,
}: {
  value: UploadedImage[];
  onChange: (v: UploadedImage[]) => void;
  max?: number;
}) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);

  const uploadFiles = async (files: FileList | null) => {
    if (!user || !files || files.length === 0) return;
    const remaining = max - value.length;
    if (remaining <= 0) return toast.error(`Máximo ${max} imágenes`);
    const list = Array.from(files).slice(0, remaining);
    setBusy(true);
    try {
      const out: UploadedImage[] = [];
      for (const file of list) {
        let compressed: File | Blob = file;
        try {
          compressed = await imageCompression(file, {
            maxSizeMB: 0.78, // ≤ 800 KB
            maxWidthOrHeight: 1600,
            useWebWorker: true,
            initialQuality: 0.85,
          });
        } catch (e) {
          console.warn("compression failed", e);
        }
        if ((compressed as Blob).size > 800 * 1024) {
          toast.error(`"${file.name}" supera 800 KB tras compresión`);
          continue;
        }
        const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase();
        const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage
          .from("card-images")
          .upload(path, compressed, { cacheControl: "3600", upsert: false, contentType: file.type });
        if (error) {
          toast.error(error.message);
          continue;
        }
        const { data } = await supabase.storage
          .from("card-images")
          .createSignedUrl(path, 60 * 60 * 24 * 365);
        if (data?.signedUrl) out.push({ url: data.signedUrl, path });
      }
      if (out.length) onChange([...value, ...out]);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (idx: number) => {
    const img = value[idx];
    if (img?.path) {
      await supabase.storage.from("card-images").remove([img.path]);
    }
    onChange(value.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2">
      <Input
        type="file"
        accept="image/*"
        multiple
        disabled={busy || value.length >= max}
        onChange={(e) => {
          uploadFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <div className="text-[11px] text-muted-foreground">
        {value.length}/{max} imágenes · compresión automática ≤ 800 KB
      </div>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {value.map((img, i) => (
            <div key={img.path} className="relative">
              <img src={img.url} alt="" className="h-16 w-16 object-cover rounded border border-border" />
              <Button
                type="button"
                size="icon"
                variant="destructive"
                onClick={() => remove(i)}
                className="absolute -top-2 -right-2 h-5 w-5 rounded-full"
                aria-label="Quitar"
              >
                ✕
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}