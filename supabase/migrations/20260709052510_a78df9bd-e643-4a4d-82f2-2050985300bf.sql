
CREATE OR REPLACE FUNCTION public.close_auction_if_expired(_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE a public.auctions;
BEGIN
  SELECT * INTO a FROM public.auctions WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  IF a.status = 'active' AND a.ends_at <= now() THEN
    UPDATE public.auctions SET status = 'ended' WHERE id = a.id;
    IF a.current_bidder_id IS NOT NULL THEN
      INSERT INTO public.transactions (auction_id, seller_id, buyer_id, card_name, final_price)
      VALUES (a.id, a.seller_id, a.current_bidder_id, a.card_name, a.current_price)
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;
END; $$;

CREATE OR REPLACE FUNCTION public.close_request_if_expired(_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE r public.search_requests;
BEGIN
  SELECT * INTO r FROM public.search_requests WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  IF r.status = 'active' AND r.ends_at <= now() THEN
    UPDATE public.search_requests SET status = 'ended' WHERE id = r.id;
    IF r.lowest_offer_user_id IS NOT NULL THEN
      INSERT INTO public.transactions (request_id, seller_id, buyer_id, card_name, final_price)
      VALUES (r.id, r.lowest_offer_user_id, r.requester_id, r.card_name, r.lowest_offer)
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;
END; $$;

REVOKE EXECUTE ON FUNCTION public.close_auction_if_expired(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.close_request_if_expired(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.close_auction_if_expired(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.close_request_if_expired(uuid) TO authenticated;
