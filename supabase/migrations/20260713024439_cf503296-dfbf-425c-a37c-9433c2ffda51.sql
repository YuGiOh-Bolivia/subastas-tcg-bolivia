
-- 1. Add topic and auction_id to reports
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS topic text NOT NULL DEFAULT 'other';
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS auction_id uuid REFERENCES public.auctions(id) ON DELETE SET NULL;

-- 2. Add paused to auctions
ALTER TABLE public.auctions ADD COLUMN IF NOT EXISTS paused boolean NOT NULL DEFAULT false;

-- 3. Admin can update/delete any auction
DROP POLICY IF EXISTS auctions_admin_update ON public.auctions;
CREATE POLICY auctions_admin_update ON public.auctions FOR UPDATE
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

DROP POLICY IF EXISTS auctions_admin_delete ON public.auctions;
CREATE POLICY auctions_admin_delete ON public.auctions FOR DELETE
  USING (public.has_role(auth.uid(),'admin'));

-- 4. Update place_bid to block paused auctions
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
  IF a.paused THEN RAISE EXCEPTION 'auction_paused'; END IF;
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

-- 5. Admin list reports (with reporter details + email)
CREATE OR REPLACE FUNCTION public.admin_list_reports()
RETURNS TABLE(
  id uuid, reporter_id uuid, reporter_username text, reporter_full_name text,
  reporter_city text, reporter_whatsapp text, reporter_email text,
  reported_user_id uuid, auction_id uuid, transaction_id uuid,
  topic text, reason text, status text, created_at timestamptz
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'supervisor')) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
    SELECT r.id, r.reporter_id, p.username, p.full_name, p.city::text, p.whatsapp,
           u.email::text, r.reported_user_id, r.auction_id, r.transaction_id,
           r.topic, r.reason, r.status, r.created_at
    FROM public.reports r
    LEFT JOIN public.profiles p ON p.id = r.reporter_id
    LEFT JOIN auth.users u ON u.id = r.reporter_id
    ORDER BY r.created_at DESC
    LIMIT 500;
END; $$;

REVOKE EXECUTE ON FUNCTION public.admin_list_reports() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_reports() TO authenticated;

-- 6. Admin list users (with email)
CREATE OR REPLACE FUNCTION public.admin_list_users(_search text DEFAULT NULL)
RETURNS TABLE(
  id uuid, username text, full_name text, email text, whatsapp text, city text,
  banned boolean, rating_avg numeric, rating_count int, roles text[]
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'supervisor')) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
    SELECT p.id, p.username, p.full_name, u.email::text, p.whatsapp, p.city::text,
           p.banned, p.rating_avg, p.rating_count,
           COALESCE(ARRAY_AGG(ur.role::text) FILTER (WHERE ur.role IS NOT NULL), ARRAY[]::text[])
    FROM public.profiles p
    LEFT JOIN auth.users u ON u.id = p.id
    LEFT JOIN public.user_roles ur ON ur.user_id = p.id
    WHERE (_search IS NULL OR _search='' OR p.username ILIKE '%'||_search||'%' OR u.email ILIKE '%'||_search||'%')
    GROUP BY p.id, u.email, p.created_at
    ORDER BY p.created_at DESC
    LIMIT 100;
END; $$;

REVOKE EXECUTE ON FUNCTION public.admin_list_users(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users(text) TO authenticated;

-- 7. Admin get seller contact for an auction
CREATE OR REPLACE FUNCTION public.admin_get_seller_contact(_auction_id uuid)
RETURNS TABLE(seller_id uuid, username text, full_name text, whatsapp text, city text, email text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY
    SELECT a.seller_id, p.username, p.full_name, p.whatsapp, p.city::text, u.email::text
    FROM public.auctions a
    LEFT JOIN public.profiles p ON p.id = a.seller_id
    LEFT JOIN auth.users u ON u.id = a.seller_id
    WHERE a.id = _auction_id;
END; $$;

REVOKE EXECUTE ON FUNCTION public.admin_get_seller_contact(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_seller_contact(uuid) TO authenticated;
