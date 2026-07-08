
ALTER TABLE public.auctions ADD COLUMN IF NOT EXISTS bid_increment INTEGER NOT NULL DEFAULT 5;
ALTER TABLE public.auctions DROP CONSTRAINT IF EXISTS auctions_bid_increment_check;
ALTER TABLE public.auctions ADD CONSTRAINT auctions_bid_increment_check CHECK (bid_increment IN (1,2,5));

-- Force integer max_price on search requests going forward
ALTER TABLE public.search_requests DROP CONSTRAINT IF EXISTS search_requests_max_price_integer;
ALTER TABLE public.search_requests ADD CONSTRAINT search_requests_max_price_integer CHECK (max_price = floor(max_price));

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

  SELECT * INTO a FROM public.auctions WHERE id = _auction_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF a.status <> 'active' OR a.ends_at <= now() THEN RAISE EXCEPTION 'auction_closed'; END IF;
  IF a.seller_id = auth.uid() THEN RAISE EXCEPTION 'self_bid'; END IF;

  min_next := a.current_price + a.bid_increment;
  IF _amount < min_next THEN RAISE EXCEPTION 'bid_too_low'; END IF;
  IF (_amount - a.current_price)::numeric % a.bid_increment <> 0 THEN RAISE EXCEPTION 'bad_increment'; END IF;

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

REVOKE EXECUTE ON FUNCTION public.place_bid(uuid, numeric) FROM anon;

CREATE OR REPLACE FUNCTION public.place_offer(_request_id uuid, _amount numeric)
 RETURNS search_requests
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  r public.search_requests;
  p public.profiles;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'auth_required'; END IF;
  SELECT * INTO p FROM public.profiles WHERE id = auth.uid();
  IF p.whatsapp IS NULL OR p.city IS NULL THEN RAISE EXCEPTION 'profile_incomplete'; END IF;
  IF p.banned THEN RAISE EXCEPTION 'banned'; END IF;

  IF _amount <> floor(_amount) OR _amount <= 0 THEN RAISE EXCEPTION 'must_be_integer'; END IF;

  SELECT * INTO r FROM public.search_requests WHERE id = _request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF r.status <> 'active' OR r.ends_at <= now() THEN RAISE EXCEPTION 'request_closed'; END IF;
  IF r.requester_id = auth.uid() THEN RAISE EXCEPTION 'self_offer'; END IF;
  IF _amount > r.max_price THEN RAISE EXCEPTION 'above_max'; END IF;
  IF r.lowest_offer IS NOT NULL AND _amount >= r.lowest_offer THEN RAISE EXCEPTION 'not_lower'; END IF;

  INSERT INTO public.search_offers (request_id, offerer_id, amount) VALUES (_request_id, auth.uid(), _amount);

  UPDATE public.search_requests SET
    lowest_offer = _amount,
    lowest_offer_user_id = auth.uid(),
    offer_count = offer_count + 1,
    ends_at = CASE WHEN anti_sniper AND ends_at - now() < INTERVAL '5 minutes'
                   THEN now() + INTERVAL '10 minutes' ELSE ends_at END
  WHERE id = _request_id
  RETURNING * INTO r;
  RETURN r;
END; $function$;

REVOKE EXECUTE ON FUNCTION public.place_offer(uuid, numeric) FROM anon;
