-- 1) Auctions: multi-image, tiered, purged flag
ALTER TABLE public.auctions
  ADD COLUMN IF NOT EXISTS images text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS image_paths text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS tiered boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS images_purged boolean NOT NULL DEFAULT false;

-- 2) Transactions: delivery status
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS delivered_at timestamptz,
  ADD COLUMN IF NOT EXISTS delivered_by uuid;

-- 3) Storage: allow admins to delete any card-images object (for auction deletion / purge)
DROP POLICY IF EXISTS card_images_admin_delete ON storage.objects;
CREATE POLICY card_images_admin_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'card-images' AND public.has_role(auth.uid(), 'admin'));

-- Also let sellers who own the auction delete their images even if uploaded through admin flow: already covered by existing owner policy via foldername[1] = uid.

-- 4) Admin RPC: bid history with bidder identity (admin/supervisor only)
CREATE OR REPLACE FUNCTION public.admin_list_bids(_auction_id uuid)
RETURNS TABLE(
  id uuid,
  amount numeric,
  created_at timestamptz,
  bidder_id uuid,
  bidder_username text,
  bidder_full_name text,
  bidder_whatsapp text,
  bidder_email text
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'supervisor')) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
    SELECT b.id, b.amount, b.created_at, b.bidder_id,
           p.username, p.full_name, p.whatsapp, u.email::text
    FROM public.bids b
    LEFT JOIN public.profiles p ON p.id = b.bidder_id
    LEFT JOIN auth.users u ON u.id = b.bidder_id
    WHERE b.auction_id = _auction_id
    ORDER BY b.created_at DESC;
END; $$;

-- 5) Purge auction images RPC (admin only): sets flags; storage removal is client-side using admin storage policy.
CREATE OR REPLACE FUNCTION public.admin_purge_auction_images(_auction_id uuid)
RETURNS TABLE(path text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE paths text[];
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  SELECT image_paths INTO paths FROM public.auctions WHERE id = _auction_id;
  UPDATE public.auctions
     SET images_purged = true,
         images = '{}',
         image_paths = '{}',
         image_url = NULL
   WHERE id = _auction_id;
  RETURN QUERY SELECT unnest(COALESCE(paths, ARRAY[]::text[]));
END; $$;

-- 6) Get transaction contact for both parties incl. full name (used by details modal)
CREATE OR REPLACE FUNCTION public.get_transaction_details(_tx_id uuid)
RETURNS TABLE(
  counterpart_id uuid,
  counterpart_username text,
  counterpart_full_name text,
  counterpart_whatsapp text,
  is_seller boolean
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  t public.transactions;
  other_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'auth_required'; END IF;
  SELECT * INTO t FROM public.transactions WHERE id = _tx_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF auth.uid() = t.seller_id THEN other_id := t.buyer_id;
  ELSIF auth.uid() = t.buyer_id THEN other_id := t.seller_id;
  ELSE RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY
    SELECT p.id, p.username, p.full_name, p.whatsapp, (auth.uid() = t.seller_id)
    FROM public.profiles p WHERE p.id = other_id;
END; $$;
