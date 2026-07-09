
-- Enforce integer amounts server-side in bid/offer functions
CREATE OR REPLACE FUNCTION public.place_bid(_auction_id uuid, _amount numeric)
 RETURNS auctions
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  a public.auctions;
  p public.profiles;
  min_next NUMERIC;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'auth_required'; END IF;
  SELECT * INTO p FROM public.profiles WHERE id = auth.uid();
  IF p.whatsapp IS NULL OR p.city IS NULL THEN RAISE EXCEPTION 'profile_incomplete'; END IF;
  IF p.banned THEN RAISE EXCEPTION 'banned'; END IF;

  IF _amount <> floor(_amount) OR _amount <= 0 THEN RAISE EXCEPTION 'must_be_integer'; END IF;

  SELECT * INTO a FROM public.auctions WHERE id = _auction_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF a.status <> 'active' OR a.ends_at <= now() THEN RAISE EXCEPTION 'auction_closed'; END IF;
  IF a.seller_id = auth.uid() THEN RAISE EXCEPTION 'self_bid'; END IF;

  min_next := floor(a.current_price) + a.bid_increment;
  IF _amount < min_next THEN RAISE EXCEPTION 'bid_too_low'; END IF;
  IF (_amount - floor(a.current_price))::numeric % a.bid_increment <> 0 THEN RAISE EXCEPTION 'bad_increment'; END IF;

  INSERT INTO public.bids (auction_id, bidder_id, amount) VALUES (_auction_id, auth.uid(), _amount);

  UPDATE public.auctions SET
    current_price = _amount,
    current_bidder_id = auth.uid(),
    bid_count = bid_count + 1,
    ends_at = CASE WHEN anti_sniper AND ends_at - now() < INTERVAL '5 minutes'
                   THEN now() + INTERVAL '10 minutes' ELSE ends_at END
  WHERE id = _auction_id
  RETURNING * INTO a;
  RETURN a;
END; $function$;
