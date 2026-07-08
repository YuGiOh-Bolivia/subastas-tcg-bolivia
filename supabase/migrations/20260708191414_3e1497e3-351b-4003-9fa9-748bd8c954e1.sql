
-- Column-level SELECT restrictions for anon (hide identity columns)
REVOKE SELECT ON public.auctions FROM anon;
GRANT SELECT (id, card_name, image_url, city, current_price, starting_price, ends_at, status, bid_count, delivery_in_person, delivery_shipping, description, anti_sniper, created_at) ON public.auctions TO anon;

REVOKE SELECT ON public.search_requests FROM anon;
GRANT SELECT (id, card_name, image_url, city, max_price, lowest_offer, ends_at, status, offer_count, delivery_in_person, delivery_shipping, description, anti_sniper, created_at) ON public.search_requests TO anon;

-- Add WITH CHECK to update policies + explicit DELETE policies
DROP POLICY IF EXISTS auctions_update_own ON public.auctions;
CREATE POLICY auctions_update_own ON public.auctions
  FOR UPDATE TO authenticated
  USING (auth.uid() = seller_id)
  WITH CHECK (auth.uid() = seller_id);

CREATE POLICY auctions_delete_own ON public.auctions
  FOR DELETE TO authenticated
  USING (auth.uid() = seller_id AND status = 'active' AND bid_count = 0);

DROP POLICY IF EXISTS sr_update_own ON public.search_requests;
CREATE POLICY sr_update_own ON public.search_requests
  FOR UPDATE TO authenticated
  USING (auth.uid() = requester_id)
  WITH CHECK (auth.uid() = requester_id);

CREATE POLICY sr_delete_own ON public.search_requests
  FOR DELETE TO authenticated
  USING (auth.uid() = requester_id AND status = 'active' AND offer_count = 0);

-- Lock down SECURITY DEFINER functions not intended for public API
REVOKE EXECUTE ON FUNCTION public.close_expired() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.place_bid(uuid, numeric) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.place_offer(uuid, numeric) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_contact_for_transaction(uuid) FROM PUBLIC, anon;

-- Fix mutable search_path
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $function$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$function$;
