import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function WhatsAppButton({
  txId,
  cardName,
  finalPrice,
}: {
  txId: string;
  cardName: string;
  finalPrice: number;
}) {
  const [busy, setBusy] = useState(false);
  const open = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc("get_contact_for_transaction", { _tx_id: txId });
    setBusy(false);
    if (error) return toast.error(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    if (!row?.counterpart_whatsapp) return toast.error("Contacto no disponible");
    const num = String(row.counterpart_whatsapp).replace(/\D/g, "");
    const msg = encodeURIComponent(`Hola ${row.counterpart_username ?? ""}, sobre "${cardName}" (Bs ${finalPrice.toFixed(2)}) — TCG.BO`);
    window.open(`https://wa.me/${num}?text=${msg}`, "_blank");
  };
  return (
    <Button onClick={open} disabled={busy} className="w-full">
      {busy ? "…" : "Abrir WhatsApp con la contraparte"}
    </Button>
  );
}